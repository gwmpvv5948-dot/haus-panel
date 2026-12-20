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
    const init = () =>
      p.evaluate(() => {
        const h = document.querySelector('haus-panel')
        h.panel = { config: { demo: true, url_path: 'haus' } }
        h.narrow = true
        h.route = { path: '/puls' }
        h.hass = {
          language: 'de',
          states: {},
          user: { name: 'Alex' },
          config: { time_zone: 'Europe/Berlin' },
        }
      })
    await init()
    await p.waitForTimeout(800)
    await p.evaluate(([boltTest,airTest])=>{
      const h=document.querySelector('haus-panel'), m=h.m
      for(const id of m.C.locks) m.S.entities[id].state='locked'
      for(const id of m.contacts) m.S.entities[id].state='off'
      if(airTest) m.S.entities['sensor.demo_ben_co2'].state='2500'
      if(boltTest){
        const id=m.contacts.find(id=>id!==m.C.gate?.contact)
        window.bolt=id
        m.C.names[id]='Türschloss'
        m.C.security_options={...m.C.security_options,night_hour:6}
        m.S.entities[id].state='on'
      }
      m.life.traits={}
      h.queue()
    },[process.env.TEST_BOLT,process.env.TEST_AIR])
    await p.waitForTimeout(300)
    const cloud=p.locator('.hut .hut-cloud')
    if(process.env.TEST_NOTICE){
      const hut=p.locator('.hut haus-huettchen')
      assert.equal(await hut.evaluate(el=>el.current),'huepfen')
      assert.equal(await p.locator('.core.hut').evaluate(el=>getComputedStyle(el).borderTopColor),'rgb(240, 180, 80)')
      const badge=hut.locator('.layer.badge')
      await badge.waitFor({state:'attached',timeout:11500})
      console.log('Notice at',await hut.evaluate(el=>el.time()),await hut.evaluate(el=>el.current))
      assert.equal(await hut.evaluate(el=>el.current),'zeigen')
      await badge.waitFor({state:'detached',timeout:4800})
      assert.equal(await hut.evaluate(el=>el.current),'huepfen')
      await hut.evaluate(el=>{
        el.show('kraftsport')
        el.remaining=3
        el.noticeAt=el.time()+100
        el.schedulePoint()
      })
      await p.waitForTimeout(300)
      assert.equal(await hut.evaluate(el=>el.current),'kraftsport')
      assert.equal(await badge.count(),0)
      assert.ok(await hut.evaluate(el=>el.noticeAt-el.time()>9000))
      assert.equal(errors.length,0)
      return
    }
    if(process.env.TEST_DANCE){
      await p.evaluate(()=>{
        const h=document.querySelector('haus-panel'),m=h.m
        m.hut.players=['media_player.test']
        m.S.entities['media_player.test']={state:'playing',attributes:{media_content_type:'music',media_title:'Lied'}}
        h.queue()
      })
      const hut=p.locator('.hut haus-huettchen')
      await p.waitForFunction(()=>document.querySelector('haus-panel').shadowRoot.querySelector('.hut haus-huettchen').current==='tanzen',null,{timeout:24000})
      assert.equal(await hut.getAttribute('mood'),'fein')
      await p.evaluate(()=>{
        const h=document.querySelector('haus-panel')
        h.m.S.entities['media_player.test'].state='paused'
        h.queue()
      })
      await p.waitForFunction(()=>document.querySelector('haus-panel').shadowRoot.querySelector('.hut haus-huettchen').current!=='tanzen',null,{timeout:8000})
      assert.equal(await hut.evaluate(el=>el.context.music),false)
      assert.equal(errors.length,0)
      console.log('Dance with warning and pause OK')
      return
    }
    const start=Date.now()
    await cloud.waitFor({timeout:12500})
    console.log('Automatic',Date.now()-start,await cloud.textContent())
    if(process.env.TEST_AIR){
      assert.match(await cloud.textContent(),/Bei Ben/)
      assert.ok(await cloud.evaluate(el=>{
        // The three decorative dots extend beyond the button. Measure only its text.
        const range=document.createRange()
        range.selectNodeContents(el.lastChild)
        const text=range.getBoundingClientRect(), box=el.getBoundingClientRect()
        return text.left>=box.left && text.right<=box.right && text.top>=box.top && text.bottom<=box.bottom
      }))
      await p.evaluate(()=>{
        const h=document.querySelector('haus-panel')
        h.m.S.entities['sensor.demo_ben_co2'].state='2499'
        h.queue()
      })
      await cloud.waitFor({state:'detached',timeout:1500})
      assert.equal(await p.evaluate(()=>document.querySelector('haus-panel').m.ambience.airRoom),'')
      assert.equal(errors.length,0)
      return
    }
    if(process.env.TEST_INTERVAL){
      const first=Date.now()
      await cloud.waitFor({state:'detached',timeout:7000})
      await cloud.waitFor({timeout:14500})
      const interval=Date.now()-first
      console.log('Cloud interval',interval)
      assert.ok(interval>=9800 && interval<=20500)
      assert.equal(errors.length,0)
      return
    }
    if(process.env.TEST_BOLT){
      assert.match(await cloud.textContent(),/Haustür/)
      if(process.env.TEST_BOLT==='close') await p.evaluate(()=>{
        const h=document.querySelector('haus-panel')
        h.m.S.entities[window.bolt].state='off'
        h.queue()
      })
      await cloud.waitFor({state:'detached',timeout:process.env.TEST_BOLT==='close'?1200:7000})
      assert.equal(errors.length,0)
      return
    }
    await p.evaluate(()=>{
      const el=document.querySelector('haus-panel').shadowRoot.querySelector('.hut haus-huettchen')
      let previous=false
      new MutationObserver(()=>{
        const active=!!el.shadowRoot.querySelector('.dizzy')
        if(active!==previous){
          if(active)window.began=performance.now()
          else window.elapsed=performance.now()-window.began
          previous=active
        }
      }).observe(el.shadowRoot,{subtree:true,childList:true,attributes:true,attributeFilter:['class']})
    })
    await p.mouse.move(230,220);await p.mouse.down();await p.mouse.move(155,220);await p.mouse.up()
    const dizzy=p.locator('.dizzy')
    await dizzy.waitFor()
    await cloud.waitFor({timeout:800})
    assert.equal(await dizzy.count(),1)
    assert.equal(await p.locator('.hut .pondering').count(),0)
    const {pushThoughts}=await import('../src/hut-push-thoughts.js')
    assert.ok(pushThoughts.includes(await cloud.textContent()))

    await dizzy.waitFor({state:'detached',timeout:2700})
    const elapsed=await p.evaluate(()=>window.elapsed);console.log('Dizzy duration',elapsed);assert.ok(Math.abs(elapsed-2000)<120)
    await cloud.waitFor({timeout:1400})
    console.log(await cloud.textContent())
    assert.ok(pushThoughts.includes(await cloud.textContent()))
    assert.equal(errors.length,0)
  } finally {await b.close()}
})()
