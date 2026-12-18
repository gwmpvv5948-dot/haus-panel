import test from 'node:test'
import assert from 'node:assert/strict'
import { firstRoom, configureHousehold, volumes, radio } from '../src/household.js'
import { forecastDays, forecastView } from '../src/forecast.js'
import { model } from '../src/model.js'
import { demo } from '../src/demo.js'
import C from '../src/config.js'
import { roomView } from '../src/screens/raeume.js'
import { pulseView } from '../src/screens/puls.js'
import { floorPlan } from '../src/screens/grundriss.js'
test('matching room takes priority, shared living room is the fallback', () => {
  const rooms = [
    { id: 'one', name: 'One' },
    { id: 'living', name: 'Wohnzimmer' },
  ]
  assert.equal(firstRoom(rooms, 'ONE'), rooms[0])
  assert.equal(firstRoom(rooms, 'Two'), rooms[1])
  assert.equal(firstRoom([], null), undefined)
})
test('paired radio is available when idle, starts the shortcut and preserves relative volume', async () => {
  const config = structuredClone(C)
  const speakers = ['media_player.a', 'media_player.b']
  config.radioShortcut = 'input_button.station'
  configureHousehold(config, {
    temperatures: { kueche: 'sensor.sample' },
    speakers,
    areas: { 'media_player.b': 'kueche' },
  })
  const m = model(config)
  demo(m)
  assert.equal(config.rooms.find((r) => r.id === 'kueche').temp, 'sensor.sample')
  assert.ok(m.monitored.has('sensor.sample'))
  assert.ok(m.monitored.has(speakers[1]))
  m.S.online = true
  m.S.demo = false
  speakers.forEach(
    (id, i) => (m.S.entities[id] = { state: 'idle', attributes: { volume_level: i ? 0.08 : 0.04 } }),
  )
  const calls = []
  await radio({
    m,
    queue() {},
    hass: {
      callService(...args) {
        calls.push(args)
      },
    },
  })
  assert.deepEqual(calls, [['input_button', 'press', { entity_id: 'input_button.station' }]])
  assert.deepEqual(volumes(m, speakers[0], 14), [
    [speakers[0], 14],
    [speakers[1], 18],
  ])
  assert.deepEqual(volumes(m, speakers[1], 3), [
    [speakers[0], 0],
    [speakers[1], 3],
  ])
  assert.match(pulseView(m).puls(), /data-action="media:media_player.sonos_wohnzimmer"/)
  m.entity("media_player.sonos_wohnzimmer").state = "paused"
  assert.match(pulseView(m).puls(), /Küche \+ Esszimmer/)
})
test('forecast merges by day, keeps first source and limits the horizon', () => {
  const now = new Date('2026-03-28T11:00:00Z')
  const days = Array.from({ length: 12 }, (_, i) => ({
    datetime: new Date(+now + i * 86400000).toISOString(),
    temperature: 10,
    templow: -2,
  }))
  const forecast = forecastDays([{ ...days[0], temperature: 19 }, ...days], now, 'Europe/Berlin')
  assert.equal(forecast.length, 10)
  assert.equal(forecast[0].temperature, 19)
  assert.equal(forecast[9].date, '2026-04-06')
  assert.match(forecastView({ S: { forecast }, fmt: String }), /19°/)
})
test('blind has a permanent icon even fully open, each floor has one flexible container', () => {
  const m = model(C)
  demo(m)
  const id = C.rooms[0].cover
  m.S.entities[id].attributes.current_position = 100
  assert.match(roomView(m).tile(id), /slats.*<svg/)
  assert.equal(floorPlan(m).match(/class="floor"/g).length, 2)
})
test('supplement fetch is opt-in, rounds the coordinates and preserves HA temperatures', async (t) => {
  const { fetchForecast } = await import('../src/forecast.js')
  const today = new Date().toISOString().slice(0, 10)
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  const host = {
    m: { C: { weather: 'weather.test' }, S: {} },
    queue() {},
    hass: {
      config: { latitude: 51.123456, longitude: 10.56789, time_zone: 'UTC' },
      states: { 'weather.test': { state: 'sunny', attributes: {} } },
      callWS: async () => ({
        response: { 'weather.test': { forecast: [{ datetime: today, temperature: 21 }] } },
      }),
    },
  }
  const urls = []
  t.mock.method(globalThis, 'fetch', async (url) => {
    urls.push(url)
    return {
      ok: true,
      json: async () => ({
        daily: { time: [today, tomorrow], weather_code: [3, 61], temperature_2m_max: [12, 11] },
      }),
    }
  })
  await fetchForecast(host)
  assert.equal(urls.length, 0)
  host.m.C.extendForecast = true
  host.m.S = {}
  await fetchForecast(host)
  assert.equal(new URL(urls[0]).searchParams.get('latitude'), '51.12')
  assert.equal(new URL(urls[0]).searchParams.get('longitude'), '10.57')
  assert.deepEqual(
    host.m.S.forecast.map((d) => d.temperature),
    [21, 11],
  )
})
test('local station uses only the configured speaker pair, no stale device targets', async () => {
  const speakers = ['media_player.a', 'media_player.b']
  const c = { rooms: [], radioShortcut: 'input_button.radio' }
  configureHousehold(c, { speakers, favorite: 'FV:9/7' })
  const calls = []
  const host = {
    m: { C: c, S: { online: true }, state: () => 'idle', attr: () => ({}), missing: () => false },
    queue() {},
    hass: {
      async callService(...args) {
        calls.push(args)
      },
    },
  }
  await radio(host)
  assert.deepEqual(calls, [
    ['media_player', 'volume_set', { entity_id: speakers, volume_level: 0.08 }],
    ['media_player', 'join', { entity_id: speakers[0], group_members: [speakers[1]] }],
    [
      'media_player',
      'play_media',
      { entity_id: speakers[0], media_content_id: 'FV:9/7', media_content_type: 'favorite_item_id' },
    ],
  ])
})

test('local lights appear once and room sensors feed live readings and thermostat', () => {
  const c = structuredClone(C)
  const [from, to] = c.rooms
  from.lights.push('light.panels')
  from.extras.push('light.strip')
  const local = {
    areas: { 'light.panels': to.id, 'light.strip': to.id, 'light.ignore': 'missing' },
    roomSensors: { [from.id]: { temp: 'sensor.t', humidity: 'sensor.h', co2: 'sensor.c' } },
  }
  configureHousehold(c, local)
  configureHousehold(c, local)
  const m = model(c)
  for (const id of ['light.panels', 'light.strip']) {
    assert.equal(m.devices(to).filter((x) => x === id).length, 1)
    assert.ok(!m.devices(from).includes(id))
    assert.ok(m.monitored.has(id))
  }
  assert.ok(!m.monitored.has('light.ignore'))
  assert.deepEqual([from.temp, from.humidity, from.co2], ['sensor.t', 'sensor.h', 'sensor.c'])
  for (const id of [from.temp, from.humidity, from.co2]) {
    assert.equal(c.airSources[id], from.name)
    assert.ok(m.monitored.has(id))
  }
  assert.deepEqual(c.roomTemperatureOverrides, [from.id])
  m.S.room = from
  m.S.entities[from.temp] = { state: '21.5' }
  m.S.entities[from.climate] = { state: 'heat', attributes: { current_temperature: 19, temperature: 22 } }
  assert.match(roomView(m).tile(from.climate), /Ist 21[.,]5 °C/)
})
