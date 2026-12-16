import test from 'node:test'
import assert from 'node:assert/strict'
import { garageConfig, ready, openGate } from '../src/garage.js'
import { bindAcknowledgement } from '../src/gestures.js'
import { windowKey, steps } from '../src/routines.js'
import { sceneIcon } from '../src/ui.js'
test('garage requires a unique mapping and closed contact', async () => {
  const relay = 'switch.test_garagentor',
    contact = 'binary_sensor.door'
  const p = {
    access: [{ name: 'Garagentor', entity: contact }],
    circuits: { protected: [relay], include: [relay] },
  }
  const gate = garageConfig(p)
  assert.deepEqual(gate, { relay, contact })
  p.access.push(p.access[0])
  assert.equal(garageConfig(p), undefined)
  const states = { [relay]: { state: 'off' }, [contact]: { state: 'off' } }
  assert.ok(ready(gate, states))
  for (const state of ['on', 'unavailable', 'unknown']) {
    states[contact].state = state
    assert.ok(!ready(gate, states))
    await openGate(
      {
        m: { C: { gate }, S: { online: true } },
        hass: { states },
        queue() {
          assert.fail()
        },
      },
      relay,
    )
  }
})
test('garage hold cancels early release and sends once at 1000ms', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  globalThis.window = new EventTarget()
  globalThis.document = new EventTarget()
  const root = new EventTarget(),
    calls = [],
    relay = 'switch.test_garagentor'
  const host = {
    m: { C: { gate: { relay, contact: 'sensor' } }, S: { online: true } },
    hass: {
      states: { sensor: { state: 'off' }, [relay]: { state: 'off' } },
      callService(...args) {
        calls.push(args)
      },
    },
    queue() {},
    toast() {},
    haptic() {},
  }
  root.closest = () => root
  root.setPointerCapture = () => {}
  root.animate = () => null
  root.dataset = { gate: relay }
  root.isConnected = true
  const ctrl = new AbortController()
  bindAcknowledgement(root, host, ctrl.signal)
  const down = () =>
    root.dispatchEvent(
      Object.assign(new Event('pointerdown'), { isPrimary: true, pointerId: 1, button: 0 }),
    )
  down()
  t.mock.timers.tick(999)
  root.dispatchEvent(new Event('pointerup'))
  t.mock.timers.tick(1000)
  assert.equal(calls.length, 0)
  down()
  t.mock.timers.tick(999)
  assert.equal(calls.length, 0)
  t.mock.timers.tick(1)
  assert.deepEqual(calls, [['switch', 'turn_on', { entity_id: relay }]])
  ctrl.abort()
  delete globalThis.window
  delete globalThis.document
})
test('same night after midnight, morning radio independent of sunlight', () => {
  const key = (h) => windowKey('Europe/Berlin', 'night', new Date(h))
  assert.equal(key('2026-01-03T22:00Z'), key('2026-01-04T02:00Z'))
  const m = {
    S: {},
    C: { routine: { radio: 'input_button.radio', covers: [], lights: [], zone: 'UTC' } },
    state: () => 'above_horizon',
  }
  assert.equal(steps(m, 'morning')[0].service, 'press')
  assert.ok(!steps(m, 'night').some((c) => c.id === m.C.routine.radio))
  assert.deepEqual(['Abend', 'Kino', 'Hell'].map(sceneIcon), ['🌇', '🎬', '☀️'])
})
