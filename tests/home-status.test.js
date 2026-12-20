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
