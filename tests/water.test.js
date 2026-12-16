import test from 'node:test'
import assert from 'node:assert/strict'
import { waterIds, waterData, daysFor } from '../src/water.js'
const now = Date.parse('2026-12-15T23:45Z')
function fixture() {
  const attrs = [
    {
      unit_of_measurement: 'L',
      daily_liters: { '2026-12-14': null, '2026-12-15': 0 },
      today_points: [
        [0, 0],
        [12, 25],
        [40, 50],
      ],
      last_meter_m3: 42.05,
      last_meter_at: '2026-12-16T00:40:00+01:00',
    },
    { unit_of_measurement: 'L' },
    { unit_of_measurement: 'm³', average_liters: 122, remaining_days: 15 },
    { year: 2026 },
  ]
  const state = ['50', '2000', '4', '40.05']
  return { attr: (id) => attrs[waterIds.indexOf(id)], state: (id) => state[waterIds.indexOf(id)] }
}
test('local water day, source units and meter curve', () => {
  const d = waterData(fixture(), 'Europe/Berlin', now)
  assert.equal(d.days.at(-1), '2026-12-16')
  assert.equal(d.base, 40.05)
  assert.equal(d.annual, 2)
  assert.equal(d.forecast, 4)
  assert.deepEqual(d.daily.slice(-3), [NaN, 0, 50])
  assert.deepEqual(d.points, [
    [0, 42],
    [12, 42.025],
    [40, 42.05],
  ])
})
test('previous reading cannot produce a new day curve', () => {
  const d = waterData(fixture(), 'Europe/Berlin', now + 86400000)
  assert.deepEqual(d.points, [])
  assert.equal(d.meter, 42.05)
})
test('water dates span leap day and year boundary', () => {
  assert.equal(daysFor('2024-03-01').at(-2), '2024-02-29')
  assert.equal(daysFor('2026-01-01')[0], '2025-12-19')
})
test('ignore malformed points and a stale January value', () => {
  const m = fixture()
  m.attr(waterIds[3]).year = 2025
  m.attr(waterIds[0]).today_points = [
    [0, null],
    [60, 'unavailable'],
    [1500, 2],
  ]
  const d = waterData(m, 'Europe/Berlin', now)
  assert.ok(Number.isNaN(d.base))
  assert.deepEqual(d.points, [])
})
