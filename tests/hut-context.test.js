import test from 'node:test'
import assert from 'node:assert/strict'
import {
  conditions,
  contextScenes,
  eventScene,
  randomScene,
  additions,
} from '../src/hut-context.js'
import { demos, demoScene } from '../src/hut-demo.js'
import { initHut } from '../src/huettchen.js'
const at = (h) => new Date(2026, 1, 1, h)
function fixture() {
  const entities = {
    'weather.home': { state: 'sunny', attributes: { temperature: 24 } },
    'sun.sun': { state: 'above_horizon' },
    'person.robin': { state: 'not_home' },
  }
  const m = {
    C: { weather: 'weather.home' },
    monitored: new Set(),
    state: (id) => entities[id]?.state,
    attr: (id) => entities[id]?.attributes,
  }
  initHut(m, entities, { packages: ['binary_sensor.box', 'event.box'] })
  return { m, entities, p: m.hut }
}
test('weather priority, hysteresis, alternate sensors and individual scene switches', () => {
  const { m, p, entities } = fixture()
  const weather = () => contextScenes(p, conditions(m, at(12)), 'fein', '', [], at(12)).weather
  assert.equal(weather(), 'sonne')
  const w = entities[m.C.weather]
  for (const [t, want] of [
    [5, 'sonne'],
    [4.9, 'kalt'],
    [5, 'kalt'],
    [5.49, 'kalt'],
    [5.5, 'sonne'],
  ]) {
    w.attributes.temperature = t
    assert.equal(weather(), want)
  }
  w.state = 'rainy'
  w.attributes.temperature = 28
  assert.equal(weather(), 'regen')
  p.outdoor = 'sensor.temp'
  entities[p.outdoor] = { state: '35', attributes: { unit_of_measurement: '°F' } }
  for (const state of ['rainy', 'pouring', 'lightning-rainy']) {
    w.state = state
    assert.equal(weather(), 'regen')
  }
  p.disabled = ['regen']
  assert.equal(weather(), 'kalt')
  p.disabled = []
  w.state = 'cloudy'
  p.outdoor = ''
  p.solar = 'sensor.pv'
  entities[p.solar] = { state: '12000' }
  assert.equal(weather(), 'sonne')
  p.rainSensor = 'binary_sensor.rain'
  entities[p.rainSensor] = { state: 'on' }
  assert.equal(weather(), 'regen')
  p.machine = 'switch.coffee'
  assert.equal(conditions(m, at(7)).coffee, false)
  entities[p.machine] = { state: 'on' }
  assert.equal(conditions(m, at(7)).coffee, true)
  assert.equal(conditions(m, at(10)).coffee, false)
})
test('real transitions only, selected sensors and optional first name', () => {
  const { p, m } = fixture()
  const row = (state) => ({ state, attributes: { friendly_name: 'Robin Beispiel' } })
  const change = (id, a, b) => eventScene(p, id, a && row(a), row(b))
  assert.ok(m.monitored.has('person.robin') && !m.monitored.has('event.box'))
  assert.equal(change('person.robin', null, 'home'), undefined)
  assert.equal(change('person.robin', 'unavailable', 'home'), undefined)
  assert.equal(change('person.robin', 'home', 'home'), undefined)
  assert.deepEqual(change('person.robin', 'work', 'home'), { scene: 'willkommen', name: 'Robin' })
  p.showName = false
  assert.equal(change('person.robin', 'not_home', 'home').name, '')
  assert.equal(change('binary_sensor.box', 'off', 'on'), undefined)
  assert.equal(change('event.box', 'unknown', '2026-02-02T10:00:00Z'), undefined)
  assert.equal(change('binary_sensor.other', 'off', 'on'), undefined)
})
test('alarm priority, night fallback and window deadline', () => {
  const { p } = fixture()
  const c = { cold: true, evening: true }
  const alarm = () => contextScenes(p, c, 'alarm', 'sirene', [], at(21)).trigger
  assert.equal(alarm(), 'lampe')
  c.evening = false
  assert.equal(alarm(), 'sirene')
  p.disabled = ['sirene']
  assert.equal(alarm(), 'eis')
  p.disabled.push('eis')
  assert.equal(alarm(), '')
  assert.equal(contextScenes(p, c, 'nacht', '', [], at(23)).base, 'decke')
  p.disabled.push('decke')
  assert.equal(contextScenes(p, c, 'nacht', '', [], at(23)).base, 'muetze')
  for (const n of [2, 10, 12]) {
    const ctx = contextScenes(
      p,
      c,
      'hinweis',
      '',
      [{ last_changed: new Date(+at(12) - n * 60000).toISOString() }],
      at(12),
    )
    assert.equal(ctx.base, 'fenster')
    assert.equal(ctx.overdue, n >= 10)
  }
  assert.equal(contextScenes(p, c, 'hinweis', '', [], at(12)).base, '')
})
test('demo covers all thirteen scenes and idle choices honor weather weighting', () => {
  assert.deepEqual(new Set(demos.map((d) => demoScene(d).scene)), new Set(Object.keys(additions)))
  const choose = (last, n) =>
    randomScene(
      'fein',
      { weather: 'regen' },
      last,
      () => true,
      12,
      () => n,
    )
  assert.equal(choose('', 0.699), 'regen')
  assert.notEqual(choose('', 0.7), 'regen')
  assert.equal(choose('regen', 0.25), 'regen')
  assert.notEqual(choose('kraftsport', 0.95), 'kraftsport')
})

test('package and welcome can play at idle without events and respect exclusions', () => {
  for (const scene of ['paket', 'willkommen']) {
    const only = (s) => s === scene
    assert.equal(randomScene('fein', {}, '', only, 12), scene)
    assert.equal(randomScene('fein', {}, scene, only, 12), undefined)
    assert.equal(randomScene('nacht', {}, '', only, 2), undefined)
  }
})
