const clocks = new Map()
export function localTime(time, zone) {
  if (!clocks.has(zone))
    clocks.set(
      zone,
      new Intl.DateTimeFormat('sv-SE', {
        timeZone: zone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }),
    )
  const [day, hm] = clocks.get(zone).format(time).split(' ')
  const [h, m] = hm.split(':').map(Number)
  const weekday = new Date(day + 'T12:00Z').getUTCDay()
  return { day, hm, minute: h * 60 + m, weekend: weekday === 0 || weekday === 6 }
}
export const clockLabel = (n) =>
  [Math.floor(((n + 1440) % 1440) / 60), (n + 1440) % 60]
    .map((x) => String(x).padStart(2, '0'))
    .join(':')
const delta = (a, b) => ((a - b + 2160) % 1440) - 720
export function analyseGate(events, zone) {
  const openings = [],
    durations = []
  let prev
  for (const event of events) {
    const { state, time } = event
    if (prev?.state === state) continue
    if (
      state === 'opening' ||
      (state === 'open' &&
        prev?.state !== 'opening' &&
        prev?.state !== 'closing' &&
        !['unknown', 'unavailable'].includes(prev?.state))
    )
      openings.push(localTime(time, zone))
    if (
      (state === 'open' && prev?.state === 'opening') ||
      (state === 'closed' && prev?.state === 'closing')
    )
      durations.push((time - prev.time) / 1000)
    prev = event
  }
  const sorted = durations.slice(-20).sort((a, b) => a - b),
    mid = sorted.length / 2
  const median = (sorted[Math.floor(mid)] + sorted[Math.ceil(mid) - 1]) / 2
  const clusters = []
  for (const weekend of [false, true]) {
    const samples = openings
      .filter((x) => x.weekend === weekend)
      .map((x) => x.minute)
      .sort((a, b) => a - b)
    const groups = []
    for (const n of samples) {
      if (!groups.length || n - groups.at(-1).at(-1) > 20) groups.push([])
      groups.at(-1).push(n)
    }
    if (groups.length > 1 && groups[0][0] + 1440 - groups.at(-1).at(-1) <= 20)
      groups[0].unshift(...groups.pop().map((n) => n - 1440))
    for (const points of groups) {
      if (points.length < 5) continue
      const center = (Math.round(points.reduce((sum, n) => sum + n, 0) / points.length) + 1440) % 1440
      clusters.push({ weekend, center, points })
    }
  }
  return { clusters, seconds: median >= 3 && median <= 60 ? median : null }
}
export function normalizeHistory(rows, g) {
  const result = []
  for (const row of rows) {
    const stamp = row.lc ?? row.lu ?? row.last_changed
    const time = typeof stamp === 'number' ? stamp * 1000 : Date.parse(stamp)
    let state = row.s ?? row.state
    if (g.contact) state = state === 'on' ? 'open' : state === 'off' ? 'closed' : state
    if (Number.isFinite(time) && state && result.at(-1)?.state !== state) result.push({ state, time })
  }
  return result
}
// Only for movement histories. Keep gaps in the raw data for live status and safety checks.
export function contactChanges(rows) {
  let last, gap = false
  return rows.filter((row) => {
    const state = row.s ?? row.state
    if (!state || state === 'unknown' || state === 'unavailable') {
      gap = true
      return false
    }
    // When history starts during an outage, the first reading is just a baseline.
    const changed = state !== last && !(gap && last === undefined)
    last = state
    gap = false
    return changed
  })
}
export function mqttGate(g, entities) {
  const config = entities?.['sensor.haus_panel_gate_direct']
  if (!g?.contact || config?.state !== g.contact || config.attributes?.restored) return
  const { mqtt_contact: contact, mqtt_uptime: uptime } = config.attributes || {}
  if (contact !== g.contact && /^binary_sensor\.[a-z0-9_]+$/.test(contact) &&
      /^sensor\.[a-z0-9_]+$/.test(uptime)) return { contact, uptime }
}

// Merge by time. A recovery with the same reading is not a door movement.
export function mergeGateHistory(primary, backup) {
  const rows = [...primary, ...backup.map(row => ({ ...row, mqtt: true }))]
    .sort((a, b) => a.time - b.time)
  const result = []
  let main, other
  for (const [i, row] of rows.entries()) {
    if (row.mqtt) other = row.state
    else main = row.state
    if (!main || rows[i + 1]?.time === row.time) continue
    const fallback = ['unknown', 'unavailable'].includes(main)
    const state = fallback ? (['open', 'closed'].includes(other) ? other : 'unavailable') : main
    if (result.at(-1)?.state !== state)
      result.push({ time: row.time, state, mqtt: fallback && state !== 'unavailable' })
  }
  return result
}

export async function loadGateHistory(host) {
  const m = host.m,
    g = m?.C.gate
  if (!g || m.S.demo || !m.S.online || m.S.loadingGate) return
  const { S } = m,
    id = g.cover || g.contact,
    mqtt = mqttGate(g, S.entities)
  const now = Date.now()
  if (now - (S.gateLoaded || 0) < 3600000) return
  S.loadingGate = true
  try {
    const data = await host.hass.callWS({
      type: 'history/history_during_period',
      entity_ids: mqtt ? [id, mqtt.contact] : [id],
      start_time: new Date(now - 30 * 86400000).toISOString(),
      end_time: new Date(now).toISOString(),
      include_start_time_state: !!mqtt,
      no_attributes: true,
      significant_changes_only: false,
    })
    if (host.m !== m) return
    const primary = normalizeHistory(data?.[id] || [], g)
    const events = mqtt
      ? mergeGateHistory(primary, normalizeHistory(data?.[mqtt.contact] || [], g))
      : primary
    S.gateEvents = events.concat((S.gateEvents || []).filter((x) => x.time > now))
    S.gateStats = analyseGate(S.gateEvents, g.zone)
    S.gateLoaded = now
    S.gateHistoryError = false
  } catch {
    S.gateHistoryError = true
    S.gateLoaded = now - 3300000
  } finally {
    S.loadingGate = false
    if (host.m === m) host.queue()
  }
}
export function habitAt(m, now) {
  const {
    C: { gate: g },
    S,
  } = m
  if (g.habit === false || !S.gateStats?.clusters.length) return
  const current = localTime(now, g.zone)
  const matches = S.gateStats.clusters
    .map((c) => ({ ...c, offset: delta(current.minute, c.center) }))
    .filter((c) => Math.abs(c.offset) <= 30)
    .sort((a, b) => Math.abs(a.offset) - Math.abs(b.offset))
  for (const c of matches) {
    const date = localTime(now - c.offset * 60000, g.zone)
    if (c.weekend !== date.weekend) continue
    const key = 'haus-panel:gate:' + (g.cover || g.contact)
    const value = date.day + '/' + c.center
    let hidden = S.gateHidden === value
    try {
      hidden ||= localStorage.getItem(key) === value
    } catch {}
    if (!hidden) return { ...c, key, value }
    return
  }
}
export function dismissHabit(m, now = Date.now()) {
  const habit = habitAt(m, now)
  if (!habit) return
  m.S.gateHidden = habit.value
  try {
    localStorage.setItem(habit.key, habit.value)
  } catch {}
}
export function timeline(c) {
  const x = (n) => 50 + (100 * n) / 90
  const marks = c.points.map((n) => delta(n, c.center)).filter((n) => Math.abs(n) <= 45)
  return `<div class="gate-time" aria-label="Öffnungen rund um ${clockLabel(c.center)}"><div><em style="left:${x(Math.min(...marks, 0))}%;right:${100 - x(Math.max(...marks, 0))}%"></em>${marks.map((n) => `<i style="left:${x(n)}%"></i>`).join('')}<u style="left:${x(c.offset)}%"></u></div><footer>${[-45, -30, -15, 0, 15, 30, 45].map((n) => `<span>${clockLabel(c.center + n)}</span>`).join('')}</footer></div>`
}
