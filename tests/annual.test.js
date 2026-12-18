import test from 'node:test'
import assert from 'node:assert/strict'
import { sources, updateReports } from '../src/power.js'
import { energyView, statistics } from '../src/screens/energie.js'

test('Jahreswerte use Strommanager balances including history and live updates', async () => {
  const current = { year: 2026, generation_kwh: 7920.6, import_kwh: 1336.1, export_kwh: 4780.6, kwh: 4476.1 }
  const C = sources({ meters: ['pv'], meterGroups: [['pv']] }, {}, {}, {
    entry_id: 'test', annual_energy: { ...current, history: [{ ...current, year: 2025, kwh: 4318.7 }] },
  })
  const S = { online: true, years: { 2026: { values: [60115.9] } } }
  const view = energyView({ C, S, fmt: n => Number.isFinite(n) ? n.toFixed(1) : '–' })
  const periods = []
  await statistics({ callWS: async q => { periods.push(q.period); return {} } },
    { C, S, totals: () => ({}) }, () => {})
  assert.deepEqual(periods, ['hour'])
  assert.match(view.years(), /7920.6.*4476.1.*4780.6.*1336.1.*70.2.*39.6.*2025.*4318.7/)
  await updateReports({ callWS: async () => ({ annual_energy: { year: 2026, kwh: null } }) }, C.live)
  assert.doesNotMatch(view.years(), /NaN|60115|4476/)
})
