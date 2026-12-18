import test from 'node:test'
import assert from 'node:assert/strict'
import { syncLife } from '../src/hut-life.js'
import { bindPress } from '../src/hut-press.js'

function panel(callWS) {
  return { m: { S: {} }, hass: { callWS }, options: { life_store: true },
    isConnected: true, toast() {}, queue() {} }
}

test('Two clients read the same life, demo never touches HA', async () => {
  let affection = 50
  const send = async msg => {
    assert.equal(msg.type, 'haus_panel/life')
    if (msg.pet) affection += 4
    return { affection }
  }
  const first = panel(send), second = panel(send)
  await syncLife(first, { pet: true })
  await syncLife(second)
  assert.equal(second.m.life.affection, 54)
  first.m.S.demo = true
  await syncLife(first, { pet: true })
  assert.equal(affection, 54)
})

test('Slow reads cannot overwrite a more recent stroke', async () => {
  let finish
  const host = panel(msg => msg.pet ? { affection: 55 } : new Promise(resolve => { finish = resolve }))
  const pending = syncLife(host)
  await syncLife(host, { pet: true })
  finish({ affection: 51 })
  await pending
  assert.equal(host.m.life.affection, 55)
})

test('Horizontal strokes only count on an idle companion', () => {
  const button = new EventTarget()
  let idle = true, count = 0
  button.closest = () => idle
  const hut = new EventTarget()
  hut.closest = () => button
  hut.hasAttribute = () => false
  hut.addEventListener('hut-pet', () => count++)
  bindPress(hut, new AbortController().signal)
  const point = (type, x, y) => button.dispatchEvent(Object.assign(new Event(type),
    { isPrimary: true, button: 0, pointerId: 1, clientX: x, clientY: y }))
  for (const [x, y] of [[1, 2], [4, 45], [38, 6]]) {
    point('pointerdown', 0, 0)
    point('pointerup', x, y)
  }
  idle = false
  point('pointerdown', 0, 0)
  point('pointerup', 40, 0)
  assert.equal(count, 1)
})
