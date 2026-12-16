import { modes } from './home-status.js'

const outdoor =
  /garten|garden|outdoor|terrass|balkon|garage|carport|einfahrt|außen|aussen|frontyard|backyard/i
const unique = (values) => [...new Set(values)]
export function attentionConfig(c, profile, areas, registry, area, states) {
  const ground = areas
    .filter((a) => /^(erdgeschoss|eg|ground_floor)$/i.test(a.floor_id))
    .map((a) => a.area_id)
  const garden = c.rooms.filter((r) => r.outside || /garten|garden/i.test(r.id + ' ' + r.name))
  const indoor = c.rooms.filter(
    (r) => ground.includes(r.id) && !garden.includes(r) && !outdoor.test(r.id + ' ' + r.name),
  )
  const motion = [],
    tv = [],
    players = c.rooms.flatMap((r) => r.extras.filter((id) => id.startsWith('media_player.')))
  for (const x of registry) {
    const id = x.entity_id,
      room = area(x),
      a = states[id]?.attributes || {}
    if (room && !areas.some((r) => r.area_id === room)) continue
    if (outdoor.test([id, room, a.friendly_name].join(' '))) continue
    if (
      id.startsWith('binary_sensor.') &&
      ['motion', 'occupancy'].includes(a.device_class) &&
      (room || /bewegung|motion|pir_/i.test(id))
    )
      motion.push(id)
    if (!id.startsWith('media_player.') || !room) continue
    if (a.device_class === 'tv') tv.push(id)
    else if (a.device_class === 'speaker') players.push(id)
  }
  const switches = c.rooms.flatMap((r) =>
    r.extras.filter((id) => id.startsWith('switch.') && /^TV Strom$/i.test(c.names[id])),
  )
  const water = profile?.water
  return {
    eg: unique(indoor.flatMap((r) => r.lights)),
    garden: unique(garden.flatMap((r) => r.lights)),
    motion,
    tv: unique(tv),
    players: unique(players).filter((id) => !tv.includes(id)),
    switches,
    meter: /^sensor\.[a-z0-9_]+$/.test(water?.meter) ? water.meter : null,
    minutes: Number(water?.leak_minutes) > 0 ? Number(water.leak_minutes) : 30,
    liters: Number(water?.leak_liters) > 0 ? Number(water.leak_liters) : 300,
  }
}

const minute = 60000
function sample(row) {
  const time = Date.parse(row?.last_changed || row?.last_updated)
  const value = Number(row?.state)
  return Number.isFinite(time) && Number.isFinite(value) && value >= 0 && row.state !== ''
    ? { time, value }
    : null
}
export function recordWater(m, row) {
  const item = sample(row)
  if (!item) return
  const { C, S } = m
  const items = (S.waterSamples ??= [])
  if (items.at(-1)?.time >= item.time) return
  items.push(item)
  const start = item.time - Math.max(C.attention.minutes, 5) * minute
  while (items.length > 2 && items[1].time < start) items.shift()
}
export async function waterHistory(host) {
  const m = host.m,
    { S, C } = m,
    c = C.attention
  if (!c?.meter || !S.online || S.demo || S.fetchingWater || !host.hass.callApi) return
  S.fetchingWater = true
  try {
    const start = new Date(Date.now() - Math.max(c.minutes, 5) * minute)
    const [rows] = await host.hass.callApi(
      'GET',
      'history/period/' +
        start.toISOString() +
        '?filter_entity_id=' +
        encodeURIComponent(c.meter) +
        '&no_attributes',
    )
    if (!rows?.length || host.m !== m) return
    const recent = S.waterSamples || []
    S.waterSamples = []
    for (const row of rows) recordWater(m, row)
    for (const item of recent)
      recordWater(m, { last_changed: new Date(item.time).toISOString(), state: item.value })
    host.queue()
  } catch {
    /* Live samples still work when Recorder is unavailable. */
  } finally {
    S.fetchingWater = false
  }
}
export function waterReading(m, now = Date.now()) {
  const { C, S, attr, num, state, fmt } = m,
    c = C.attention
  const unit = attr(C.water).unit_of_measurement?.toLowerCase()
  const factor =
    { 'm³/h': 1000 / 60, 'm3/h': 1000 / 60, 'm³/min': 1000, 'l/h': 1 / 60, 'l/s': 60, 'l/min': 1 }[
      unit
    ] ?? (unit ? NaN : 1)
  const rate = num(C.water) * factor
  const mode = state(C.homeStatus),
    home = mode === 'Zuhause' || !modes.includes(mode)
  const changed = Date.parse(S.entities[C.homeStatus]?.last_changed) || 0
  let text = fmt(rate, 1, 'l/min'),
    active = rate > (home ? C.waterLimit : 0)
  const samples = S.waterSamples || []
  if (!c?.meter || !samples.length || m.missing(c.meter)) return { text, active }
  const meterUnit = attr(c.meter).unit_of_measurement
  if (meterUnit && !/^(l|liter|m³|m3)$/i.test(meterUnit)) return { text, active }
  const multiplier = /^(l|liter)$/i.test(meterUnit) ? 1 : 1000
  const start = Math.max(now - (home ? c.minutes : 5) * minute, home ? 0 : changed)
  let total = 0
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1],
      b = samples[i]
    if (b.time < start || b.time > now || (!home && b.time <= changed)) continue
    total += Math.max(0, b.value - a.value) * multiplier
  }
  const unusual = home ? total >= c.liters : total > 0
  if (!Number.isFinite(rate) || (!active && unusual)) {
    text =
      samples.length < 2
        ? 'Zählerstand · ' + fmt(num(c.meter) * multiplier, 1, 'l')
        : fmt(total, 1, 'l') + ' · letzte ' + (home ? c.minutes : 5) + ' Min.'
    if (!unusual && now - samples.at(-1).time > c.minutes * minute)
      text = 'Keine aktuelle Verbrauchsmessung'
  }
  return { text, active: active || unusual }
}

export function extraNotices(m) {
  const { C, state, attr, num, name } = m,
    c = C.attention
  const mode = state(C.homeStatus),
    sleep = mode === 'Schlafen',
    vacation = mode === 'Urlaub',
    away = vacation || mode === 'Unterwegs'
  const rows = []
  const water = waterReading(m)
  if (water.active)
    rows.push({
      title: away || sleep ? 'Wasserverbrauch erkannt' : 'Wasserverbrauch ungewöhnlich',
      sub: water.text,
      severity: away ? 'red' : 'yellow',
      action: 'water',
    })
  if (!c || (!sleep && !away)) return rows
  const group = (key, ids, title, label, action, severity = 'yellow') => {
    if (ids.length)
      rows.push({ key, ids, title, sub: ids.map(name).join(' · '), label, action, severity })
  }
  const on = (id) => state(id) === 'on'
  for (const key of ['eg', 'garden']) {
    if (key === 'garden' && !sleep && !vacation) continue
    const ids = c[key].filter(on)
    group(
      key,
      ids,
      ids.length +
        ' ' +
        (ids.length === 1 ? 'Licht' : 'Lichter') +
        (key === 'eg' ? ' im EG' : ' im Garten') +
        ' an',
      'Licht ausschalten',
      'lights',
    )
  }
  const playing = c.players.filter((id) => state(id) === 'playing')
  group('music', playing, 'Musik läuft', 'Musik stoppen', 'attentionDetails:music')
  const tv = c.tv.filter((id) => ['on', 'playing', 'paused', 'idle', 'buffering'].includes(state(id)))
  if (tv.length)
    group(
      'tv',
      tv,
      'Fernseher an',
      tv.every((id) => attr(id).supported_features & 128) ? 'TV ausschalten' : null,
      'attentionDetails:tv',
    )
  else if (!c.tv.length)
    group(
      'power',
      c.switches.filter(on),
      'TV-Strom eingeschaltet',
      'TV-Strom ausschalten',
      'attentionDetails:power',
    )
  const cfg = C.routine
  if (cfg && (num(cfg.voltage) > 80 || state(cfg.timer) === 'active')) {
    const ids = [cfg.voltage, cfg.timer].filter(Boolean)
    group(
      'low',
      ids,
      'Lüftung auf hoher Stufe',
      cfg.lowButton ? 'Auf Low stellen' : null,
      'attentionDetails:low',
    )
    if (ids.length)
      rows.at(-1).sub = state(cfg.timer) === 'active' ? 'Boost aktiv' : num(cfg.voltage) + ' V'
  }
  if (away)
    group('motion', c.motion.filter(on), 'Bewegung im Haus', null, 'attentionDetails:motion', 'red')
  return rows
}

export async function resolveNotice(host, key) {
  const m = host.m,
    { S, C, attr, state } = m
  if (!S.online || S.demo || S.resolving || S.runningRoutine) return
  const row = extraNotices(m).find((x) => x.key === key && x.label)
  if (!row) return
  const call = (id, service) => host.hass.callService(id.split('.')[0], service, { entity_id: id })
  S.resolving = key
  host.queue()
  try {
    if (key === 'low') {
      const cfg = C.routine
      if (!cfg.lowButton || !S.entities[cfg.lowButton] || state(cfg.lowButton) === 'unavailable')
        throw Error()
      if (state(cfg.timer) === 'active') await call(cfg.timer, 'cancel')
      await call(cfg.lowButton, 'press')
    } else {
      const result = await Promise.allSettled(
        row.ids.map((id) =>
          call(
            id,
            key === 'music'
              ? attr(id).supported_features & 4096
                ? 'media_stop'
                : 'media_pause'
              : 'turn_off',
          ),
        ),
      )
      if (result.some((r) => r.status === 'rejected')) throw Error()
    }
    host.toast('Befehl gesendet')
  } catch {
    host.toast('Nicht alle Geräte erreichbar · Bitte prüfen')
  } finally {
    S.resolving = null
    host.queue()
  }
}
