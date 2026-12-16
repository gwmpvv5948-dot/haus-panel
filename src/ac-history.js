import { localTime } from './gate-history.js'
const day = 86400000
export function rates(rows) {
  const samples = { heat: [], cool: [] },
    times = { heat: 0, cool: 0 }
  let phase
  function finish() {
    if (!phase) return
    const { mode, first, last, start, end } = phase
    const minutes = (end - start) / 60
    const delta = (last - first) * (mode === 'heat' ? 1 : -1)
    if (minutes >= 2 && delta > 0) samples[mode].push(delta / minutes)
    times[mode] += minutes
    phase = null
  }
  for (const r of rows) {
    const a = r.a || {},
      mode = a.hvac_action === 'heating' ? 'heat' : a.hvac_action === 'cooling' ? 'cool' : null
    const v = a.current_temperature,
      t = r.lu ?? r.lc
    if (phase && (phase.mode !== mode || t - phase.end > 3600 || !Number.isFinite(v))) finish()
    if (!['heat', 'cool'].includes(mode) || !Number.isFinite(v) || !Number.isFinite(t)) continue
    phase ??= { mode, first: v, start: t }
    phase.last = v
    phase.end = t
  }
  finish()
  const result = {}
  for (const [key, arr] of Object.entries(samples)) {
    arr.sort((a, b) => a - b)
    const i = Math.floor(arr.length / 2)
    if (arr.length >= 3) result[key] = (arr[i] + arr[Math.floor((arr.length - 1) / 2)]) / 2
  }
  if (times.heat !== times.cool) result.most = times.heat > times.cool ? 'heat' : 'cool'
  return result
}
export function usage(rows, energy, zone, now) {
  const today = localTime(now, zone).day
  const first = new Date(
    Date.parse(today + 'T12:00Z') - ((new Date(today + 'T12:00Z').getUTCDay() + 6) % 7) * day,
  )
    .toISOString()
    .slice(0, 10)
  const days = {}
  for (const r of rows) {
    const date = localTime(r.start, zone).day
    const n = energy
      ? r.change
      : (r.mean * (Math.min(now, r.end ?? r.start + 3600000) - r.start)) / 3600000000
    if (
      date < first ||
      date > today ||
      !Number.isFinite(energy ? r.change : r.mean) ||
      !Number.isFinite(n) ||
      n < 0
    )
      continue
    days[date] = (days[date] || 0) + n
  }
  const list = Object.values(days)
  return {
    today: days[today],
    week: list.length ? list.reduce((a, b) => a + b) : null,
    count: list.length,
  }
}
export async function acHistory(host, d) {
  const m = host.m,
    now = Date.now(),
    zone = host.hass.config?.time_zone
  if (m.S.demo || !m.S.online || now - (d.loaded || 0) < 300000) return
  d.loaded = now
  const meter = d.energy || d.power
  const fetch = async (msg, apply) => {
    try {
      const result = await host.hass.callWS(msg)
      if (host.m === m) {
        apply(result)
        host.queue()
      }
    } catch {
      d.loaded = 0
    }
  }
  if (meter)
    fetch(
      {
        type: 'recorder/statistics_during_period',
        statistic_ids: [meter],
        start_time: new Date(now - 8 * day).toISOString(),
        period: 'hour',
        types: [d.energy ? 'change' : 'mean'],
        units: d.energy ? { energy: 'kWh' } : { power: 'W' },
      },
      (rows) => {
        d.usage = usage(rows[meter] || [], !!d.energy, zone, now)
      },
    )
  if (m.C.ac_eta !== false || meter)
    fetch(
      {
        type: 'history/history_during_period',
        entity_ids: [d.id],
        start_time: new Date(now - 14 * day).toISOString(),
        end_time: new Date(now).toISOString(),
        no_attributes: false,
        significant_changes_only: false,
      },
      (rows) => {
        const history = rows[d.id] || []
        d.rates = rates(history)
        const date = localTime(now, zone).day
        const monday = new Date(
          Date.parse(date + 'T12:00Z') - ((new Date(date + 'T12:00Z').getUTCDay() + 6) % 7) * day,
        )
          .toISOString()
          .slice(0, 10)
        d.most = rates(
          history.filter((r) => Number.isFinite(r.lu) && localTime(r.lu * 1000, zone).day >= monday),
        ).most
        if (!d.run) {
          const r = history.findLast(
            (r) => ['heat', 'cool', 'dry', 'fan_only', 'auto', 'heat_cool'].includes(r.s) && r.a,
          )
          if (r) d.run = { ...r.a, mode: r.s }
        }
      },
    )
}
