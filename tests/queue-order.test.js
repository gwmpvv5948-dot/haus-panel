import test from 'node:test'
import assert from 'node:assert/strict'
import { arrows, movePair, nativeRows, queueArt } from '../src/queue-order.js'
import { readQueue } from '../src/player-queue.js'

test('Sonos swaps only adjacent upcoming tracks in the version displayed', async () => {
  const calls = []
  const hass = { services:{shell_command:{haus_sonos_queue:{}}}, callWS:async q=>{
    const d = q.service_data
    calls.push(d)
    return {response:{returncode:0,stdout:JSON.stringify(d.mode === 0 ?
      {rows:[{},{},{}],current:1,version:45} : {moved:true})}}
  }}
  const rows = await nativeRows(hass,'media_player.demo',['media_player.first','media_player.demo'])
  await assert.rejects(movePair(hass,rows[1],rows[0],-1))
  await assert.rejects(movePair(hass,rows[1],rows[2],2))
  await movePair(hass,rows[2],rows[1],-1)
  assert.equal(calls.length,2)
  assert.deepEqual(calls[1],{room:1,mode:2,start:2,shift:-1,version:45,current:1})
  const m = {S:{},esc:String}
  assert.match(arrows(m,rows.slice(1),0,'Song',1), /mp:raise:1"[^>]+disabled.*mp:lower:1/)
  assert.match(queueArt(m,rows[1]), /data-thumb="1:45:1"/)
  rows[2].order.version++
  await assert.rejects(movePair(hass,rows[1],rows[2],1))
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
