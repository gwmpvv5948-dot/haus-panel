import { initHut, hutState, hutTrigger } from '../src/huettchen.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { alarmConfig, alarmMonitor, yellowAirWarning, readOps, airBindings } from '../src/alarms.js'
import { model } from '../src/model.js'
import { actions } from '../src/actions.js'
import { pulseView } from '../src/screens/puls.js'
import C from '../src/config.js'

const {
  level,
  helper,
  yellow: [alert],
} = C.ops
function fixture() {
  const m = model(C),
    calls = [],
    signals = []
  const host = {
    toast() {},
    queue() {},
    shake() {},
    haptic() {},
    beep(red) {
      signals.push(red)
    },
    hass: {
      async callService(...args) {
        calls.push(args)
      },
    },
  }
  m.S.online = true
  m.S.lang = 'de'
  const live = m.S.entities
  live[level] = { state: 'rot', attributes: { ursachen: ['<test>'] } }
  live[helper] = { state: 'off' }
  live[alert] = { state: 'on', attributes: { friendly_name: 'Test' }, last_changed: 'a' }
  host.ops = actions(m, host)
  const monitor = (m.alarms = alarmMonitor(m, host))
  const send = (id, state) => {
    live[id] = { state }
    host.ops.ack(id, live[id])
  }
  return { m, live, monitor, calls, signals, send, host }
}
test('uses saved HAUS-OPS entity names and explicit selections, filters non-alerts', async () => {
  const saved = {
    overview: { alarm: 'sensor.haus', acknowledged: 'input_boolean.ack' },
    yellow_alerts: ['alert.a', 'alert.a', 'light.bad'],
  }
  const mappings = await readOps({
    callWS: async (req) => {
      assert.equal(req.key, 'haus_ops.entities')
      return { value: saved }
    },
  })
  const auto = alarmConfig({}, {}, mappings)
  assert.equal(auto.level, 'sensor.haus')
  assert.equal(auto.helper, 'input_boolean.ack')
  assert.deepEqual(auto.yellow, ['alert.a'])
  assert.deepEqual(alarmConfig({}, { ops_yellow: ['alert.b'] }, mappings).yellow, ['alert.b'])
  assert.deepEqual(alarmConfig({ 'alert.c_gelb': {} }, {}, {}).yellow, ['alert.c_gelb'])
})
test('auto discovery includes new yellow alerts beyond the imported list exactly once', () => {
  const states = {
    'alert.washer_gelb': { state: 'on' },
    'sensor.other_gelb': {},
    'alert.door_gelb': {},
  }
  const ops = { yellow: ['alert.door_gelb'] }
  const { m, live, host } = fixture()
  live[level] = { state: 'gelb' }
  live['alert.washer_gelb'] = { state: 'on', attributes: { friendly_name: 'Waschmaschine fertig' } }
  const view = { ...m, C: { ...m.C, ops: alarmConfig(live, {}, ops) } }
  view.alarms = alarmMonitor(view, host)
  const html = pulseView(view).puls()
  assert.match(html, /Waschmaschine fertig/)
  assert.match(html, /tint yellow/)
  assert.deepEqual(alarmConfig(states, {}, ops).yellow, ['alert.door_gelb', 'alert.washer_gelb'])
  assert.deepEqual(alarmConfig(states, { ops_yellow: ['alert.door_gelb'] }, ops).yellow, [
    'alert.door_gelb',
  ])
})
test('red takes priority, escapes causes, acknowledges helper, clears only with level', async () => {
  const { monitor, m, calls, send, signals } = fixture()
  const { puls } = pulseView(m)
  assert.match(puls(), /tint alarm/)
  assert.match(puls(), /&#60;test&#62;/)
  monitor.remind(monitor.list())
  monitor.dispose()
  assert.deepEqual(signals, [true])
  monitor.command(monitor.list()[0].record.token, true)
  assert.equal(monitor.list()[0].pending, true)
  await Promise.resolve()
  send(helper, 'on')
  assert.deepEqual(calls, [['input_boolean', 'turn_on', { entity_id: helper }]])
  assert.equal(monitor.list()[0].acknowledged, true)
  assert.match(puls(), /tint alarm quiet/)
  send(level, 'normal')
  assert.match(puls(), /tint yellow/)
})
test('mute expires and does not apply to a new episode; yellow off stays until idle', async () => {
  const { monitor, calls, send, live } = fixture()
  send(level, 'normal')
  const key = monitor.list()[0].record.token
  monitor.command(key, false)
  assert.equal(monitor.list()[0].muted, true)
  assert.equal(monitor.list(Date.now() + 1800001)[0].muted, false)
  live[alert].last_changed = 'b'
  assert.equal(monitor.list()[0].muted, false)
  monitor.command(key, true)
  assert.equal(calls.length, 0)
  monitor.command(monitor.list()[0].record.token, true)
  await Promise.resolve()
  send(alert, 'off')
  assert.deepEqual(calls, [['alert', 'turn_off', { entity_id: alert }]])
  assert.equal(monitor.list()[0].acknowledged, true)
  send(alert, 'idle')
  assert.deepEqual(monitor.list(), [])
})
test('without helper acknowledgement is local and reset on a new red alarm', () => {
  const { monitor, live, send, calls } = fixture()
  delete live[helper]
  monitor.command(monitor.list()[0].record.token, true)
  assert.equal(monitor.list()[0].acknowledged, true)
  send(level, 'normal')
  monitor.list()
  send(level, 'rot')
  assert.equal(monitor.list()[0].acknowledged, false)
  assert.equal(calls.length, 0)
})
test('critical indoor warning follows HAUS-OPS reference room threshold', () => {
  const air = airBindings(
    {
      thresholds: { co2: [0, 500, 700, 1000, 3000, 5000] },
      rooms: [{ name: 'Office', co2: 'sensor.test' }],
      referenceRoom: 'Office',
    },
    {},
    [],
    new Map(),
    [],
  )
  const m = model({ ...C, ops: { ...C.ops, air } })
  const monitor = alarmMonitor(m, {})
  m.S.entities['sensor.test'] = { state: '2999' }
  assert.equal(monitor.list().length, 0)
  m.S.entities['sensor.test'].state = '3000'
  const minute = 60000
  assert.deepEqual(monitor.list(0), [])
  assert.deepEqual(monitor.list(29 * minute), [])
  m.S.entities['sensor.test'].state = '2999'
  assert.deepEqual(monitor.list(30 * minute), [])
  m.S.entities['sensor.test'].state = '3001'
  assert.deepEqual(monitor.list(31 * minute), [])
  m.S.entities['sensor.test'].state = '3000'
  assert.deepEqual(monitor.list(61 * minute - 1), [])
  assert.equal(monitor.list(61 * minute)[0].id, 'air')
  m.S.entities['sensor.test'].state = '1499'
  assert.deepEqual(monitor.list(61 * minute + 1), [])
})

test('yellow acknowledgement follows HA across clients, mute stays local, next episode is fresh', async () => {
  const a = fixture(), b = fixture()
  for (const client of [a, b]) client.send(level, 'normal')
  const token = a.monitor.list()[0].record.token
  a.monitor.command(token, false)
  assert.equal(b.monitor.list()[0].fresh, true)
  a.monitor.command(token, true)
  await Promise.resolve()
  assert.deepEqual(a.calls, [['alert', 'turn_off', { entity_id: alert }]])
  assert.equal(b.monitor.list()[0].acknowledged, false)
  for (const client of [a, b]) {
    client.send(alert, 'off')
    assert.equal(client.monitor.list()[0].acknowledged, true)
    assert.equal(client.monitor.list()[0].fresh, false)
    client.send(alert, 'idle')
    assert.equal(client.monitor.list().length, 0)
    client.send(alert, 'on')
    assert.equal(client.monitor.list()[0].fresh, true)
  }
  assert.deepEqual(b.calls, [])
})

test('central air alert replaces the local warning and uses the HA acknowledgement', () => {
  const id = 'alert.haus_ops_luftqualitaet_gelb'
  const ops = { yellow: [id], air: [{ sensors: ['sensor.air'], limit: 1500, max: 2500 }] }
  const m = model({ ...C, ops })
  m.S.online = true
  m.S.entities['sensor.air'] = { state: '2000' }
  m.S.entities[id] = { state: 'on', attributes: { friendly_name: 'Kritische Luftqualität' } }
  const calls = []
  const monitor = alarmMonitor(m, { ops: { act: (...args) => calls.push(args) } })
  const rows = monitor.list()
  assert.equal(rows.length, 1)
  assert.equal(rows[0].local, false)
  assert.ok(rows.some(yellowAirWarning))
  monitor.command(rows[0].record.token, true)
  assert.deepEqual(calls, [[id, 'turn_off', {}, 'off']])
  m.S.entities[id].state = 'off'
  assert.match(monitor.card(monitor.list()[0]), /Überall quittiert/)
  assert.ok(monitor.list().some(yellowAirWarning))
  m.S.entities[id].state = 'idle'
  assert.equal(monitor.list().length, 0)
  m.S.entities[id].state = 'unavailable'
  assert.deepEqual(monitor.list(0), [])
  assert.equal(monitor.list(1799999).some(yellowAirWarning),false)
  assert.equal(monitor.list(1800000)[0].id, 'air')
  assert.ok(monitor.list(1800000).some(yellowAirWarning))
})

test('HAUS-OPS red drives the hut siren until cleared, independently of acknowledgement', () => {
  const { m, live, send } = fixture()
  initHut(m, live)
  const { puls } = pulseView(m)
  const night = new Date(2026, 11, 18, 23)
  for (const ack of ['off', 'on']) {
    send(helper, ack)
    assert.equal(hutState(m, 2, night).alarm, level)
    assert.match(puls(), /mood="alarm" scene="sirene"/)
    assert.ok(puls().includes(`data-source="${level}" aria-label="Alarm: HAUS-OPS"`))
  }
  send(level, 'gelb')
  assert.equal(hutState(m, 1, night).mood, 'hinweis')
  send(level, 'grün')
  assert.equal(hutState(m, 0, night).mood, 'nacht')
  send(level, 'ROT')
  assert.equal(hutTrigger(m, 'alarm', night), 'sirene')
})

test('yellow window alerts retain the normal figure and mark the ring, even after acknowledgement', () => {
  const { m, live, send } = fixture()
  const windows = ['alert.fenster1_test_gelb', 'alert.fenster2_test_gelb']
  m.C = { ...m.C, ops: { ...m.C.ops, yellow: [...windows, 'alert.temperatur_gelb'] } }
  m.alarms = alarmMonitor(m, {})
  send(level, 'gelb')
  send('alert.temperatur_gelb', 'on')
  initHut(m, live)
  const { puls } = pulseView(m)
  puls()
  assert.deepEqual(m.hutWindows, [])
  for (const id of windows) {
    send(id, 'on')
    const view=puls()
    assert.ok(view.includes(m.esc('"notice":true')))
    assert.match(view,/data-mood="hinweis"/)
    assert.match(view,/<haus-huettchen [^>]* mood="fein"/)
    assert.ok(!view.includes(m.esc('"base":"fenster"')))
    assert.ok(m.hutWindows.includes(id))
    send(id, 'off')
  }
  puls()
  assert.deepEqual(m.hutWindows, windows)
  send(windows[0], 'idle')
  puls()
  assert.deepEqual(m.hutWindows, windows.slice(1))
  send(level, 'rot')
  send('sun.sun', 'below_horizon')
  assert.match(puls(), /mood="alarm" scene="lampe"/)
  send('sun.sun', 'above_horizon')
  assert.match(puls(), /mood="alarm" scene="sirene"/)
})

test('Party pauses both alarm colours and sounds without acknowledgement', () => {
  const {m,live,monitor,calls,signals} = fixture()
  const original = m.C.homeStatus
  try {
    m.C.homeStatus = 'input_select.example'
    live[m.C.homeStatus] = {state:'Party'}
    initHut(m, live)
    assert.notEqual(hutState(m, 0).mood, 'alarm')
    assert.deepEqual(monitor.list(),[])
    monitor.remind(monitor.list())
    assert.deepEqual(signals,[])
    assert.deepEqual(calls,[])
    live[m.C.homeStatus].state = 'Zuhause'
    assert.deepEqual(new Set(monitor.list().map(row=>row.severity)),new Set(['red','yellow']))
  } finally {
    m.C.homeStatus = original
    monitor.dispose()
  }
})

test('only yellow air alerts qualify for the green face',()=>{
  assert.equal(yellowAirWarning({id:'air',severity:'red'}),false)
  assert.equal(yellowAirWarning({id:'air',severity:'yellow',disabled:true}),false)
  assert.equal(yellowAirWarning({id:'alert.haus_ops_fenster_gelb',severity:'yellow'}),false)
  assert.equal(yellowAirWarning({action:'luft',title:'Luft verbraucht'}),false)
})

test('Puls shows green only during the yellow air episode and yields to red',()=>{
  const {m,live,send}=fixture()
  const air='alert.haus_ops_luftqualitaet_gelb'
  m.C={...m.C,ops:{...m.C.ops,yellow:[alert,air]}}
  m.alarms=alarmMonitor(m,{})
  send(level,'gelb')
  initHut(m,live,{start:'00:00',end:'00:00',life:false})
  const {puls}=pulseView(m)
  const green=()=>puls().includes(m.esc('"green":true'))
  for(const [state,expected] of [['idle',false],['on',true],['off',true],['idle',false]]){
    send(air,state)
    assert.equal(green(),expected,state)
  }
  send(air,'on')
  send(level,'rot')
  assert.equal(green(),false)
})
