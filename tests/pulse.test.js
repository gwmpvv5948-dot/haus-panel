import test from 'node:test'
import assert from 'node:assert/strict'
import { garageConfig, gateView, garageCard, gateCommand, confirmGate } from '../src/garage.js'
import { bindGestures } from '../src/gestures.js'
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
  assert.equal(gate.relay, relay)
  assert.equal(gate.contact, contact)
  assert.equal(gate.confirm, true)
  p.access.push(p.access[0])
  assert.equal(garageConfig(p), undefined)
  const entities = { [relay]: { state: 'off' }, [contact]: { state: 'on' } }
  const m = { C: { gate }, S: { entities, online: true, signedIn: true } }
  assert.match(garageCard(m, true), /gate-close/)
  assert.match(garageCard(m), /Garage schließen/)
  entities[contact].state = 'off'
  assert.match(garageCard(m, true), /gate-open/)
  entities[relay].state = 'unavailable'
  assert.match(garageCard(m, true), /Nicht verfügbar/)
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

const now = Date.parse('2026-02-01T10:00Z')
const at = (min) => new Date(now + min * 60000).toISOString()
function fixture() {
  const entities = {
    'cover.demo': {
      state: 'closed',
      last_changed: at(-60),
      attributes: { device_class: 'garage', supported_features: 11 },
    },
    'sensor.distance': { state: '0.45', attributes: { unit_of_measurement: 'km' } },
    'sensor.direction': { state: 'towards' },
    'zone.home': { state: '1' },
  }
  const gate = garageConfig(
    null,
    {
      gate_vehicle: 'device_tracker.test',
      gate_distance: 'sensor.distance',
      gate_direction: 'sensor.direction',
    },
    entities,
  )
  return { C: { gate, sun: 'sun.sun' }, S: { entities, signedIn: true, online: true } }
}
test('demo proximity, thresholds, return and open warning', () => {
  const m = fixture(),
    e = m.S.entities,
    door = e['cover.demo']
  assert.equal(m.C.gate.cover, 'cover.demo')
  e['sensor.distance'].state = '0.5'
  assert.equal(gateView(m, now).arrival, false)
  assert.match(garageCard(m, false, gateView(m, now)), /Garage öffnen/)
  e['sensor.distance'].state = '0.45'
  assert.match(garageCard(m, false, gateView(m, now)), /Zum Öffnen schieben/)
  Object.assign(door, { state: 'open', last_changed: at(0) })
  assert.equal(gateView(m, now + 599999).warning, false)
  assert.match(garageCard(m, false, gateView(m, now + 600000)), /Garage seit 10 min offen/)
  e['zone.home'].state = '0'
  assert.equal(gateView(m, now).warning, true)
  e['zone.home'].state = '1'
  e['sun.sun'] = { state: 'below_horizon' }
  assert.equal(gateView(m, now).warning, true)
  door.state = 'closed'
  assert.equal(gateView(m, now + 660000).arrival, false)
  door.state = 'opening'
  assert.match(garageCard(m), /gate-fill unknown/)
  door.attributes.current_position = 42
  assert.match(garageCard(m), /width:42%/)
  door.state = 'jammed'
  assert.match(garageCard(m), /klemmt/)
})
test('recent vehicle arrival expires after five minutes, stale arrivals do not start a card', () => {
  const m = fixture()
  m.S.entities['sensor.direction'].state = 'stationary'
  m.S.entities['device_tracker.test'] = { state: 'home', last_changed: at(0) }
  assert.ok(!gateView(structuredClone(m), now + 181000).arrival)
  assert.ok(gateView(m, now + 120000).arrival)
  assert.ok(gateView(m, now + 299999).arrival)
  assert.ok(!gateView(m, now + 300000).arrival)
})
test('no garage calls on tap, double tap, keyboard or 84% slide. 85% needs confirmation', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  globalThis.document = {
    hidden: false,
    createElement: () => ({ dataset: {}, remove() {}, setAttribute() {} }),
  }
  t.after(() => delete globalThis.document)
  const root = new EventTarget(),
    calls = [],
    ctrl = new AbortController(),
    m = fixture()
  const host = {
    m,
    isConnected: true,
    hass: {
      states: m.S.entities,
      user: { id: 'demo' },
      callService(...args) {
        calls.push(args)
      },
    },
    show(key) {
      this.detail = [key]
    },
    queue() {},
    close() {
      this.detail = null
    },
    clearUndo() {},
    haptic() {},
    app: { append() {} },
    toast() {
      assert.fail()
    },
  }
  m.clamp = (n, a, b) => Math.max(a, Math.min(n, b))
  Object.assign(root, {
    dataset: { slide: 'gate-open' },
    isConnected: true,
    clientWidth: 248,
    classList: { remove() {} },
    setPointerCapture() {},
    matches() {
      return false
    },
    closest: (s) => (['[data-slide]', 'i'].includes(s) ? root : null),
    querySelector: () => ({ style: {} }),
  })
  bindGestures(root, host, ctrl.signal)
  const event = (type, x, key) =>
    root.dispatchEvent(
      Object.assign(new Event(type), {
        key,
        button: 0,
        isPrimary: true,
        pointerId: 1,
        clientX: x,
        clientY: 20,
      }),
    )
  for (const dx of [0, 0, 168]) {
    event('pointerdown', 0)
    event('pointermove', dx)
    event('pointerup', dx)
  }
  event('keydown', 0, 'End')
  event('keydown', 0, 'Enter')
  assert.equal(host.detail, undefined)
  assert.deepEqual(calls, [])
  event('pointerdown', 0)
  event('pointermove', 170)
  event('pointerup', 170)
  assert.deepEqual(host.detail, ['gateConfirm'])
  assert.deepEqual(calls, [])
  await confirmGate(host)
  assert.deepEqual(calls, [['cover', 'open_cover', { entity_id: 'cover.demo' }]])
  await gateCommand(host, 'stop')
  assert.equal(calls[1][1], 'stop_cover')
  ctrl.abort()
})

test('impulse close needs fresh visual confirmation even when opening confirmation is disabled', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  globalThis.document = { hidden: false, createElement: () => ({ remove() {}, setAttribute() {} }) }
  t.after(() => delete globalThis.document)
  const calls = [],
    gate = { relay: 'switch.demo', contact: 'binary_sensor.demo', near: [], confirm: false }
  const states = {
    [gate.relay]: { state: 'off', last_changed: at(-1) },
    [gate.contact]: { state: 'on', last_changed: at(-2) },
  }
  const m = { C: { gate }, S: { entities: states, signedIn: true, online: true } }
  const host = {
    m,
    isConnected: true,
    hass: {
      states,
      user: { id: 'demo' },
      callService(...args) {
        calls.push(args)
      },
    },
    show(key) {
      this.detail = [key]
    },
    queue() {},
    close() {
      this.detail = null
    },
    clearUndo() {},
    haptic() {},
    app: { append() {} },
    toast() {},
  }
  await gateCommand(host, 'close')
  assert.equal(host.pendingGate.command, 'close')
  assert.equal(calls.length, 0)
  states[gate.relay].last_changed = at(0)
  await confirmGate(host)
  assert.equal(calls.length, 0)
  await gateCommand(host, 'close')
  states[gate.contact].state = 'off'
  await confirmGate(host)
  assert.equal(calls.length, 0)
  assert.match(garageCard(m), /Garage öffnen/)
  states[gate.contact].state = 'on'
  await gateCommand(host, 'close')
  await confirmGate(host)
  await confirmGate(host)
  assert.deepEqual(calls, [['switch', 'turn_on', { entity_id: gate.relay }]])
})
