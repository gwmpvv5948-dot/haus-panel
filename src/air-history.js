import { contactChanges } from './gate-history.js'
import { keys, quality } from './air.js'
import { aggregate } from './room-climate.js'
const hour = 3600000,
  step = hour / 12
export function forecast(values, events) {
  const drops = []
  let last = -3
  for (const i of events) {
    if (i - last < 3 || !Number.isFinite(values[i]) || !Number.isFinite(values[i + 2])) continue
    last = i
    drops.push(values[i] - values[i + 2])
  }
  if (drops.length < 3) return
  drops.sort((a, b) => a - b)
  const median = drops[Math.floor(drops.length / 2)]
  if (median > 0) return median
}
export function pattern(grid, rooms, threshold = 100) {
  const windows = [
    ['Nachts', 22, 7],
    ['Morgens', 7, 12],
    ['Nachmittags', 12, 18],
    ['Abends', 18, 22],
  ]
  const slots = windows
    .map(([name, start, end]) => {
      const inside = (i) =>
        start > end ? i % 24 >= start || i % 24 < end : i % 24 >= start && i % 24 < end
      const high = grid.map((x, i) => (inside(i) && x >= threshold ? i : null)).filter(Number.isInteger)
      return { name, start, end, high, inside }
    })
    .sort((a, b) => b.high.length - a.high.length)
  const best = slots[0]
  if (
    best.high.length < 4 ||
    new Set(best.high.map((i) => Math.floor(i / 24))).size < 2 ||
    best.high.length <= slots[1].high.length * 1.25
  )
    return
  const ranks = rooms
    .map((r) => {
      const vals = r.grid.filter((v, i) => best.inside(i) && Number.isFinite(v))
      return { name: r.name, mean: vals.length ? vals.reduce((a, b) => a + b) / vals.length : -1 }
    })
    .sort((a, b) => b.mean - a.mean)
  return { ...best, room: ranks[0]?.mean >= 0 ? ranks[0].name : '' }
}
export function calendar(now) {
  const start = new Date(now)
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - 6)
  return Array.from({ length: 168 }, (_, i) => {
    const d = new Date(start)
    d.setDate(d.getDate() + Math.floor(i / 24))
    d.setHours(i % 24)
    return +d > now || d.getHours() !== i % 24 ? null : +d
  })
}
export function buildHistory(air, series, hours, events, now) {
  const times = calendar(now),
    start = now - 24 * hour
  const all = [{ id: 'all' }, ...air.rooms]
  const result = Object.fromEntries(all.map((r) => [r.id, { ...r, day: [], grid: [] }]))
  for (const [field, data, count] of [
    ['day', series, 288],
    ['grid', hours, 168],
  ]) {
    for (let i = 0; i < count; i++) {
      const read = (id) => data[id]?.[i]
      const q = quality(air, read)
      for (const room of [{ ...q, id: 'all' }, ...q.rooms]) {
        const dest = result[room.id],
          value = room.index
        dest[field].push(
          field === 'grid'
            ? times[i] == null
              ? null
              : value
            : {
                value,
                key: room.lead?.key,
                room: room.id === 'all' ? q.rooms[0]?.id : room.id,
                time: start + i * step,
              },
        )
      }
    }
  }
  for (const r of air.rooms) {
    const indices = [...new Set([...(events[r.id] || []), ...(events.all || [])])].sort((a, b) => a - b)
    result[r.id].events = indices
    result[r.id].drop = forecast(series[r.co2] || [], indices)
  }
  for (const r of Object.values(result)) {
    const values = r.day.filter((x) => Number.isFinite(x.value)).sort((a, b) => a.value - b.value)
    r.low = values[0]
    r.high = values.at(-1)
    if (r.low) {
      const i = r.day.indexOf(r.low)
      r.vented = result[r.low.room]?.events?.some((j) => j <= i && i - j <= 6)
    }
    r.pattern = pattern(r.grid, r.id === 'all' ? air.rooms.map((x) => result[x.id]) : [r], air.limits[1])
  }
  return { times, result, series, now }
}
export async function loadAir(host) {
  const m = host.m,
    { S, C } = m,
    air = C.air,
    now = Date.now()
  if (!air || S.airLoading || now - S.airHistory?.now < 300000) return
  S.airError = false
  S.airLoading = true
  const ids = [
    ...new Set([air.index, ...air.rooms.flatMap((r) => keys.map((k) => r[k]))].filter(Boolean)),
  ]
  const series = {},
    hours = {},
    events = {},
    times = calendar(now),
    start = now - 24 * hour
  try {
    if (S.demo) {
      for (const id of ids) {
        const v = m.num(id)
        series[id] = Array.from(
          { length: 288 },
          (_, i) => v * (1 - 0.45 * Math.exp(-((i - 70) ** 2) / 850) + 0.12 * Math.sin((i - 287) / 15)),
        )
        hours[id] = times.map((t) =>
          t == null
            ? null
            : v * (new Date(t).getHours() < 7 || new Date(t).getHours() >= 22 ? 1.18 : 0.45),
        )
      }
    } else if (ids.length) {
      const contacts = (r) =>
        (r.contacts || []).filter(
          (id) => C.windows?.includes(id) || m.attr(id).device_class === 'window',
        )
      const extra = [...new Set([C.vent?.timer, ...air.rooms.flatMap(contacts)].filter(Boolean))]
      const [history, stats] = await Promise.allSettled([
        host.hass.callWS({
          type: 'history/history_during_period',
          entity_ids: [...ids, ...extra],
          start_time: new Date(start).toISOString(),
          end_time: new Date(now).toISOString(),
          include_start_time_state: true,
          no_attributes: true,
          significant_changes_only: false,
        }),
        host.hass.callWS({
          type: 'recorder/statistics_during_period',
          statistic_ids: ids,
          start_time: new Date(times[0]).toISOString(),
          period: 'hour',
          types: ['mean'],
        }),
      ])
      const rows = history.value || {}
      for (const id of ids) {
        series[id] = aggregate(rows[id] || [], start, now, 288).values
        const map = new Map((stats.value?.[id] || []).map((x) => [+new Date(x.start), x.mean]))
        hours[id] = times.map((t) => map.get(t))
      }
      for (const r of [...air.rooms, { id: 'all', contacts: [C.vent?.timer] }]) {
        events[r.id] = (r.id === 'all' ? r.contacts : contacts(r)).filter(Boolean).flatMap((id) =>
          (r.id === 'all' ? rows[id] || [] : contactChanges(rows[id] || [])).flatMap((x, i, a) => {
            const active = (row) => ['on', 'active'].includes(row?.s ?? row?.state)
            const t = (x.lu ?? x.lc) * 1000
            return i && active(x) && !active(a[i - 1]) && t >= start
              ? [Math.floor((t - start) / step)]
              : []
          }),
        )
      }
    }
    S.airHistory = buildHistory(air, series, hours, events, now)
  } catch {
    S.airError = true
  } finally {
    S.airLoading = false
    if (host.m === m) host.queue()
  }
}
