import {initHut, hutCore} from '../src/huettchen.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { findHomeStatus, modes, chooseMode } from '../src/home-status.js'
import { pulseView } from '../src/screens/puls.js'
import { model } from '../src/model.js'
import base from '../src/config.js'
import { steps } from '../src/routines.js'
const helper = 'input_select.example',
  bolt = 'binary_sensor.bolt',
  door = 'binary_sensor.door'
function setup() {
  const states = {
    [helper]: { state: 'Zuhause', attributes: { friendly_name: 'Home-Status', options: modes } },
    [bolt]: { state: 'on' },
    [door]: { state: 'on' },
  }
  const m = model({
    ...base,
    homeStatus: findHomeStatus(states),
    watched: [bolt, door],
    windows: [],
    locks: [],
    rooms: [],
    hall: null,
    names: { [bolt]: 'Türschloss', [door]: 'Haustür' },
  })
  Object.assign(m.S, { entities: states, online: true })
  return m
}
test('only the bolt notice is quiet at home, safety count stays truthful', () => {
  const m = setup()
  assert(m.monitored.has(helper))
  const view = pulseView(m)
  assert.deepEqual(
    view.risks(new Date(2026,11,17,21,59).getTime()).map((x) => x.title),
    ['Haustür offen'],
  )
  assert.equal(view.risks(new Date(2026,11,17,22).getTime())[0].severity,'red')
  assert.match(view.puls(), /Sicherheit · 0\/2/)
  for (const mode of [...modes.slice(1).filter(mode => mode !== 'Party'), 'unknown', 'unavailable']) {
    m.S.entities[helper].state = mode
    assert.deepEqual(
      view.risks().map((x) => x.title),
      ['Türschloss offen', 'Haustür offen'],
    )
  }
})
test('manual selection waits for HA state and never switches devices', async () => {
  const m = setup(),
    calls = []
  const host = { m, hass: { callService: (...a) => calls.push(a) }, close() {}, queue() {} }
  await chooseMode(host, 'Urlaub')
  assert.deepEqual(calls, [['input_select', 'select_option', { entity_id: helper, option: 'Urlaub' }]])
  assert.equal(m.state(helper), 'Zuhause')
})
test('only confirmed routines include the requested home mode', () => {
  const m = setup()
  m.C.routine = { covers: [], lights: [], morning: [] }
  for (const [mode, option] of [
    ['night', 'Schlafen'],
    ['morning', 'Zuhause'],
  ]) {
    const cmd = steps(m, mode).find((x) => x.id === helper)
    assert.equal(cmd.service, 'select_option')
    assert.equal(cmd.data.option, option)
  }
})

test('Party pauses coloured notices and routines without changing contact states', () => {
  const m = setup()
  const view = pulseView(m)
  m.S.entities[helper].state = 'Party'
  assert(!view.risks().some(row => ['yellow','red'].includes(row.severity)))
  assert.doesNotMatch(view.puls(), /data-action="routine-/)
  assert.equal(m.S.entities[door].state, 'on')
  m.S.entities[helper].state = 'Zuhause'
  assert(view.risks().some(row => row.title === 'Haustür offen'))
})

test('Puls returns to sleep when both party triggers are off',()=>{
  const m=setup()
  const extra='input_boolean.huttchen_party'
  m.S.entities[extra]={state:'off'}
  initHut(m,m.S.entities,{enabled:true,life:false,start:'22:00',end:'06:00'})
  const render=()=>hutCore(m,0,'',new Date(2026,6,4,23))
  const party=()=>render().includes(m.esc('"special":"party"'))
  assert.match(render(),/mood="nacht"/)
  m.S.entities[helper].state='Party'
  assert.ok(party())
  assert.ok(pulseView(m).puls().includes(m.esc('"special":"party"')))
  const withInfo=hutCore(m,1,'',new Date(2026,6,4,23))
  assert.ok(withInfo.includes(m.esc('"special":"party"')))
  assert.ok(withInfo.includes(m.esc('"notice":false')))
  assert.match(withInfo,/data-mood="hinweis"/)
  m.S.entities[extra].state='on'
  m.S.entities[helper].state='Zuhause'
  assert.ok(party())
  m.S.entities[extra].state='off'
  assert.match(render(),/mood="nacht"/)
})

test('Puls energy circle labels each metric and never counts exports as imports', () => {
  const m = setup()
  Object.assign(m.C, { solar: 'pv', battery: 'soc', house: 'load', grid: 'grid', gridSign: -1 })
  m.watts = id => ({pv: 870, load: 470, grid: 400})[id]
  const num = m.num
  m.num = id => id === 'soc' ? 78 : num(id)
  const view = pulseView(m)
  for (const [step, label] of ['PV-Erzeugung · 870 W','Akkuladestand · 78 %','Hausverbrauch · 470 W','Einspeisung · -400 W'].entries()) {
    m.S.energyStep = step
    assert.ok(view.puls().includes(label))
  }
  m.C.gridSign = 1
  assert.match(view.puls(), /Netzbezug · 400 W/)
})
