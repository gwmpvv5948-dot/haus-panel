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
