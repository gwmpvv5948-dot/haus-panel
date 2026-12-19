import test from 'node:test'
import assert from 'node:assert/strict'
import { gateView, gateDirect } from '../src/garage.js'
import { loadGateHistory } from '../src/gate-history.js'

const now = Date.now()
const gate = { contact: 'binary_sensor.primary', relay: 'switch.gate', zone: 'Europe/Berlin' }
const contact = 'binary_sensor.mqtt', uptime = 'sensor.uptime'
function setup() {
  const entities = {
    [gateDirect]: { state: gate.contact, attributes: { mqtt_contact: contact, mqtt_uptime: uptime } },
    [gate.relay]: { state: 'off' },
    [gate.contact]: { state: 'unavailable' },
    [contact]: { state: 'off', last_changed: new Date(now - 86400000).toISOString(),
      attributes: { device_class: 'garage_door' } },
    [uptime]: { state: '420', last_updated: new Date(now - 30000).toISOString() },
  }
  return { C: { gate }, S: { entities, online: true } }
}

test('HA-only MQTT display follows fresh heartbeat, expires, and yields to primary', () => {
  const m = setup()
  assert.match(gateView(m, now).info, /MQTT/)
  assert.equal(gateView(m, now).checkExpires, now + 35000)
  assert.equal(gateView(m, now + 35000).state, 'unavailable')
  m.S.entities[gate.contact].state = 'on'
  assert.equal(gateView(m, now).state, 'open')
})

test('no fallback for stale, restored, blocked, disconnected or invalid states', () => {
  for (const change of [
    s => s.online = false,
    s => s.entities[uptime].state = 'unavailable',
    s => s.entities[contact].attributes.restored = true,
    s => s.entities[contact].state = 'unknown',
    s => s.entities[gateDirect].state = 'binary_sensor.other',
    s => s.entities[gate.relay].state = 'unavailable',
  ]) {
    const m = setup()
    change(m.S)
    assert.equal(gateView(m, now).state, 'unavailable')
  }
})

test('HA history bridges API gaps, preserves joint outages and real MQTT transitions', async () => {
  const m = setup()
  const rows = (...values) => values.map(([lc, s]) => ({ lc, s }))
  await loadGateHistory({ m, queue() {}, hass: { callWS: async q => {
    assert.deepEqual(q.entity_ids, [gate.contact, contact])
    assert.equal(q.include_start_time_state, true)
    return {
      [gate.contact]: rows([1,'off'],[2,'unavailable'],[3,'off'],[4,'unavailable'],[8,'on']),
      [contact]: rows([1,'off'],[5,'unavailable'],[6,'off'],[7,'on']),
    }
  } } })
  assert.deepEqual(m.S.gateEvents.map(e => e.state), ['closed','unavailable','closed','open'])
  assert.equal(m.S.gateEvents.at(-1).mqtt, true)
})

test('configured opening time overrides learned time only for opening', () => {
  const m=setup()
  m.C.gate={...gate,openSeconds:18,learn:true}
  m.S.gateStats={seconds:8}
  m.S.entities[gate.contact].state='on'
  m.S.travel={command:'open',start:now,direct:true}
  assert.equal(gateView(m,now+9000).remaining,9)
  assert.equal(gateView(m,now+18000).state,'open')
  m.S.travel={command:'close',start:now,direct:true}
  assert.equal(gateView(m,now+2000).remaining,6)
})
