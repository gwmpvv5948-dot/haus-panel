// Local WebKit integration test. Serve the built bundle in an isolated simulated HA page.
const { webkit } = require('playwright-core')
const assert = require('node:assert/strict')
;(async () => {
  const b = await webkit.launch({ headless: true })
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    })
    p.setDefaultTimeout(4000)
    const errors = []
    p.on('pageerror', (err) => {
      errors.push(err)
      console.error(err)
    })
    await p.route('**/*', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0"><haus-panel></haus-panel></body>',
      }),
    )
    await p.goto('http://localhost/haus')
    await p.addScriptTag({
      path: 'custom_components/haus_panel/frontend/haus-panel.js',
      type: 'module',
    })
    await p.evaluate(() => customElements.whenDefined('haus-panel'))
    for (const own of ['mia','ben','alex']) {
      await p.evaluate(own => {
        const h=document.querySelector('haus-panel')
        h.panel={config:{url_path:'haus',household:{childRooms:{mia:'climate.mi_vtherm',ben:'climate.be_vtherm'}}}}
        h.narrow=true
        h.route={path:'/puls'}
        const areas=['wohnzimmer','garten','garage','mia','ben','bad'].map((id,i)=>({
          area_id:id,name:id,floor_id:i<3?'erdgeschoss':'og'
        }))
        const entities=areas.map(a=>({entity_id:'light.'+a.name,area_id:a.area_id}))
        entities.push({entity_id:'lock.front'},{entity_id:'binary_sensor.window'},{entity_id:'media_player.test',area_id:'garten'},{entity_id:'cover.garage',area_id:'wohnzimmer'})
        for (const id of ['be','mi','az']) entities.push({entity_id:'climate.'+id+'_vtherm',platform:'versatile_thermostat',area_id:({be:'ben',mi:'mia',az:'arbeitszimmer'})[id]})
        for(const a of areas) entities.push({entity_id:'sensor.'+a.area_id,area_id:a.area_id})
        for(const area_id of ['wohnzimmer','ben']) entities.push({entity_id:'sensor.co2_'+area_id,area_id})
        const states=Object.fromEntries(entities.map(e=>[e.entity_id,{attributes:{},state:'off'}]))
        for(const area of ['wohnzimmer','ben']) states['sensor.co2_'+area]={state:area==='ben'?'800':'3100',attributes:{device_class:'carbon_dioxide',unit_of_measurement:'ppm'}}
        states['cover.garage']={state:'closed',attributes:{device_class:'garage',supported_features:3}}
        states['lock.front']={state:'unlocked',attributes:{friendly_name:'Haustür'}}
        states['binary_sensor.window']={state:'on',attributes:{device_class:'window'}}
        states['alert.test_gelb']={state:'on',attributes:{friendly_name:'Testwarnung'}}
        states['sensor.alarmstufe']={state:'rot',attributes:{ursachen:['Testalarm']}}
        states['input_boolean.alarm_quittiert']={state:'off',attributes:{}}
        states['person.'+own]={attributes:{user_id:own},state:'home'}
        for(const a of areas) states['sensor.'+a.area_id]={state:'21.5',attributes:{device_class:'temperature',unit_of_measurement:'°C'}}
        for(const id of ['be','mi','az']) states['climate.'+id+'_vtherm']={state:'heat',attributes:{temperature:20,current_temperature:21.5}}
        for (const [prefix,name] of [['mi','mia'],['be','ben']]) {
          const base=name+'_thermostat_mqtt'
          states['climate.'+prefix+'_vtherm'].attributes.underlying_entities=['climate.'+base]
          states['climate.'+base]={state:'heat',attributes:{}}
          states['number.'+base+'_valve_closing_degree']={state:name==='mia'?'100':'84',attributes:{}}
        }
        states['sensor.wassermanager_verbrauch_heute']={state:'95',attributes:{unit_of_measurement:'L'}}
        for(const [room_id,code] of [['wohnzimmer','wz'],['ben','be'],['mia','mi']]){
          states['sensor.manager_'+code]={state:'on',attributes:{entry_id:code,config:{room_id,radiators:'climate.'+code+'_vtherm'},plan:[],updated:new Date().toISOString(),temperature:21.5,target:20}}
        }
        window.calls=[]
        h.hass={language:'de',states,user:{id:own,name:'Test'},config:{time_zone:'Europe/Berlin'},
          connection:{subscribeEvents:async()=>()=>{}},
          callService:async(...a)=>window.calls.push(a),
          callWS:async m=>{
            if(m.type==='config/area_registry/list')return areas
            if(m.type==='config/entity_registry/list')return entities
            if(m.type.startsWith('config/'))return []
            if(m.type==='call_service')window.calls.push(m)
            return {}
          }}
      },own)
      await p.waitForTimeout(600)
      const result=await p.evaluate(async own=>{
        const h=document.querySelector('haus-panel')
        if(!h.m) return 'no model'
        if(own==='alex')return !!h.m.C.child || !h.m.C.rooms.some(r=>r.id==='garage')
        const air=h.$('.aq-orb')
        if(!air.textContent.includes(own==='ben'?'Luft 50':'Haus '))throw Error('Air '+air.textContent)
        h.action('luft')
        if(!h.$('dialog .aq').textContent.includes(own==='mia'?'Gesamtes Haus':own))throw Error('Air scope missing')
        for(const tab of [1,2]){
          h.action('aqTab:'+tab)
          await new Promise(resolve=>setTimeout(resolve,150))
          if(h.$('dialog [data-action^="aqRoom:"]')?.dataset.action!=='aqRoom:'+own)throw Error('Order '+tab)
        }
        h.close()
        const water=h.$('.orb[data-action="water"]')
        if(!water?.textContent.includes('95'))throw Error('Missing daily water consumption')
        h.action(water.dataset.action)
        if(h.$('dialog a[href]') || !h.$('dialog[open] .water-bars'))throw Error('Missing water view')
        h.action('waterDay:5')
        if(h.m.S.waterDay!==5)throw Error('Day selection')
        h.close()
        const security = h.$('.orb[data-action="security"]')
        if(!security) throw Error('Missing security circle')
        h.action(security.dataset.action)
        if (!h.$('dialog[open] .sc-gate') || !h.$('.sc-grid') ||
            h.$('.sc [data-slide], .sc-gate button, .sc [data-action^="sc:sensor"]')) throw Error('Security layer '+[!!h.$('dialog[open] .sc-gate'), !!h.$('.sc-grid'),h.$('dialog').textContent])
        h.action('sc:history')
        if(!h.m.S.scHistory) throw Error('Missing history')
        h.action('gateConfirmAction')
        await h.hass.callService('cover','open_cover',{entity_id:'cover.garage'}).catch(()=>{})
        h.close()
        const rooms=[...h.shadowRoot.querySelectorAll('main [data-action^="room:"]')].map(b=>b.dataset.action.slice(5))
        const buttons = [...h.shadowRoot.querySelectorAll('main [data-ack]')]
        if(buttons.length!==2 || h.$('main [data-slide]')) throw Error('Alarm controls')
        for (const button of buttons) h.alarms.command(button.dataset.ack,true)
        const heat='climate.'+own.slice(0,2)+'_vtherm'
        const valve=()=>h.$('.room-heat .valve-opening')?.textContent
        if(valve()!==(own==='mia'?'0 %':'16 %')) throw Error('Wrong valve '+valve())
        const key='number.'+own+'_thermostat_mqtt_valve_closing_degree'
        h.hass={...h._hass,states:{...h._hass.states,[key]:{state:'0',attributes:{}}}}
        await new Promise(resolve=>setTimeout(resolve,150))
        if(valve()!=='100 %') throw Error('Valve update missing')
        const plus=h.$('.room-heat [data-action^="plus:"]')
        if(plus?.dataset.action!=='plus:'+heat) throw Error('Wrong thermostat')
        const orb=h.$('.child-orbit [data-action="heat"]')
        if(!orb?.textContent.includes('21,5')) throw Error('Wrong temperature '+orb?.textContent)
        h.action(orb.dataset.action)
        const controls=[...h.shadowRoot.querySelectorAll('.heat-grid button')]
        if(controls.length!==2 || !controls.every(b=>b.dataset.action.endsWith(':'+heat)) ||
           h.$('.heat-grid article').dataset.quickRoom!==own.slice(0,2)) throw Error('Heat access')
        controls[1].click()
        await new Promise(resolve=>setTimeout(resolve,750))
        if(!window.calls.some(([domain,service,data])=>domain==='climate' && service==='set_temperature' && data.entity_id===heat && data.temperature===20.5))throw Error('Missing setpoint')
        h.close()
        for(const id of ['be','mi','az']) {
          const entity_id='climate.'+id+'_vtherm'
          if(entity_id!==heat) await h.hass.callService('climate','set_temperature',{entity_id,temperature:21}).catch(()=>{})
        }
        h.action('raeume')
        await new Promise(resolve=>setTimeout(resolve,150))
        const first=h.$('.room h2')?.textContent
        for(const id of ['light.garten','light.'+own,'light.garage','light.bad','cover.garage','media_player.test','light.'+(own==='ben'?'mia':'ben')])
          await h.hass.callService(id.split('.')[0],'toggle',{entity_id:id}).catch(()=>{})
        await h.hass.callWS({type:'call_service',domain:'media_player',service:'media_play'}).catch(()=>{})
        h.go('raeume','garage')
        return [rooms,first,window.calls.map(a=>a[2].entity_id),h.m.S.room.id]
      },own)
      console.log(own,result)
      assert.deepEqual(result,own==='alex'?false:[[own,'wohnzimmer','garten'],own,['input_boolean.alarm_quittiert','alert.test_gelb','climate.'+own.slice(0,2)+'_vtherm','light.garten','light.'+own],own])
    }
    assert.equal(errors.length,0)
  } finally { await b.close() }
})()
