import test from 'node:test'
import assert from 'node:assert/strict'
import { model } from '../src/model.js'
import { configure, energyConfig } from '../src/discovery.js'
import { actions } from '../src/actions.js'
import { demo } from '../src/demo.js'
import { pulseView } from '../src/screens/puls.js'
import { aggregate } from '../src/screens/energie.js'
import C from '../src/config.js'

test('resolves area overrides, hidden devices, sensors and the signed-in person', () => {
  const states = {
    'sensor.t': { attributes: { device_class: 'temperature' } },
    'person.a': { attributes: { user_id: '42' } },
  }
  const conf = configure(
    { user: { id: '42' }, states },
    { areas: ['b', 'a'] },
    [{ area_id: 'a' }, { area_id: 'b' }],
    [{ id: 'dev', area_id: 'a' }],
    [
      { entity_id: 'light.a', device_id: 'dev' },
      { entity_id: 'light.b', area_id: 'b', device_id: 'dev' },
      { entity_id: 'light.h', hidden_by: 'user', area_id: 'b' },
      { entity_id: 'sensor.t', area_id: 'a' },
    ],
    {},
  )
  assert.deepEqual(
    conf.rooms.map((r) => r.lights),
    [['light.b'], ['light.a']],
  )
  assert.equal(conf.rooms[1].temp, 'sensor.t')
  assert.equal(conf.person, 'person.a')
  assert.equal(conf.locks.length, 0)
})
test('energy sources and cumulative monthly changes', () => {
  const { meterGroups, rates } = energyConfig({
    energy_sources: [
      {
        type: 'grid',
        flow_from: [{ stat_energy_from: 'net' }],
        flow_to: [{ stat_energy_to: 'out' }],
        power: [{ stat_rate: 'power' }],
      },
      { type: 'solar', stat_energy_from: 'pv' },
    ],
  })
  assert.deepEqual(rates.grid, [['power', 1]])
  const row = (change) => ({ change, start: new Date(2026, 1, 1).getTime() })
  const { data } = aggregate(
    { pv: [row(4), row(6)], net: [row(2)], out: [row(4)] },
    meterGroups,
    true,
    model(C).totals,
  )
  assert.deepEqual(data[2026].values, [10, 8, 4, 2])
  assert.equal(data[2026].autark, 75)
  assert.equal(data[2026].own, 60)
})
test('demo actions are local and clear the lock alert', () => {
  const m = model(C)
  demo(m)
  const { risks } = pulseView(m)
  const ops = actions(m, { haptic() {}, queue() {}, toast() {} })
  assert.equal(risks()[0].slider, C.locks[0])
  ops.secure(C.locks[0])
  assert.deepEqual(risks(), [])
  ops.setLevel(C.rooms[0].lights[0], 60)
  assert.equal(m.level(C.rooms[0].lights[0]), 60)
})
test('waits for a matching lock update and rolls back rejected service calls', async () => {
  const m = model(C)
  demo(m)
  m.S.demo = false
  const calls = []
  const host = {
    hass: {
      async callService(...args) {
        calls.push(args)
        if (args[0] === 'light') throw Error()
      },
    },
    queue() {},
    haptic() {},
    toast() {},
    shake() {},
  }
  const ops = actions(m, host),
    id = C.locks[0]
  ops.secure(id)
  await Promise.resolve()
  assert.equal(pulseView(m).risks().length, 1)
  assert.deepEqual(calls[0], ['lock', 'lock', { entity_id: id }])
  m.S.entities[id] = { state: 'locked', attributes: {} }
  ops.ack(id, m.S.entities[id])
  assert.equal(pulseView(m).risks().length, 0)
  const light = C.rooms[0].lights[0]
  ops.toggle(light)
  assert.equal(m.state(light), 'off')
  await Promise.resolve()
  assert.equal(m.state(light), 'on')
  ops.dispose()
})

test('blind endpoints and intermediate positions share one label formatter', () => {
  const { formatLevel } = model(C)
  assert.deepEqual(
    [0, 1, 50, 99, 100].map((n) => formatLevel('cover.demo', n)),
    ['Geschlossen', '1 % offen', '50 % offen', '99 % offen', 'Offen'],
  )
  assert.equal(formatLevel('light.demo', 100), '100 %')
})

test('room order starts in the living room and keeps hidden bathroom devices monitored', () => {
  const names = ['Garten', 'Küche', 'Bad', 'Esszimmer', 'Wohnzimmer', 'Flur']
  const rooms = names.map((name, i) => ({
    ...C.rooms[0], name, id: String(i), lights: ['light.test_' + i],
  }))
  const m = model({ ...C, rooms })
  assert.equal(m.S.room.name, 'Wohnzimmer')
  assert.deepEqual(m.roomOrder.map(r => r.name), ['Wohnzimmer', 'Esszimmer', 'Küche', 'Garten', 'Flur'])
  assert.ok(m.monitored.has('light.test_2'))
  assert.deepEqual(rooms.map(r => r.name), names)
})
