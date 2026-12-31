import test from 'node:test'
import assert from 'node:assert/strict'
import {
  findAC,
  isAC,
  label,
  service,
  settings,
  target,
  changeMode,
  sendAC,
  syncAC,
} from '../src/ac.js'
import { rates, usage } from '../src/ac-history.js'
import { acSheet } from '../src/ac-sheet.js'
import { model } from '../src/model.js'
import { demo } from '../src/demo.js'
import config from '../src/config.js'
function fixture(mode = 'heat') {
  const m = model({ ...structuredClone(config), demoMode: mode })
  demo(m)
  m.S.online = true
  const d = Object.values(m.C.ac)[0],
    calls = []
  const host = {
    m,
    hass: {
      config: {},
      callService(...args) {
        calls.push(args)
      },
    },
    queue() {},
    toast() {},
  }
  return { m, d, host, calls }
}
test('separate AC and radiator, map auxiliary controls only on same device', () => {
  const c = { rooms: [{ name: 'Living', id: 'r', climate: 'climate.radiator', extras: [] }] }
  const states = {
    'climate.ac': { attributes: { hvac_modes: ['heat', 'cool'] } },
    'climate.radiator': { attributes: { hvac_modes: ['heat', 'off'] } },
    'select.fan': { attributes: {} },
    'select.swing': { attributes: {} },
    'sensor.power': { attributes: { device_class: 'power' } },
  }
  const registry = Object.keys(states).map((entity_id) => ({ entity_id, device_id: 'x', area_id: 'r' }))
  findAC(c, states, registry, [])
  assert.deepEqual(Object.keys(c.ac), ['climate.ac'])
  assert.equal(c.rooms[0].climate, 'climate.radiator')
  assert.deepEqual(c.rooms[0].extras, ['climate.ac'])
  const d = c.ac['climate.ac']
  assert.equal(d.power, 'sensor.power')
  assert.deepEqual(service(d, {}, 'fan_mode', 'low'), [
    'select',
    'select_option',
    { entity_id: 'select.fan', option: 'low' },
  ])
  assert.equal(service(d, { fan_modes: ['low'] }, 'fan_mode', 'low')[1], 'set_fan_mode')
  assert.equal(service(d, {}, 'swing_mode', 'vertical')[2].entity_id, 'select.swing')
  assert.equal(isAC({ hvac_modes: ['off', 'heat'] }), false)
})
test('German AC labels', () => {
  assert.deepEqual(
    ['fan_only', 'silent', 'quiet', 'middle', 'turbo', 'both', 'comfort', 'eco', 'custom_mode'].map(
      (k) => label(k),
    ),
    ['Lüften', 'Leise', 'Leise', 'Mittel', 'Max', 'Beides', 'Komfort', 'Eco', 'Custom mode'],
  )
  assert.equal(label('off', 'swing_mode'), 'Fest')
})
test('ruler live tenths, boundary and target step', () => {
  assert.equal(target({}, 26, -60, false), 27.6)
  assert.equal(target({}, 26, -60), 27.5)
  assert.equal(target({ target_temp_step: 1 }, 26, -60), 28)
  assert.equal(target({ min_temp: 17 }, 19, 200), 17)
  assert.equal(target({}, 28, -200), 30)
})
test('duration from separate active phases only', () => {
  const rows = Array.from({ length: 3 }, (_, i) =>
    [0, 10, 11].map((t, j) => ({
      lu: i * 3600 + 60 * t,
      s: 'heat',
      a: { hvac_action: j === 2 ? 'idle' : 'heating', current_temperature: 20 + t * 0.14 },
    })),
  ).flat()
  assert.equal(Math.round(4.9 / rates(rows).heat), 35)
  assert.equal(rates(rows.slice(0, 6)).heat, undefined)
  assert.equal(rates([]).cool, undefined)
})
test('restart restores persisted operating mode, target, preset, fan and swing', async () => {
  const { m, d, host } = fixture('off')
  const run = JSON.parse(
    JSON.stringify({
      ...d.run,
      mode: 'cool',
      temperature: 23,
      fan_mode: 'high',
      swing_mode: 'both',
      preset_mode: 'eco',
    }),
  )
  d.run = run
  m.C.ac_delay = 0
  await changeMode(host, d, 'cool', true)
  const a = settings(m, d)
  for (const key of ['mode', 'temperature', 'preset_mode', 'fan_mode', 'swing_mode'])
    assert.equal(a[key], run[key])
})
test('locked AC cannot send and dry/fan disable temperature', async () => {
  const { m, d, host, calls } = fixture()
  m.S.demo = false
  settings(m, d)
  for (const state of ['unavailable', 'unknown', 'dry', 'fan_only']) {
    m.S.entities[d.id].state = state
    assert.equal(await sendAC(host, d, 'temperature', 20), false)
    if (m.missing(d.id)) assert.equal(await sendAC(host, d, 'mode', 'heat'), false)
    assert.match(acSheet(host, d.id), /aria-disabled="true"/)
  }
  assert.deepEqual(calls, [])
})
test('coalesce target changes and require exact HA acknowledgement', async () => {
  const { m, d, host, calls } = fixture()
  m.S.demo = false
  const first = sendAC(host, d, 'temperature', 23, 20)
  const last = sendAC(host, d, 'temperature', 24, 20)
  assert.equal(await first, false)
  await new Promise((resolve) => setTimeout(resolve, 35))
  assert.equal(calls.length, 1)
  assert.equal(calls[0][2].temperature, 24)
  syncAC(host)
  assert.equal(settings(m, d).temperature, 24)
  m.attr(d.id).temperature = 24
  syncAC(host)
  assert.equal(await last, true)
})
test('hourly mean watts yield kWh from local Monday and local midnight', () => {
  const now = Date.parse('2026-12-16T01:00Z')
  const rows = [1, 3, 4, 50, 53].map((h) => ({ start: now - 3600000 * h, mean: 500 }))
  assert.deepEqual(usage(rows, false, 'Europe/Berlin', now), { today: 0.5, week: 2, count: 3 })
})
test('one demo AC with three scenarios', () => {
  for (const mode of ['heat', 'cool', 'off']) {
    const { host, d, m } = fixture(mode)
    assert.equal(Object.keys(m.C.ac).length, 1)
    assert.equal(d.room, 'Wohnzimmer')
    assert.match(
      acSheet(host, d.id),
      mode === 'off' ? /Wie zuletzt starten/ : mode === 'cool' ? /Kühlen · Eco/ : /35 min/,
    )
  }
})
test('local AC choice retains the existing heating controller and uses separate power and energy channels', () => {
  const c = { rooms: [{ id: 'room', name: 'Living', climate: 'climate.heater', extras: [] }] }
  const states = Object.fromEntries(
    ['climate.ac', 'climate.duplicate'].map((id) => [
      id,
      { attributes: { hvac_modes: ['heat', 'cool'] } },
    ]),
  )
  findAC(c, states, [], [], {
    ac_devices: ['climate.ac'],
    ac_sensors: {
      'climate.ac': {
        room: 'room',
        power: 'sensor.watts',
        energy: 'sensor.total',
        daily: 'sensor.daily',
      },
    },
  })
  assert.deepEqual(Object.keys(c.ac), ['climate.ac'])
  assert.equal(c.ac['climate.ac'].daily, 'sensor.daily')
  assert.equal(c.ac['climate.ac'].power, 'sensor.watts')
  assert.equal(c.rooms[0].climate, 'climate.heater')
})
test('unconfirmed request rolls back at five seconds', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { host, d, m } = fixture()
  m.S.demo = false
  const p = sendAC(host, d, 'temperature', 20)
  assert.equal(settings(m, d).temperature, 20)
  t.mock.timers.tick(5000)
  assert.equal(await p, false)
  assert.equal(settings(m, d).temperature, 26)
  assert.equal(d.error, 'Klimaanlage hat nicht reagiert')
})
test('target defaults can be customized or disabled', async () => {
  const { host, d, m } = fixture()
  m.C.ac_delay = 0
  m.C.ac_cool = 22.5
  await changeMode(host, d, 'cool')
  assert.equal(settings(m, d).temperature, 22.5)
  m.attr(d.id).temperature = 18
  m.C.ac_start = false
  await changeMode(host, d, 'heat')
  assert.equal(settings(m, d).temperature, 18)
})
test('AC falls back to Dresden weather and hides implausible temperatures', () => {
  const {m,d,host}=fixture('off')
  d.outdoorWeather='weather.dresden_stadt'
  d.outdoor='sensor.midea'
  m.C.weather='weather.home'
  const states=m.S.entities
  states[d.outdoor]={state:'102.5',attributes:{unit_of_measurement:'°C'}}
  states[m.C.weather]={state:'cloudy',attributes:{temperature:9.4}}
  states[d.outdoorWeather]={state:'cloudy',attributes:{temperature:7.9,temperature_unit:'°C'}}
  assert.match(acSheet(host,d.id),/außen 7,9°/)
  states[d.outdoorWeather].state='unavailable'
  assert.doesNotMatch(acSheet(host,d.id),/außen /)
  states[d.outdoorWeather].state='cloudy'
  states[d.outdoor].state='unavailable'
  assert.match(acSheet(host,d.id),/außen 7,9°/)
  states[d.outdoorWeather].attributes.temperature=102.5
  assert.doesNotMatch(acSheet(host,d.id),/außen /)
})

test('AC prefers device temperature in every mode', () => {
  for (const mode of ['off', 'heat', 'cool', 'dry', 'fan_only', 'auto', 'heat_cool']) {
    const { m, d, host } = fixture(mode)
    d.outdoor = 'sensor.midea'
    d.outdoorWeather = 'weather.dresden_stadt'
    m.S.entities[d.outdoor] = { state: '6.2', attributes: { unit_of_measurement: '°C' } }
    m.S.entities[d.outdoorWeather] = { state: 'cloudy', attributes: { temperature: 7.5 } }
    assert.match(acSheet(host, d.id), /außen 6,2°/, mode)
  }
})

test('Midea fan sorts mixed-case modes and preserves original service values', () => {
  const { m, d, host } = fixture()
  Object.assign(m.attr(d.id), {
    fan_modes: ['auto', 'low', 'medium', 'high', 'Silent', 'Turbo'],
    fan_mode: 'Silent',
  })
  const html = acSheet(host, d.id)
  const buttons = [...html.matchAll(/data-action="acSet:fan_mode:([^"]+)">(.*?)<\/button>/g)]
  assert.deepEqual(buttons.map(b => b[1]), ['auto', 'Silent', 'low', 'medium', 'high', 'Turbo'])
  assert.match(buttons[0][2], /<svg/)
  assert.deepEqual(buttons.map(b => (b[2].match(/opacity:1"/g) || []).length), [0, 1, 2, 3, 4, 5])
  assert.match(html, /aria-checked="true" data-action="acSet:fan_mode:Silent"/)
})
