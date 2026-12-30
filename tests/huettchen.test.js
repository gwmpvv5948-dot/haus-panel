import test from 'node:test'
import assert from 'node:assert/strict'
import { initHut, hutState, hutCore } from '../src/huettchen.js'
const water = 'binary_sensor.water',
  panel = 'alarm_control_panel.home'
function fixture(options) {
  const entities = {
    [water]: {
      state: 'off',
      attributes: { device_class: 'moisture', friendly_name: 'Wasser Keller' },
    },
    [panel]: { state: 'disarmed', attributes: { friendly_name: 'Haus' } },
  }
  const m = {
    monitored: new Set(),
    C: {},
    S: { entities, online: true },
    state: (id) => entities[id]?.state,
    attr: (id) => entities[id]?.attributes,
    esc: String,
  }
  initHut(m, entities, options)
  return m
}
const at = (h, min = 0) => new Date(2026, 11, 18, h, min)
test('Hüttchen: alarm outranks notices and night, with accessible sensor name', () => {
  const m = fixture()
  assert.equal(hutState(m, 0, at(22, 29)).mood, 'fein')
  for (const time of [at(22, 30), at(23, 15), at(5, 59)])
    assert.equal(hutState(m, 0, time).mood, 'nacht')
  assert.equal(hutState(m, 0, at(6)).mood, 'fein')
  assert.equal(hutState(m, 1, at(23)).text, '1 Hinweis')
  assert.equal(hutState(m, 2, at(23)).text, '2 Hinweise')
  m.S.entities[water].state = 'on'
  assert.equal(hutState(m, 2, at(23)).alarm, water)
  assert.match(hutCore(m, 2, ''), /Alarm: Wasser Keller/)
  m.S.entities[panel].state = 'triggered'
  m.S.entities[water].state = 'off'
  assert.equal(hutState(m, 2, at(23)).alarm, panel)
})
test('Hüttchen: class opt-out, scene expiry, boolean, legacy display', () => {
  const m = fixture({ classes: [], mode: 'scene.nacht', enabled: false })
  m.S.entities[water].state = 'on'
  m.S.entities['scene.nacht'] = { state: at(2).toISOString() }
  assert.equal(hutState(m, 0, at(6)).mood, 'fein')
  m.S.entities['scene.nacht'].state = at(10).toISOString()
  assert.equal(hutState(m, 0, at(12)).mood, 'nacht')
  m.hut.mode = 'input_boolean.night'
  m.S.entities[m.hut.mode] = { state: 'on' }
  assert.equal(hutState(m, 0, at(12)).mood, 'nacht')
  assert.equal(hutCore(m, 2, 'legacy'), 'legacy')
})

test('Hüttchen: selected players, alarm panel and first five night minutes', () => {
  const m = fixture()
  const speaker = 'media_player.kueche'
  m.S.entities[speaker] = { state: 'playing', attributes:{media_content_type:'music',media_title:'Lied'} }
  initHut(m, m.S.entities)
  const scene = (time = at(12)) => hutCore(m, 0, '', time).match(/scene="([^"]*)"/)[1]
  assert.ok(m.monitored.has(speaker))
  assert.equal(scene(), 'tanzen')
  m.hut.players = []
  assert.equal(scene(), '')
  m.hut.players = [speaker]
  m.S.entities[speaker].state = 'paused'
  assert.equal(scene(), '')
  assert.match(hutCore(m,0,'',at(22,30)),/seite/)
  assert.equal(scene(at(22, 30)), '')
  assert.equal(scene(at(22, 34)), '')
  assert.equal(scene(at(22, 35)), '')
  m.S.entities[water].state = 'on'
  assert.equal(scene(), '')
  m.S.entities[panel].state = 'triggered'
  assert.equal(scene(), 'sirene')
})

test('Home sleep lasts past the schedule, with alerts and morning routine',()=>{
  const m=fixture()
  const id=m.C.homeStatus='input_select.home_status'
  const mode=m.S.entities[id]={state:'Schlafen'}
  m.life={activity:'tanzen'}
  m.hut.life=true
  assert.equal(hutState(m,0,at(9)).mood,'nacht')
  assert.equal(hutState(m,1,at(9)).mood,'hinweis')
  assert.match(hutCore(m,1,'',at(9)),/data-night-notice/)
  m.ambience={critical:true}
  assert.equal(hutState(m,1,at(9)).mood,'hinweis')
  m.S.entities[water].state='on'
  assert.equal(hutState(m,1,at(9)).mood,'alarm')
  m.S.entities[water].state='off'
  m.ambience.critical=false
  assert.equal(hutState(m,0,at(10)).mood,'nacht')
  mode.state='Zuhause'
  assert.equal(hutState(m,0,at(10)).mood,'fein')
  m.life.activity='traeumen'
  mode.last_changed=at(5,15).toISOString()
  assert.equal(hutState(m,0,at(5,16)).mood,'fein')
  assert.equal(hutState(m,0,at(23)).mood,'nacht')
  mode.state='unavailable'
  assert.equal(hutState(m,0,at(5,16)).mood,'nacht')
})

test('Schlafen warnt unabhängig von der Uhrzeit bis beide Türen verriegelt sind', () => {
  const m = fixture({})
  const front = 'binary_sensor.haustuer_riegelkontakt'
  const garage = 'binary_sensor.esphome_web_f15708_garagen_tuerschloss'
  const status = m.C.homeStatus = 'input_select.home_status'
  const e = m.S.entities
  for (const id of [front, garage]) {
    assert.ok(m.monitored.has(id))
    e[id] = {state:'on', attributes:{}}
  }
  const read = () => hutState(m, 1, at(12))
  e[status] = {state:'Zuhause'}
  assert.notEqual(read().mood, 'alarm')
  e[status].state = 'Schlafen'
  assert.match(read().text, /Haustür und Garagentür nicht abgeschlossen/)
  e[front].state = 'off'
  assert.equal(read().alarm, garage)
  e[garage].state = 'off'
  assert.notEqual(read().mood, 'alarm')
  e[front].state = 'on'
  assert.equal(read().alarm, front)
  assert.match(hutCore(m, 1, '', at(12)), /Alarm: Haustür nicht abgeschlossen/)
})
