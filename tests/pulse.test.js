import {
  analyseGate,
  habitAt,
  dismissHabit,
  normalizeHistory,
  loadGateHistory,
} from '../src/gate-history.js'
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
  assert.match(garageCard(m), /Garage schließen<\/b>/)
  entities[contact].state = 'off'
  assert.match(garageCard(m, true), /gate-open/)
  entities[relay].state = 'unavailable'
  assert.match(garageCard(m, true), /Zuletzt zu/)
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
  }
  const gate = garageConfig(null, {}, entities)
  gate.zone = 'UTC'
  return { C: { gate, sun: 'sun.sun' }, S: { entities, signedIn: true, online: true } }
}
test('garage cancels scrolling and short presses, one second needs confirmation', async (t) => {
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
    dataset: { gateHold: 'open' },
    isConnected: true,
    clientWidth: 248,
    classList: { add() {}, remove() {} },
    setPointerCapture() {},
    matches() {
      return false
    },
    closest: (s) => (['[data-gate-hold]'].includes(s) ? root : null),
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
  event('pointerdown', 0)
  t.mock.timers.tick(999)
  event('pointerup', 0)
  assert.equal(host.detail, undefined)
  assert.deepEqual(calls, [])
  event('pointerdown', 0)
  event('pointermove', 170)
  t.mock.timers.tick(1100)
  event('pointerup', 170)
  assert.equal(host.detail, undefined)
  event('pointerdown', 0)
  t.mock.timers.tick(1000)
  assert.equal(host.detail, undefined)
  event('pointerup', 0)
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
    gate = { relay: 'switch.demo', contact: 'binary_sensor.demo', confirm: false }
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
  assert.match(garageCard(m), /Garage öffnen<\/b>/)
  states[gate.contact].state = 'on'
  await gateCommand(host, 'close')
  await confirmGate(host)
  await confirmGate(host)
  assert.deepEqual(calls, [['switch', 'turn_on', { entity_id: gate.relay }]])
})

test('18 weekday trips, 20 minute grouping, timeline, dismissal and warning precedence', () => {
  const m = fixture(),
    t = Date.parse('2026-02-02T17:00:00Z')
  const events = []
  for (let i = 0; i < 18; i++) {
    const time =
      t - (3 + Math.floor(i / 5) * 7 + (i % 5)) * 86400000 + Math.round(2 + (i * 29) / 17) * 60000
    events.push(
      { time, state: 'opening' },
      { time: time + 7000 + (i % 3) * 1000, state: 'open' },
      { time: time + 60000, state: 'closed' },
    )
  }
  m.S.gateStats = analyseGate(
    events.sort((a, b) => a.time - b.time),
    'UTC',
  )
  assert.equal(m.S.gateStats.seconds, 8)
  assert.equal(m.S.gateStats.clusters[0].points.length, 18)
  assert.ok(!habitAt(m, t - 5 * 3600000))
  assert.ok(!habitAt(m, t - 86400000))
  assert.match(garageCard(m, false, gateView(m, t)), /Gleich dran/)
  const e = m.S.entities,
    door = e['cover.demo']
  Object.assign(door, { state: 'open', last_changed: new Date(t - 600000).toISOString() })
  const v = gateView(m, t)
  assert.ok(v.warning && !v.habit)
  assert.match(garageCard(m, false, v), /Garage seit 10 min offen/)
  e['zone.home'] = { state: '0' }
  assert.equal(gateView(m, t - 1).warning, false)
  e['sun.sun'] = { state: 'below_horizon', last_changed: new Date(t - 3600000).toISOString() }
  assert.match(gateView(m, t - 1).reason, /dunkel seit 16:00/)
  m.C.gate.sunset = false
  assert.equal(gateView(m, t - 1).warning, false)
  dismissHabit(m, t)
  assert.ok(!habitAt(m, t + 60000))
  assert.ok(habitAt(m, t + 86400000))
})
test('real feedback overrides estimates, timeout and stop reflect actual features', () => {
  const m = fixture(),
    e = m.S.entities['cover.demo']
  Object.assign(e, { state: 'opening', last_changed: at(0) })
  const view = (ms) => gateView(m, now + ms)
  assert.equal(view(4000).progress, 0.5)
  assert.match(view(4000).info, /noch 4 s/)
  const movingCard = garageCard(m, false, view(4000))
  assert.match(movingCard, /gateStop/)
  assert.match(movingCard, /gate-meter/)
  assert.match(movingCard, /Noch ca. [0-9]+ s/)
  assert.match(movingCard, /gate-drawing/)
  assert.doesNotMatch(movingCard, /data-gate-hold/)
  e.attributes.supported_features = 3
  assert.doesNotMatch(garageCard(m, false, view(4000)), /gateStop/)
  e.attributes.current_position = 42
  assert.equal(view(4000).progress, 0.42)
  delete e.attributes.current_position
  e.state = 'open'
  assert.equal(view(6000).state, 'open')
  assert.equal(m.S.travel, null)
  e.state = 'opening'
  assert.equal(view(8000).progress, 0.95)
  assert.match(view(8000).info, /gleich fertig/)
  assert.equal(view(22999).timeout, false)
  assert.match(view(23000).title, /keinen Endzustand/)
  e.state = 'unavailable'
  assert.equal(view(1799999).notice, false)
  assert.equal(view(1800000).notice, true)
  assert.match(garageCard(m, false, view(1800000)), /aria-disabled="true"/)
})
test('history only asks for the gate, once per hour, and normalizes relay contact', async () => {
  const m = fixture(),
    g = m.C.gate
  const calls = []
  const host = {
    m,
    hass: {
      callWS: async (q) => {
        calls.push(q)
        return {
          'cover.demo': [
            { s: 'opening', lu: 100 },
            { s: 'open', lu: 108 },
          ],
        }
      },
    },
    queue() {},
  }
  await loadGateHistory(host)
  await loadGateHistory(host)
  assert.equal(calls.length, 1)
  assert.deepEqual(calls[0].entity_ids, ['cover.demo'])
  assert.equal(m.S.gateStats.seconds, 8)
  assert.equal(
    normalizeHistory([{ s: 'on', lu: 123 }], { contact: 'binary_sensor.demo' })[0].state,
    'open',
  )
  assert.equal(garageCard({ C: {}, S: {} }), '')
})

test('offline display uses history and a per-user cache without enabling a command', (t) => {
  const store = new Map()
  globalThis.localStorage = { getItem: (k) => store.get(k), setItem: (k, v) => store.set(k, v) }
  t.after(() => delete globalThis.localStorage)
  const offline = () => {
    const m = fixture()
    m.S.gateUser = 'test'
    m.S.entities['cover.demo'].state = 'unavailable'
    return m
  }
  const m = offline()
  assert.match(gateView(m, now).info, /Noch kein Torstatus/)
  m.S.gateEvents = [
    { state: 'open', time: now - 600000 },
    { state: 'unavailable', time: now - 1000 },
  ]
  const view = gateView(m, now)
  assert.equal(view.info, 'Zuletzt offen · 09:50')
  const html = garageCard(m, false, view)
  assert.match(html, /gate-close/)
  assert.match(html, /aria-disabled="true"/)
  assert.doesNotMatch(garageCard(m, true, view), /Keine Verbindung/)
  const next = offline()
  assert.equal(gateView(next, now).info, view.info)
  next.S.entities['cover.demo'] = { state: 'closed', last_changed: at(0) }
  assert.equal(gateView(next, now).info, 'Zu · seit 10:00')
  assert.equal(gateView(offline(), now).info, 'Zuletzt zu · 10:00')
  const other = offline()
  other.S.gateUser = 'other'
  assert.equal(gateView(other, now).info, 'Noch kein Torstatus')
})

test('MQTT fallback requires fresh matching live check and expires across confirmation', async (t) => {
  globalThis.document = { hidden: false }
  t.after(() => delete globalThis.document)
  const gate = { relay: 'switch.demo', contact: 'binary_sensor.primary', confirm: false, minutes: 10 }
  const check = 'sensor.haus_panel_gate_check',
    backup = 'binary_sensor.mqtt',
    now = Date.now()
  const proof = gate.contact + '|' + backup + '|off|' + Math.floor(now / 1000)
  const states = {
    [gate.relay]: { state: 'off', last_changed: at(-1) },
    [gate.contact]: { state: 'unavailable' },
    [backup]: { state: 'off', attributes: { device_class: 'garage_door' }, last_changed: at(-2) },
    [check]: { state: proof },
  }
  const m = { C: { gate }, S: { entities: states, signedIn: true, online: true } }
  const calls = []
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
    close() {
      this.detail = null
    },
    toast() {},
    queue() {},
    clearUndo() {},
    haptic() {},
  }
  assert.match(garageCard(m), /MQTT/)
  assert.equal(gateView(m, now + 21000).state, 'unavailable')
  states[backup].state = 'on'
  assert.equal(gateView(m).state, 'unavailable')
  states[backup].state = 'off'
  await gateCommand(host, 'open')
  assert.equal(host.pendingGate.sensor, backup)
  states[check].state = 'unavailable'
  await confirmGate(host)
  assert.equal(calls.length, 0)
  states[check].state = proof
  await gateCommand(host, 'open')
  states[gate.contact] = { ...states[backup] }
  assert.doesNotMatch(garageCard(m), /MQTT/)
  await confirmGate(host)
  assert.equal(calls.length, 0)
  states[gate.contact].state = 'unavailable'
  await gateCommand(host, 'open')
  await confirmGate(host)
  assert.deepEqual(calls, [['switch', 'turn_on', { entity_id: gate.relay }]])

  await gateCommand(host, 'stop')
  assert.equal(calls.length, 1)
  const start = Date.now() - 2000
  m.S.travel.start = start
  states[gate.contact] = { state: 'on', last_changed: new Date(start + 500).toISOString() }
  states[gate.relay] = { state: 'on', last_changed: new Date(start + 100).toISOString() }
  await gateCommand(host, 'stop')
  assert.equal(calls.length, 1)
  states[gate.relay] = { state: 'off', last_changed: new Date(start + 1050).toISOString() }
  assert.match(garageCard(m), /gateStop/)
  assert.equal(gateView(m, start + 9000).pulseStop, false)
  m.S.travel = { command: 'open', pulse: true, start }
  await gateCommand(host, 'stop')
  await gateCommand(host, 'stop')
  assert.equal(calls.length, 2)
  assert.deepEqual(calls[1], ['switch', 'turn_on', { entity_id: gate.relay }])
  assert.match(garageCard(m), /Stopp gesendet/)

  states[check].state = proof + '|direct'
  states[gate.contact].state = 'off'
  gate.confirm = true
  gateView(m)
  await gateCommand(host, 'open')
  assert.equal(calls.length, 3)
  states[check].state = 'unavailable'
  states['sensor.haus_panel_gate_direct'] = { state: gate.contact }
  m.S.travel = null
  states[gate.contact].state = 'on'
  await gateCommand(host, 'pulse')
  assert.equal(calls.length, 3)
  await gateCommand(host, 'close')
  assert.equal(calls.length, 4)
  assert.equal(host.pendingGate, null)
})

test('impulse requires a hold and confirmation and shows stop for eight seconds', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1700000000000 })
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
    dataset: { gateHold: 'pulse' },
    isConnected: true,
    clientWidth: 248,
    classList: { add() {}, remove() {} },
    setPointerCapture() {},
    matches() {
      return false
    },
    closest: (s) => (['[data-gate-hold]'].includes(s) ? root : null),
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

  const gate = { contact: 'binary_sensor.test', relay: 'switch.test', habit: false, minutes: 10 }
  m.C = { ...m.C, gate }
  const live = m.S.entities
  m.S.signedIn = true
  live['sensor.haus_panel_gate_direct'] = { state: gate.contact }
  live[gate.contact] = { state: 'unavailable' }
  live[gate.relay] = { state: 'off' }
  const hold = async () => {
    event('pointerdown', 0)
    t.mock.timers.tick(1000)
    event('pointerup', 0)
    if (host.pendingGate) await confirmGate(host)
  }
  assert.match(garageCard(m), /gate-pulse/)
  event('pointerdown', 0)
  t.mock.timers.tick(1000)
  event('pointerup', 0)
  assert.equal(host.pendingGate.command, 'pulse')
  assert.equal(calls.length, 0)
  await confirmGate(host)
  await Promise.resolve()
  assert.equal(calls.length, 1)
  assert.match(garageCard(m), /gateStop/)
  await gateCommand(host, 'stop')
  assert.equal(calls.length, 1)
  t.mock.timers.tick(1000)
  await gateCommand(host, 'stop')
  assert.equal(calls.length, 2)
  assert.match(garageCard(m), /gate-pulse/)
  assert.match(garageCard(m), /data-gate-hold="pulse" aria-disabled="true"/)
  await gateCommand(host, 'pulse')
  assert.equal(calls.length, 2)
  t.mock.timers.tick(1000)
  live[gate.contact].state = 'on'
  await hold()
  await Promise.resolve()
  assert.equal(calls.length, 3)
  t.mock.timers.tick(8000)
  assert.match(garageCard(m), /gate-pulse/)
  await gateCommand(host, 'stop')
  live[gate.relay].state = 'unavailable'
  await hold()
  assert.equal(calls.length, 3)
  ctrl.abort()
})

import { indoorAverage } from '../src/screens/puls.js'

test('Puls excludes garden at any temperature, including unmarked HA areas and shared sensors', () => {
  const values = [21.5, 17.39, 21.0693, 18.8, 21.8, 19.3, 27.2]
  const rooms = values.map((v, i) => ({ temp: 'sensor.' + i }))
  const states = Object.fromEntries(rooms.map((r, i) => [r.temp, values[i]]))
  const num = id => Number(states[id])
  rooms.push({ temp: 'sensor.0' }, { temp: 'sensor.unavailable' }, { outside: true, temp: 'terrace' })
  states.terrace = 3
  for (const garden of [{id:'garten'}, {id:'ops_garten'}, {id:'other', name:'Garten'}]) {
    for (const v of [102.5, -5, 3.5, 21]) {
      states.outdoor = v
      assert.equal(indoorAverage([...rooms, {...garden, temp:'outdoor'}, {temp:'outdoor'}], num).toFixed(1), '21.0')
    }
  }
  assert.ok(Number.isNaN(indoorAverage([{id:'garten',temp:'outdoor'}], num)))
})

test('garage icon takes 15 seconds in both directions independently of travel and contact timing', () => {
  for (const opening of [true, false]) {
    const m = fixture(), gate = m.S.entities['cover.demo']
    gate.state = opening ? 'opening' : 'closing'
    gate.last_changed = at(0)
    const v = gateView(m, now + 7500)
    assert.equal(v.iconMotion.open, .5)
    assert.equal(v.seconds, 8)
    assert.equal(v.remaining, 1)
    gate.state = opening ? 'open' : 'closed'
    const early = gateView(m, now + 9000)
    assert.equal(early.state, gate.state)
    assert.equal(early.iconMotion.open, opening ? .6 : .4)
    assert.equal(gateView(m, now + 15000).iconMotion.active, false)
  }
})
test('restoring the last known garage reading never starts the icon', () => {
  const m = fixture(), gate = m.S.entities['cover.demo']
  gateView(m, now)
  gate.state = 'unavailable'
  gateView(m, now + 100)
  gate.state = 'closed'
  assert.equal(gateView(m, now + 200).iconMotion, undefined)
  gate.state = 'open'
  gateView(m, now + 300)
  assert.equal(gateView(m, now + 7800).iconMotion.open, .5)
})
