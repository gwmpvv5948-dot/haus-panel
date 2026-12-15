import test from 'node:test'
import assert from 'node:assert/strict'
import { configure } from '../src/discovery.js'
import { model } from '../src/model.js'
import { sources, reading } from '../src/power.js'
test('uses selected relays and contacts, resolves shared thermostat only once', () => {
  const areas = ['Arbeitszimmer', 'Anbau'].map((name) => ({ name, area_id: name.toLowerCase() }))
  const registry = [
    'switch.lamp',
    'switch.timer',
    'lock.vehicle',
    'climate.az_vtherm',
    'climate.an_vtherm',
  ].map((entity_id) => ({ entity_id, area_id: 'arbeitszimmer' }))
  const profile = {
    lights: ['switch.lamp'],
    access: [{ name: 'Tür', entity: 'binary_sensor.door' }],
    thermostats: areas.map((a) => ({ name: a.name, entity: 'climate.az_vtherm' })),
  }
  const states = Object.fromEntries(registry.map((x) => [x.entity_id, { attributes: {} }]))
  const m = model(configure({ states }, {}, areas, [], registry, {}, { profile }))
  assert.deepEqual(m.lights, ['switch.lamp'])
  assert.deepEqual(m.contacts, ['binary_sensor.door'])
  assert.deepEqual(m.C.locks, [])
  assert(!m.all.includes('switch.timer'))
  assert.deepEqual(
    m.C.rooms.map((r) => r.climate),
    ['climate.az_vtherm', 'climate.an_vtherm'],
  )
})
test('PV, AC balance excluding EV, signed grid, stale and incomplete readings', () => {
  const status = {
    entry_id: 'x',
    entities: {
      pv_power: 'sensor.pv',
      grid_power: 'sensor.grid',
      wallbox_power: 'sensor.ev',
      battery_power: 'sensor.bat',
    },
    source_entities: {
      learning: { inverter: 'sensor.ac', shed: 'sensor.shed', garage: 'sensor.garage' },
    },
  }
  const { live } = sources({}, null, {}, status)
  const data = { pv: 4000, ac: 3, garage: 400, shed: 100, grid: 500, ev: 1000, bat: 1000 }
  const read = (k) =>
    reading(
      live,
      (id) => ({
        state: String(data[id?.split('.')[1]]),
        last_updated: new Date().toISOString(),
        attributes: { unit_of_measurement: id === 'sensor.ac' ? 'kW' : 'W' },
      }),
      k,
    )
  assert.equal(read('solar'), 4500)
  assert.equal(read('grid'), -500)
  assert.equal(read('house'), 2000)
  live.grid = 1
  assert.equal(read('house'), 3000)
  assert(
    Number.isNaN(
      reading(live, () => ({ state: '2', attributes: { unit_of_measurement: 'W' } }), 'grid'),
    ),
  )
  data.garage = 'unavailable'
  assert(Number.isNaN(read('solar')))
  assert(Number.isNaN(read('house')))
})
test('uses ops meters without admin API', () => {
  const c = sources({}, { energy: { house_power: 'sensor.total', grid_power: 'sensor.grid' } }, {})
  const e = () => ({ state: '0.45', attributes: { unit_of_measurement: 'kW' } })
  assert.equal(reading(c.live, e, 'house'), 450)
  assert.equal(reading(c.live, e, 'grid'), -450)
})
