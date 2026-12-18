import test from 'node:test'
import assert from 'node:assert/strict'
import { attentionConfig, recordWater, waterReading, resolveNotice } from '../src/attention.js'
import { model } from '../src/model.js'
import base from '../src/config.js'
import { pulseView } from '../src/screens/puls.js'

function setup(mode) {
  const rooms = ['inside', 'garten', 'upstairs'].map((id) => ({
    id,
    name: id,
    lights: ['light.' + id, 'switch.' + id],
    extras: [],
    contacts: [],
  }))
  const areas = rooms.map((r) => ({ area_id: r.id, floor_id: r.id === 'upstairs' ? 'og' : 'eg' }))
  const C = {
    ...base,
    rooms,
    homeStatus: 'input_select.mode',
    locks: [],
    watched: ['binary_sensor.door', 'binary_sensor.bolt'],
    windows: ['binary_sensor.window'],
    names: { 'binary_sensor.bolt': 'Türschloss' },
    routine: { voltage: 'number.volts', lowButton: 'input_button.low', timer: 'timer.air' },
  }
  const registry = [
    'binary_sensor.motion',
    'binary_sensor.garden',
    'media_player.sound',
    'media_player.tv',
  ].map((entity_id) => ({ entity_id, area_id: 'inside' }))
  const entities = Object.fromEntries(
    registry.map(({ entity_id: id }) => [
      id,
      {
        state: id.endsWith('sound') ? 'playing' : 'on',
        attributes: {
          device_class: id.endsWith('sound') ? 'speaker' : id.endsWith('tv') ? 'tv' : 'motion',
          supported_features: 4224,
        },
      },
    ]),
  )
  C.attention = attentionConfig(
    C,
    { water: { meter: 'sensor.meter' } },
    areas,
    registry,
    (x) => x.area_id,
    entities,
  )
  const m = model(C)
  m.S.entities = entities
  m.S.online = true
  const set = (id, state) => (entities[id] = { state, attributes: {} })
  for (const id of [...m.contacts, ...m.lights]) set(id, 'on')
  set(C.homeStatus, mode)
  set(C.routine.voltage, '150')
  set(C.routine.lowButton, 'unknown')
  set(C.water, '1')
  set(C.weather, 'sunny')
  return { ...m, ...pulseView(m), set }
}
for (const [mode, keys, door, win, water] of [
  ['Zuhause', [], 'yellow', null, null],
  ['Schlafen', ['eg', 'garden', 'music', 'tv', 'low'], 'red', 'yellow', 'yellow'],
  ['Unterwegs', ['eg', 'music', 'tv', 'low', 'motion'], 'red', 'red', 'red'],
  ['Urlaub', ['eg', 'garden', 'music', 'tv', 'low', 'motion'], 'red', 'red', 'red'],
]) {
  test('matrix ' + mode, () => {
    const m = setup(mode),
      rows = m.risks(new Date(2026, 11, 17, 12).getTime())
    assert.deepEqual(
      rows.filter((x) => x.key).map((x) => x.key),
      keys,
    )
    const severity = (str) => rows.find((x) => x.title.includes(str))?.severity ?? null
    assert.equal(severity('door'), door)
    assert.equal(severity('Türschloss'), mode === 'Zuhause' ? null : 'red')
    assert.equal(severity('window'), win)
    assert.equal(severity('Wasser'), water)
    assert.deepEqual(m.C.attention.motion, ['binary_sensor.motion'])
    assert(m.monitored.has('binary_sensor.motion'))
    if (mode === 'Zuhause') {
      m.set(m.C.weather, 'rainy')
      assert(m.risks().some((x) => x.title.includes('window') && x.severity === 'yellow'))
    }
  })
}
test('actions only affect currently indicated group, never toggle or turn on', async () => {
  const m = setup('Unterwegs'),
    calls = []
  const host = {
    m,
    queue() {},
    toast() {},
    hass: {
      async callService(...args) {
        calls.push(args)
      },
    },
  }
  m.set('light.inside', 'off')
  m.set(m.C.routine.timer, 'active')
  for (const k of ['eg', 'garden', 'music', 'tv', 'low', 'motion']) await resolveNotice(host, k)
  assert.deepEqual(
    calls.map(([d, s, a]) => [d, s, a.entity_id]),
    [
      ['switch', 'turn_off', 'switch.inside'],
      ['media_player', 'media_stop', 'media_player.sound'],
      ['media_player', 'turn_off', 'media_player.tv'],
      ['timer', 'cancel', 'timer.air'],
      ['input_button', 'press', 'input_button.low'],
    ],
  )
  m.set(m.C.homeStatus, 'Zuhause')
  await resolveNotice(host, 'eg')
  assert.equal(calls.length, 5)
})
test('real water meter in cubic metres, resets, expiry and home limit', () => {
  const m = setup('Urlaub'),
    now = Date.now()
  m.set(m.C.water, 'unavailable')
  m.set('sensor.meter', '100')
  const add = (min, v) =>
    recordWater(m, { last_changed: new Date(now - min * 60000).toISOString(), state: String(v) })
  add(4, 100)
  add(3, 0)
  assert.equal(waterReading(m, now).active, false)
  add(1, 0.002)
  assert.equal(waterReading(m, now).active, true)
  assert.equal(waterReading(m, now + 360000).active, false)
  m.set(m.C.homeStatus, 'Zuhause')
  assert.equal(waterReading(m, now).active, false)
  add(0, 0.35)
  assert.equal(waterReading(m, now).active, true)
})
test('red notices precede yellow and no separate alarm is emitted', () => {
  const m = setup('Urlaub')
  m.set('media_player.sound', 'off')
  const html = m.puls()
  assert.match(html, /Achtung/)
  assert(html.indexOf('Bewegung im Haus') < html.indexOf('Lichter im EG'))
  assert.match(html, /resolve:eg/)
})
