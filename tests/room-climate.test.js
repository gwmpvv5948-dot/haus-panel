import test from 'node:test'
import assert from 'node:assert/strict'
import { aggregate, airLabel, loadClimate, climateHTML } from '../src/room-climate.js'
test('time weighted values with partial history and gaps', () => {
  const rows = [
    { lu: 1, s: '10' },
    { lu: 3, s: '20' },
    { lu: 5, s: 'unavailable' },
    { lu: 10, s: '0' },
  ]
  const result = aggregate(rows, 0, 15000, 3)
  assert.deepEqual(result, { min: 0, max: 20, values: [15, null, 0] })
  assert.deepEqual(aggregate([{ lu: 1, s: '12' }], 2000, 6000, 2).values, [12, 12])
})
test('CO₂ labels do not imply good air for missing sensors', () => {
  assert.deepEqual([NaN, 701, 962, 1100, 2499, 2500, 2999, 3000].map(airLabel), [
    '–',
    'gut',
    'mäßig',
    'erhöht',
    'erhöht',
    'schlecht',
    'schlecht',
    'kritisch',
  ])
})
function setup() {
  const room = { name: 'Test', temp: 'sensor.temp', co2: 'sensor.shared' }
  return {
    m: {
      S: { room },
      C: { airSources: { 'sensor.shared': 'Nebenraum' } },
      esc: String,
      num: (id) => (id === 'sensor.shared' ? 701 : NaN),
      fmt: (n) => (Number.isFinite(n) ? String(n) : '–'),
    },
    show() {},
    queue() {},
    hass: {},
  }
}
test('only request selected entity, keep newer selection on slow response', async () => {
  const host = setup()
  let done
  host.hass.callWS = (req) => {
    assert.deepEqual(req.entity_ids, ['sensor.temp'])
    return new Promise((resolve) => {
      done = resolve
    })
  }
  const first = loadClimate(host, 'temp', 1)
  host.hass.callWS = async (req) => {
    assert.deepEqual(req.entity_ids, ['sensor.shared'])
    return { 'sensor.shared': [{ lu: 1, s: '701' }] }
  }
  await loadClimate(host, 'co2', 7)
  done({})
  await first
  assert.deepEqual(host.climateView.series.values, Array(7).fill(701))
  const html = climateHTML(host)
  assert.match(html, /Nebenraum/)
  assert.match(html, /Kein Sensor/)
  assert.doesNotMatch(html, /NaN|Infinity/)
})
test('unavailable history retains current values', async () => {
  const host = setup()
  host.hass.callWS = async () => {
    throw Error()
  }
  await loadClimate(host, 'co2', 1)
  assert.match(climateHTML(host), /Verlauf nicht verfügbar/)
  assert.match(climateHTML(host), /701/)
})
