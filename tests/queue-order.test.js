import test from 'node:test'
import assert from 'node:assert/strict'
import { queueGrip, moveSong, nativeRows, queueArt } from '../src/queue-order.js'
import { readQueue } from '../src/player-queue.js'

test('Sonos moves only upcoming tracks in the version displayed', async () => {
  const calls = []
  const hass = { services:{shell_command:{haus_sonos_queue:{}}}, callWS:async q=>{
    const d = q.service_data
    calls.push(d)
    return {response:{returncode:0,stdout:JSON.stringify(d.mode === 0 ?
      {rows:[{},{},{},{}],current:1,version:45} : {moved:true})}}
  }}
  const rows = await nativeRows(hass,'media_player.demo',['media_player.first','media_player.demo'])
  await assert.rejects(moveSong(hass,rows[1],rows[0],-1))
  await assert.rejects(moveSong(hass,rows[1],rows[2],2))
  await moveSong(hass,rows[2],rows[1],-1)
  assert.equal(calls.length,2)
  assert.deepEqual(calls[1],{room:1,mode:2,start:2,shift:-1,version:45,current:1})
  const m = {S:{},esc:String}
  const grip = queueGrip(m,rows.slice(1),0,'Song')
  assert.match(grip, /class="q-grip" aria-label="Song verschieben"/)
  assert.doesNotMatch(grip, /mp:raise|mp:lower/)
  await moveSong(hass,rows[1],rows[3],2)
  assert.equal(calls.at(-1).shift,2)
  await moveSong(hass,rows[3],rows[1],-2)
  assert.equal(calls.at(-1).shift,-2)
  assert.match(queueArt(m,rows[1]), /data-thumb="1:45:1"/)
  rows[2].order.version++
  await assert.rejects(moveSong(hass,rows[1],rows[2],1))
})
test('MA uses unique queue item ids for duplicate songs and retains cover images', async () => {
  const info={queue_id:'q',active:true,current_item:{name:'Now'},current_index:4,items:7}
  const items = ['one','two'].map(queue_item_id=>({queue_item_id,media_item:{name:'Same',image:'/art'}}))
  const {upcoming} = await readQueue({callWS:async()=>({response:{...info,queue_items:items}})},'ma')
  assert.deepEqual(upcoming[1].order,{index:6,item:'two',queue:'q'})
  assert.match(queueArt({S:{},esc:String},upcoming[0]),/src="\/art"/)
})
test('swiping only removes upcoming items and sends the version displayed', async () => {
  const {removeSong, bindQueueSwipe} = await import('../src/queue-order.js')
  const calls = []
  const hass = {async callWS(q){calls.push(q.service_data);return {response:{returncode:0,stdout:'{"removed":true}'}}}}
  const order = {index:4,room:1,current:4,version:23}
  await assert.rejects(removeSong(hass,{order:{...order,index:3}}))
  await removeSong(hass,{order})
  assert.deepEqual(calls,[{mode:3,room:1,start:4,shift:0,version:23,current:4}])
  const events={}, actions=[], classes = new Set()
  const row = {clientWidth:320,dataset:{index:'0',order:JSON.stringify(order)},isConnected:true,
    setPointerCapture(){},classList:{contains:k=>classes.has(k),add:k=>classes.add(k),remove:(...keys)=>keys.forEach(k=>classes.delete(k))},
    style:{setProperty(){},removeProperty(){}}}
  const host={m:{S:{mpTab:'library',library:{items:[{order}]}}},$(){},action(a){actions.push(a)}}
  bindQueueSwipe(host,(k,fn)=>events[k]=fn)
  function swipe(x,y) {
    const e={pointerId:1,isPrimary:true,button:0,target:{closest:k=>k==='.q-swipe'?row:null},clientX:300,clientY:20}
    events.pointerdown(e)
    events.pointermove({...e,clientX:x,clientY:y})
    events.pointerup({...e,type:'pointerup'})
  }
  swipe(270,150)
  assert.equal(classes.size,0)
  swipe(225,21)
  assert.ok(classes.has('revealed'))
  assert.deepEqual(actions,[])
  swipe(30,20)
  assert.deepEqual(actions,['mp:remove:0'])
})

test('Clear requires confirmation and only clears the displayed player or MA queue', async t => {
  const {mediaAction} = await import('../src/media-actions.js')
  const calls = []
  let accepted = false
  const old = globalThis.window
  t.after(()=>{if(old === undefined) delete globalThis.window; else globalThis.window=old})
  globalThis.window = {confirm:message=>{assert.match(message,/Wohnzimmer/); return accepted}}
  const oldGlobals = {document:globalThis.document,location:globalThis.location,fetch:globalThis.fetch}
  t.after(()=>Object.assign(globalThis,oldGlobals))
  globalThis.document={}
  globalThis.location={protocol:'https:'}
  globalThis.fetch=async(_,opts)=>{calls.push(JSON.parse(opts.body));return {ok:true,json:async()=>({})}}
  const S = {online:true,mpTab:'queue',mpQueue:[{order:{room:0,current:1,version:4}},{}],mpQueueMore:true}
  const C = {queuePlayers:['room'],players:{room:{name:'Wohnzimmer',music:{entity:'ma'}}}}
  const host = {m:{S,C,missing:()=>false,attr:id=>id==='ma' && S.mpQueueMA ? {active_queue:'q'}:{queue_position:1}},
    detail:['media','room'],queue(){},hass:{callWS:async q=>{
      if(q.service_data){calls.push(q.service_data);return {response:{returncode:0,stdout:'{"trimmed":true}'}}}
      return {session:'test',ingress_url:'/api/hassio_ingress/test/'}
    }}}
  const clear = ()=>mediaAction(host,'clearQueue')
  await clear()
  assert.equal(calls.length,0)
  assert.equal(S.mpQueue.length,2)
  accepted=true
  await clear()
  assert.deepEqual(calls,[{mode:4,current:1,room:0,start:0,shift:0,version:4}])
  assert.equal(S.mpQueueMore,false)
  S.mpTab='library'
  S.mpQueueMA=true
  S.library={id:'room',category:'queue',current:{name:'Now'},items:[{order:{queue:'q'}}],queueMA:true}
  await clear()
  assert.deepEqual(calls[1].args,{queue_id:'q',skip_stop:true})
  assert.equal(S.library.current.name,'Now')
  assert.deepEqual(S.library.items,[])
})

test('Dropped rows stay in place during delayed Sonos updates and roll back on rejection', async()=>{
  const {mediaAction}=await import('../src/media-actions.js')
  for(const library of [true,false]) for(const fail of [true,false]){
    let release,reads=0
    const hass={services:{shell_command:{haus_sonos_queue:{}}},callWS:async q=>{
      const reply=data=>({response:{returncode:0,stdout:JSON.stringify(data)}})
      if(q.service_data.mode===2) return new Promise(resolve=>{release=()=>resolve(reply({moved:!fail}))})
      reads++
      return reply({rows:(reads===1?['A','B','C']:['A','C','B']).map(media_title=>({media_title})),current:1,version:reads===1?3:4})
    }}
    const rows=['A','B','C'].map((name,index)=>({name,media_title:name,order:{room:0,current:1,version:3,index}}))
    const S={online:true,mpTab:library?'library':'queue',mpQueue:rows,library:{items:rows.slice(1),category:'queue'}}
    const C={queuePlayers:['room'],players:{room:{music:{entity:'ma'}}}}
    const host={m:{S,C,attr:()=>({queue_position:1,media_duration:120}),missing:()=>false},hass,queue(){},detail:['media','room'],toast(){}}
    const first=()=>library?S.library.items[0].name:S.mpQueue[1].media_title
    const promise=mediaAction(host,'move',library?0:1,library?1:2)
    assert.equal(first(),'C')
    release()
    await new Promise(resolve=>setTimeout(resolve,20))
    assert.equal(first(),fail?'B':'C')
    await promise
    assert.equal(first(),fail?'B':'C')
    assert.equal(S.moving,false)
  }
})
