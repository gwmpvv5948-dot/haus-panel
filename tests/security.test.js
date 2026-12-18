import test from 'node:test'
import assert from 'node:assert/strict'
import { model } from '../src/model.js'
import {
  demoSecurity,
  securityState,
  securityView,
  gateDirection,
  securityHistory,
  securityAction,
} from '../src/security.js'
import { garageConfig, gateView, gateCommand } from '../src/garage.js'
function fixture() {
  const C = {
    ...demoSecurity(),
    rooms: [],
    names: {},
    homeStatus: 'input_select.home',
    securityZone: 'UTC',
    weather: 'weather.home',
    circuits: [],
    meters: [],
    scenes: {},
  }
  const m = model(C)
  const { S } = m
  S.online = S.signedIn = true
  for (const [id, [friendly_name, device_class]] of Object.entries(C.demoContacts))
    S.entities[id] = { state: 'off', attributes: { friendly_name, device_class } }
  S.entities[C.gate.relay] = { state: 'off' }
  S.entities[C.homeStatus] = { state: 'Zuhause' }
  const calls = []
  return {
    m,
    calls,
    isConnected: true,
    hass: {
      states: S.entities,
      user: { id: 'test' },
      callService(...a) {
        calls.push(a)
      },
    },
    queue() {},
    clearUndo() {},
    haptic() {},
  }
}
test('security counts, urgency, offline, aliases and manual bolt', () => {
  const h = fixture(),
    { m } = h,
    { C, S } = m
  const noon = Date.parse('2026-12-17T12:00Z')
  const summary = () => securityState(m, gateView(m), noon)
  assert.equal(summary().secured, 8)
  assert.equal(summary().tone, 'green')
  S.entities[C.door].state = 'on'
  assert.equal(summary().tone, 'amber')
  assert.equal(securityState(m, gateView(m), noon + 10 * 3600000).tone, 'red')
  S.entities[C.door].state = 'off'
  S.entities[C.windows[0]].state = 'on'
  S.entities[C.weather] = { state: 'rainy' }
  assert.equal(summary().tone, 'red')
  assert.match(summary().subtitle, /Küche/)
  S.entities[C.windows[0]].state = 'unknown'
  S.entities['binary_sensor.riegel'].state = 'on'
  assert.equal(summary().secured, 6)
  const html = securityView(h)
  assert.match(html, /1 ohne Signal/)
  assert.match(html, /Bitte von Hand abschließen/)
  assert.doesNotMatch(html, /Verriegeln schieben/)
  C.security_options = {
    hidden: [C.windows[0]],
    aliases: { CA: 'Test' },
    names: { [C.door]: 'Eingang' },
  }
  assert.equal(summary().total, 7)
  assert.match(securityView(h), /Eingang/)
  assert.match(securityView(h), /Test/)
})
test('paired relay checks live direction, end contact, stop and timeout', async (t) => {
  globalThis.document = { hidden: false }
  t.after(() => delete globalThis.document)
  t.mock.timers.enable({ apis: ['Date'], now: 1700000000000 })
  const h = fixture(),
    { m, calls } = h,
    { C, S } = m,
    contact = S.entities[C.gate.contact]
  const v = () => gateView(m)
  const send = (cmd) => gateCommand(h, cmd)
  assert.equal(gateDirection(v()), 'open')
  contact.state = 'on'
  await send('open')
  assert.equal(calls.length, 0)
  assert.equal(gateDirection(v()), 'close')
  await send('close')
  assert.equal(v().remaining, 8)
  t.mock.timers.tick(2000)
  assert.equal(v().remaining, 6)
  contact.state = 'off'
  contact.last_changed = new Date().toISOString()
  await send('stop')
  assert.equal(calls.length, 1)
  assert.equal(v().moving, false)
  await send('open')
  t.mock.timers.tick(1500)
  contact.state = 'on'
  contact.last_changed = new Date().toISOString()
  assert.equal(v().state, 'opening')
  await send('stop')
  assert.equal(calls.length, 3)
  assert.equal(v().state, 'stopped')
  assert.equal(gateDirection(v()), 'pulse')
  contact.state = 'off'
  t.mock.timers.tick(2000)
  contact.last_changed = new Date().toISOString()
  assert.equal(v().state, 'closed')
  await send('open')
  t.mock.timers.tick(23000)
  assert.ok(v().timeout)
  assert.equal(gateDirection(v()), 'pulse')
  assert.match(securityView(h), /Tor meldet keinen Endzustand/)
  assert.equal(
    garageConfig(null, { gate_impulse: 'button.garage', gate_contact: 'binary_sensor.garage' }).paired,
    true,
  )
  assert.equal(garageConfig(null, { gate_impulse: 'button.garage' }), undefined)
})
test('24h history spans midnight and excludes older states', async (t) => {
  const h = fixture()
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-17T12:00Z') })
  h.m.S.scHistory = true
  let request
  h.hass.callWS = (req) => {
    request = req
    return {
      [h.m.C.gate.contact]: [
        { s: 'on', lc: Date.parse('2026-12-16T11:59Z') / 1000 },
        { s: 'off', lc: Date.parse('2026-12-16T23:59Z') / 1000 },
        { s: 'on', lc: Date.parse('2026-12-17T08:15Z') / 1000 },
      ],
    }
  }
  await securityHistory(h)
  assert.equal(request.start_time, '2026-12-16T12:00:00.000Z')
  assert.equal(new Set(request.entity_ids).size, 8)
  assert.equal(h.m.S.scEvents.length, 2)
  assert.match(securityView(h), /23:59 Garage zu/)
  assert.match(securityView(h), /<span>00:00<\/span><span>03:00<\/span>/)
  assert.match(securityView(h), /08:15 Garage auf/)
})

test('selecting an older marker keeps the two newest events below the timeline', () => {
  const h = fixture()
  const now = Date.now()
  h.m.S.scHistory = true
  h.m.S.scEvents = ['Alt', 'Vorletztes', 'Neuestes'].map((label, i) => ({
    label, time: now - (3 - i) * 60000, category: 'door', key: String(i),
  }))
  h.queue = () => {}
  securityAction(h, 'event', h.m.S.scEvents[0].key)
  assert.match(securityView(h), /role="status".*Alt/ )
  const list = securityView(h).split('<div class="sc-events">')[1].split('</div>')[0]
  assert.match(list, /Neuestes.*Vorletztes/)
  assert.doesNotMatch(list, /Alt/)
})

test('garage, door and window recoveries only count changes from a known position', async () => {
  const h = fixture()
  const { C, S } = h.m
  const ids = [C.gate.contact, C.door, C.windows[0]]
  const now = Math.floor(Date.now() / 1000)
  const rows = ['unknown', 'off', 'unknown', 'unavailable', 'off', 'on', 'unknown', 'on', 'unavailable', 'off']
    .map((s, i) => ({ s, lc: now - 10 + i }))
  h.hass.callWS = () => Object.fromEntries(ids.map((id) => [id, rows]))
  await securityHistory(h)
  for (const id of ids) {
    const events = S.scEvents.filter((e) => e.key.endsWith('-' + id))
    assert.deepEqual(events.map((e) => e.time), [(now - 5) * 1000, (now - 1) * 1000])
    assert.match(events[0].label, / auf$/)
    assert.match(events[1].label, / zu$/)
  }
})
