import test from 'node:test'
import assert from 'node:assert/strict'
import { fleet, demoFleet, readCar, carNotices } from '../src/fleet.js'
import { carView, carCard } from '../src/fleet-view.js'
import { carAction, gestureOK, limitAt, nextSeat } from '../src/fleet-actions.js'
function fixture() {
  const m = { C: {}, S: { page: 'auto', online: true, entities: {} }, esc: (s) => String(s ?? '') }
  demoFleet(m)
  const calls = [],
    toasts = []
  return {
    m,
    calls,
    detail: ['auto'],
    toasts,
    queue() {},
    toast(t) {
      toasts.push(t)
    },
    hass: {
      async callService(...args) {
        calls.push(args)
      },
    },
  }
}
test('Fleet maps per device and domain, excludes energy sites and hides absent controls', () => {
  const devices = [
    { id: 'a', name: 'A', model: 'Model 3' },
    { id: 'b', model: 'Powerwall' },
    { id: 'c', model: 'Model Y' },
  ]
  const rows = [
    ['sensor.alpha', 'charge_state_charging_state'],
    ['switch.beta', 'charge_state_charging_state'],
    ['sensor.xyz'],
    ['lock.delta', 'vehicle_state_locked'],
    ['sensor.gamma', 'charge_state_battery_level', 'b'],
    ['button.s', 'wake', 'c'],
  ].map(([entity_id, translation_key, device_id = 'a']) => ({
    entity_id,
    translation_key,
    device_id,
    platform: 'tesla_fleet',
  }))
  const cars = fleet(
    rows,
    devices,
    { 'sensor.xyz': { attributes: { device_class: 'battery' } } },
    { fleet_devices: ['c', 'a', 'b'] },
  )
  assert.deepEqual(
    cars.map((c) => c.id),
    ['c', 'a'],
  )
  assert.deepEqual(cars[1].ids, {
    battery: 'sensor.xyz',
    charge: 'switch.beta',
    status: 'sensor.alpha',
    doors: 'lock.delta',
  })
  const { m } = fixture()
  m.C.fleet = cars
  m.S.carIndex = 1
  m.S.carTab = 1
  assert.doesNotMatch(carView(m), /Ladeklappe|Heute geladen|data-gesture="limit"/)
})
test('Puls always shows the vehicle charge and vehicle always opens first', () => {
  const { m } = fixture(),
    v = readCar(m)
  assert.match(carCard(m), /Demoauto/)
  assert.match(carView(m), /fc:tab:0" *>Fahrzeug/)
  assert.match(carView(m), /data-gesture="doors".*<\/i>Entriegeln ›/)
  v.raw('doors').state = 'unlocked'
  assert.match(carView(m), /data-gesture="doors".*<\/i>Verriegeln ›/)
  v.raw('doors').state = 'locked'
  assert.doesNotMatch(carView(m), /class="fside"|viewBox="0 0 160 300"/)
  v.raw('charge').state = 'off'
  v.raw('status').state = 'disconnected'
  v.raw('plug').state = 'off'
  assert.match(carCard(m), /68 %/)
  v.raw('battery').state='unavailable'
  assert.match(carCard(m),/68 %<small>Zuletzt/)
  v.raw('battery').state='0'
  assert.match(carCard(m),/0 %/)
  v.raw('battery').state='unknown'
  assert.match(carCard(m),/0 %<small>Zuletzt/)
  assert.match(carView(m), /class="fplan"/)
  v.raw('outside').state = '20'
  assert.match(carView(m), /class="fplan"/)
  v.raw('fl').state = '2.3'
  const alerts = []
  carNotices(m, (...row) => alerts.push(row))
  assert.match(alerts[0][2], /Reifendruck/)
})
test('Limit snaps to 5%, opening gestures require full thresholds', () => {
  const range = { min: 50, max: 95 }
  assert.deepEqual(
    [0.2, 0.724, 0.729, 1].map((x) => limitAt(x, range)),
    [50, 70, 75, 95],
  )
  for (const [k, n] of [
    ['doors', 0.85],
    ['frunk', 1000],
    ['trunk', 1000],
  ]) {
    assert.equal(gestureOK(k, n - 0.001), false)
    assert.equal(gestureOK(k, n), true)
  }
})
test('Seat cycles through levels and sends once, rejects driving commands', async () => {
  const h = fixture()
  assert.deepEqual(
    ['off', 'low', 'medium', 'high'].map((x) => nextSeat(x)),
    ['low', 'medium', 'high', 'off'],
  )
  for (let i = 0; i < 3; i++) carAction(h, 'seat0')
  assert.equal(h.calls.length, 0)
  await new Promise((r) => setTimeout(r, 950))
  assert.equal(h.calls.length, 1)
  assert.equal(h.calls[0][2].option, 'high')
  readCar(h.m).raw('seat0').state = 'high'
  readCar(h.m).raw('gear').state = 'D'
  carAction(h, 'seat1')
  assert.match(h.toasts[0], /Fahrt/)
})
test('Only a deliberate hold can wake the car, sleeping commands are discarded', async () => {
  const h = fixture(),
    v = readCar(h.m)
  assert.equal(gestureOK('wake', 1199), false)
  assert.equal(gestureOK('wake', 1200), true)
  for (const status of ['off', 'unavailable', 'unknown']) {
    v.raw('online').state = status
    for (const k of ['doors', 'frunk', 'trunk', 'wake', 'blink', 'charge', 'seat0']) carAction(h, k)
  }
  v.raw('online').state = 'on'
  await new Promise((r) => setTimeout(r, 950))
  assert.equal(h.calls.length, 0)
  assert.match(h.toasts[0], /aufwecken/)
})

function lidNotices(m) {
  const rows = []
  carNotices(m, (_, __, message) => rows.push(message))
  return rows.join(' ')
}

test('Offline covers cannot create new warnings, including on cold start', () => {
  for (const state of ['off', 'asleep', 'offline', 'unknown', 'unavailable', 'sleeping']) {
    const { m } = fixture()
    const { ids } = m.C.fleet[0]
    const rows = m.S.entities
    rows[ids.online].state = state
    rows[ids.frunk].state = rows[ids.trunk].state = 'open'
    assert.doesNotMatch(lidNotices(m), /Frunk|Kofferraum/)
    assert.match(carView(m), /Frunk –/)
  }
})

test('Confirmed states survive sleep and stale readings on wake, independently per lid', () => {
  const { m } = fixture()
  const { raw } = readCar(m)
  raw('trunk').state = 'open'
  assert.match(lidNotices(m), /Kofferraum offen/)
  raw('online').state = 'off'
  raw('frunk').state = 'open'
  raw('trunk').state = 'closed'
  assert.match(carView(m), /Frunk zuletzt zu/)
  assert.match(lidNotices(m), /Kofferraum zuletzt offen/)
  assert.doesNotMatch(lidNotices(m), /Frunk/)
  assert.doesNotMatch(carView(m), /data-gesture="trunk"/)
  raw('online').state = 'on'
  raw('online').last_changed = new Date().toISOString()
  assert.match(lidNotices(m), /Kofferraum zuletzt offen/)
  raw('trunk').last_updated = raw('online').last_changed
  assert.doesNotMatch(lidNotices(m), /Kofferraum|Frunk/)
  raw('frunk').last_updated = raw('online').last_changed
  assert.match(lidNotices(m), /Frunk offen/)
})

test('Restored and disconnected states do not overwrite stored readings across page loads', t => {
  const values = new Map()
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => values.get(key), setItem: (key, value) => values.set(key, value),
  } })
  t.after(() => old ? Object.defineProperty(globalThis, 'localStorage', old) : delete globalThis.localStorage)
  const { m } = fixture()
  m.S.demo = false
  m.S.gateUser = 'one'
  const { raw } = readCar(m)
  raw('trunk').state = 'open'
  raw('trunk').attributes.restored = true
  delete m.S.lidHistory
  assert.match(carView(m), /Kofferraum zuletzt zu/)
  m.S.online = false
  delete raw('trunk').attributes.restored
  assert.doesNotMatch(lidNotices(m), /Kofferraum/)
  m.S.gateUser = 'two'
  assert.match(carView(m), /Kofferraum –/)
})

test('offline door and window reports are historical only, including after app launch', () => {
  const {m,calls} = fixture()
  const {ids} = m.C.fleet[0]
  const e = m.S.entities
  Object.assign(e[ids.online], {state:'off',last_changed:new Date().toISOString()})
  e[ids.door1].state='on'
  e[ids.windows].state='open'
  e[ids.doors].state='unlocked'
  const html=carView(m)
  assert.match(html,/Beifahrertür vorne zuletzt offen · \d\d:\d\d Uhr/)
  assert.match(html,/Fenster zuletzt offen · \d\d:\d\d Uhr/)
  assert.doesNotMatch(html,/Fenster schließen|Türen offen|Fenster offen|data-gesture="doors"/)
  assert.doesNotMatch(lidNotices(m),/Fenster|Türen|Nicht verriegelt/)
  assert.deepEqual(calls,[])
})

test('offline changes cannot overwrite contacts and wake requires fresh readings', () => {
  const {m}=fixture()
  const {raw}=readCar(m)
  raw('online').state='off'
  raw('door0').state='on'
  raw('windows').state='open'
  assert.match(carView(m),/Türen zuletzt zu/)
  assert.match(carView(m),/Fenster zuletzt zu/)
  raw('online').state='on'
  raw('online').last_changed=new Date().toISOString()
  assert.doesNotMatch(lidNotices(m),/Fenster/)
  raw('windows').last_updated=raw('door0').last_updated=raw('online').last_changed
  assert.match(carView(m),/Türen offen/)
  assert.match(lidNotices(m),/Fenster offen/)
  m.S.online=false
  assert.doesNotMatch(lidNotices(m),/Fenster/)
})

test('offline contacts list each reported position once, most recent first', () => {
  const {m}=fixture()
  const {ids}=m.C.fleet[0]
  const e=m.S.entities
  for (const i of [1,2]) {
    ids['win'+i]='binary_sensor.win'+i
    e[ids['win'+i]]={state:'on', last_updated:new Date(Date.now()-i*60000).toISOString()}
  }
  e[ids.windows].state='open'
  e[ids.door3].state='on'
  readCar(m)
  e[ids.online].state='off'
  const html=carView(m)
  assert.match(html,/Tür hinten rechts zuletzt offen/)
  assert.match(html,/Beifahrerfenster vorne zuletzt offen.*Fenster hinten links zuletzt offen/s)
  assert.doesNotMatch(html,/Fenster zuletzt offen/)
})

test('low battery notice starts strictly below 15 percent and keeps evening and cable checks', () => {
  const {m} = fixture()
  const {ids} = m.C.fleet[0]
  const e = m.S.entities
  e[ids.online].state = 'on'
  function warned(percent,hour=20,cable='off') {
    e[ids.battery].state = String(percent)
    e[ids.plug].state = cable
    e[ids.status].state = cable === 'on' ? 'Charging' : 'Disconnected'
    const messages = []
    carNotices(m, (_,__,message)=>messages.push(message),hour)
    assert.doesNotMatch(messages.join(' '), /Kabel fehlt/i)
    return messages.some(message=>message.includes('Akku niedrig'))
  }
  for (const n of [0,14,14.9]) assert.equal(warned(n),true)
  for (const n of [15,16,29,30,'','  ','unknown','unavailable']) assert.equal(warned(n),false)
  assert.equal(warned(14,19),false)
  assert.equal(warned(14,20,'on'),false)
  e[ids.online].state = 'off'
  for (const n of [14,15,29]) assert.equal(warned(n),false)
})
