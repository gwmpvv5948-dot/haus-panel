import test from 'node:test'
import assert from 'node:assert/strict'
import { slideVolume, cancelVolume } from '../src/volume.js'

function setup() {
  const values = { a: 20, b: 30 }
  const calls = []
  const output = {}
  const input = { dataset: { volume: 'a' }, parentElement: { querySelector: () => output } }
  const host = {
    m: {
      C: { radioGroup: ['a', 'b'] },
      S: { online: true },
      level: (k) => values[k],
      attr: (k) => ({ volume_level: values[k] / 100 }),
      missing: () => false,
    },
    ops: {
      setLevel(k, n) {
        calls.push([k, n])
        values[k] = n
      },
    },
    clearUndo() {},
    offerUndo(id, label, fn) {
      this.undo = fn
    },
    toast() {},
    queue() {},
  }
  return {
    host,
    values,
    calls,
    output,
    move(n, end = false) {
      input.value = n
      slideVolume(host, input, end)
    },
  }
}

test('live group volume, immediate readout, final flush and separate undo', () => {
  const { host, values, calls, output, move } = setup()
  move(100)
  assert.deepEqual(values, { a: 100, b: 100 })
  move(44)
  assert.equal(output.textContent, '44 %')
  assert.equal(calls.length, 2)
  move(44, true)
  assert.deepEqual(values, { a: 44, b: 54 })
  host.undo()
  assert.deepEqual(values, { a: 20, b: 30 })
})
test('continuous volume coalesces changes and cancels pending updates', async () => {
  const { host, values, calls, move } = setup()
  move(21)
  move(23)
  move(25)
  await new Promise((resolve) => setTimeout(resolve, 170))
  assert.deepEqual(values, { a: 25, b: 35 })
  move(45)
  cancelVolume(host)
  await new Promise((resolve) => setTimeout(resolve, 170))
  assert.equal(calls.length, 4)
})
test('offline volume sends nothing', () => {
  const { host, calls, move } = setup()
  host.m.S.online = false
  move(60)
  move(60, true)
  assert.equal(calls.length, 0)
})

import { setVolumes, syncMedia } from '../src/media-actions.js'
import { levels } from '../src/media.js'

test('Sonos coalesces writes, masks stale feedback and releases on confirmation', async () => {
  const calls = [], pending = []
  const a = {volume_level:0.1,supported_features:4}
  const m = {C:{},S:{online:true},missing:()=>false,attr:()=>a}
  const host = {m,queue(){},hass:{callService(domain,action,data){
    calls.push(data.volume_level)
    return new Promise(resolve=>pending.push(resolve))
  }}}
  const read=()=>levels(m,['media_player.test'])
  for (const n of [20,30,40,40]) setVolumes(host,read(),n)
  assert.deepEqual(calls,[0.2])
  a.volume_level=0.2
  syncMedia(host)
  assert.equal(read()[0][1],40)
  pending.shift()()
  await Promise.resolve()
  assert.deepEqual(calls,[0.2,0.4])
  pending.shift()()
  await Promise.resolve()
  syncMedia(host)
  assert.equal(read()[0][1],40)
  a.volume_level=0.4
  syncMedia(host)
  assert.equal(m.S.volumeTargets.size,0)
  a.volume_level=0.25
  assert.equal(read()[0][1],25)
})

import { bindGestures } from '../src/gestures.js'

test('room Sonos drag sends live, caps volume, flushes return to start and preserves swipes', async () => {
  const calls = [], ctrl = new AbortController()
  const tile = Object.assign(new EventTarget(), {
    dataset:{id:'media_player.room'}, isConnected:true, offsetHeight:100, ariaValueMax:'60',
    closest:s=>s==='[data-id]:not(:disabled)' || s==='.room' ? tile : null,
    matches:s=>s.includes('.sonos-volume'), setPointerCapture(){},
    classList:{add(){},remove(){}}, style:{setProperty(){}}, querySelector:()=>({})
  })
  const host={m:{S:{online:true},level:()=>20,missing:()=>false,kind:()=>'media_player',
    clamp:(n,min,max)=>Math.max(min,Math.min(n,max)),formatLevel:(_,n)=>n+' %'},
    haptic(){},queue(){},$:()=>({}),changeLevel:(_,before,n)=>calls.push(n),
    shiftRoom:n=>calls.push('room'+n),tap:()=>calls.push('tap')}
  bindGestures(tile,host,ctrl.signal)
  const fire=(type,y,x=0)=>tile.dispatchEvent(Object.assign(new Event('pointer'+type),
    {button:0,isPrimary:true,pointerId:1,clientX:x,clientY:y}))
  fire('down',100)
  fire('move',40)
  assert.deepEqual(calls,[60])
  fire('move',80)
  assert.equal(tile.ariaValueNow,'40')
  fire('move',100)
  fire('up',100)
  fire('down',100)
  fire('move',100,-70)
  fire('up',100,-70)
  fire('down',100)
  fire('up',100)
  await new Promise(resolve=>setTimeout(resolve,170))
  assert.deepEqual(calls,[60,20,'room1','tap'])
  ctrl.abort()
})
