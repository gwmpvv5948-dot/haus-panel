export const colors = ['#5ED3A8', '#E8C547', '#F0955A', '#E4685C', '#A77BE0']
export const labels = ['Gut', 'Mäßig', 'Erhöht', 'Schlecht', 'Kritisch']
export const names = { co2: 'CO₂', pm25: 'PM2.5', pm10: 'PM10', voc: 'VOC-Index' }
export const units = { co2: 'ppm', pm25: 'µg/m³', pm10: 'µg/m³', voc: '' }
export const keys = Object.keys(names)
// HAUS-OPS includes each limit in the lower stage. Local values also cover a missing config file.
export const co2Warning = 2500
const opsDefaults = {
  co2: [400, 800, 1000, co2Warning, 3000, 5000],
  pm25: [0, 25, 50, 75, 100, 120],
  pm10: [0, 20, 40, 50, 100, 150],
  voc: [0, 150, 250, 350, 450, 500],
}
const defaults = {
  co2: [400, 800, 1000, co2Warning, 3000, 5000],
  pm25: [0, 10, 25, 50, 75, 150],
  pm10: [0, 20, 45, 90, 150, 300],
  voc: [0, 100, 150, 250, 400, 500],
}
const valid = (a, n) =>
  Array.isArray(a) &&
  a.length === n &&
  a.every((v, i) => Number.isFinite(v) && v >= 0 && (!i || v > a[i - 1]))
export function scale(o = {}) {
  const limits =
    valid(o.levels, 4) && o.levels[0] > 0 && o.levels[3] < 250 ? o.levels : [50, 100, 150, 200]
  const points = Object.fromEntries(keys.map((k) => [k, valid(o[k], 6) ? o[k] : defaults[k]]))
  // Hüttchen uses its own CO₂ warning boundary even with an older OPS profile.
  points.co2 = points.co2[2] < co2Warning && points.co2[5] > 3000
    ? [...points.co2.slice(0, 3), co2Warning, 3000, points.co2[5]] : defaults.co2
  return {
    limits,
    points,
    stage: (n) => limits.filter((x) => (o.ops ? n > x : n >= x)).length,
    score(k, v) {
      const a = points[k],
        b = [0, ...limits, 250]
      // OPS reserves index 200 for noncritical readings of other pollutants.
      if (o.ops && k === 'co2' && v >= a[4])
        return Math.max(limits[3] + 1, Math.min(250, limits[3] + (v-a[4])/(a[5]-a[4])*(250-limits[3])))
      if (o.ops && k === 'co2' && v >= co2Warning) b[3] += Math.min(1, (b[4]-b[3])/2)
      if (v <= a[0]) return 0
      const i = a.findIndex((x) => x > v)
      return i < 0 ? 250 : b[i - 1] + ((v - a[i - 1]) / (a[i] - a[i - 1])) * (b[i] - b[i - 1])
    },
  }
}
const norm = (v) =>
  String(v || '')
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ü/g, 'ue')
    .replace(/ö/g, 'oe')
    .replace(/[^a-z0-9]/g, '')
export function configureAir(c, ops = {}, local = {}, registry = [], states = {}, own) {
  const opts = { ...local?.air, ...c.air_options }
  const blocked = new Set(
    registry
      .filter((x) => x.entity_category === 'diagnostic' || x.hidden_by || x.disabled_by)
      .map((x) => x.entity_id),
  )
  const sensor = (...ids) => ids.find((id) => /^sensor\.[a-z0-9_]+$/.test(id) && !blocked.has(id))
  const title = (id) =>
    (id + ' ' + (states[id]?.attributes?.friendly_name || '')).toLowerCase().replaceAll('ß', 'ss')
  const us = (id) => /us[ _-]?aqi|aqi[ _-]?us/.test(title(id))
  const candidates = registry
    .map((x) => x.entity_id)
    .filter(
      (id) =>
        sensor(id) &&
        (states[id]?.attributes?.device_class === 'aqi' || /aqi|luftqualitätsindex/.test(title(id))),
    )
  const outdoors = candidates.filter((id) => /outdoor|aussen|waqi|open[ _-]meteo/.test(title(id)))
  const only = (list) => (list.length === 1 ? list[0] : undefined)
  const outside = sensor(
    c.air_outdoor,
    opts.outdoor,
    ops.outdoor,
    only(outdoors.filter(us)),
    only(outdoors),
    only(candidates),
  )
  const useOps = !!(ops.thresholds || ops.rooms)
  const outdoorScale = opts.outdoorScale || ops.outdoorScale || (us(outside) ? 'us' : 'eu')
  const air = (c.air = {
    ...scale({
      ...(useOps ? opsDefaults : {}),
      ...ops.thresholds,
      ...opts.points,
      levels: opts.levels,
      ops: useOps,
    }),
    rooms: [],
    index: sensor(c.air_index, opts.index),
    outside,
    outdoorScale,
    temp: sensor(c.air_temperature, opts.temperature),
    recommend: c.air_recommend ?? opts.recommend ?? true,
    notify: c.air_notify ?? opts.notify ?? true,
    maximum: opts.source !== 'lead',
  })
  const inventory = new Map((c.airInventory || []).map((r) => [r.id, r]))
  for (const row of c.rooms) {
    const r = inventory.get(row.id)
    inventory.set(row.id, {
      ...r,
      ...row,
      ...Object.fromEntries([...keys, 'temp', 'humidity'].map((k) => [k, row[k] || r?.[k]])),
    })
  }
  const rooms = [...inventory.values()].filter(
    (r) => !r.outside && !/^(garten|aussen|terrasse|balkon|garage)$/.test(norm(r.name)),
  )
  const used = new Set()
  function add(name, group, source = {}) {
    const r = group[0],
      row = {
        name,
        id: r?.id || norm(name),
        aliases: group.map((x) => x.id),
        contacts: group.flatMap((x) => x.contacts || []),
        fan: group.flatMap((x) => x.extras || []).find((id) => id.startsWith('fan.')),
      }
    for (const k of [...keys, 'temp', 'humidity']) {
      const mapped = local?.roomSensors?.[row.id]?.[k]
      row[k] = sensor(
        source[k === 'temp' ? 'temperature' : k],
        source[k],
        mapped,
        ...((c.ops?.air || []).find((b) => b.room === name && b.key === k)?.sensors || []),
        ...group.map((x) => x[k]),
      )
      if (row[k] === outside) row[k] = undefined
      // A concentration in ppb or µg/m³ is not a VOC index.
      if (
        k === 'voc' &&
        row[k] &&
        !['', 'index'].includes(
          String(states[row[k]]?.attributes?.unit_of_measurement || '').toLowerCase(),
        )
      )
        row[k] = undefined
    }
    if (/^climate\.[a-z0-9_]+$/.test(source.temperature) && !blocked.has(source.temperature))
      row.temp = source.temperature
    if (
      !row.id ||
      ![...keys, 'temp', 'humidity'].some((k) => row[k]) ||
      air.rooms.some((x) => x.id === row.id)
    )
      return
    air.rooms.push(row)
    for (const x of group) used.add(x)
  }
  for (const def of ops.rooms || []) {
    if (!def?.name) continue
    const aliases = [
      def.name,
      ...(def.areas || []),
      ...def.name.split('&').map((x) => (x.trim() === 'Wohn-' ? 'Wohnzimmer' : x)),
    ].map(norm)
    const group = rooms.filter((r) => aliases.includes(norm(r.name)) || aliases.includes(norm(r.id)))
    const source = { ...def, ...ops.roomSensors?.[def.name] }
    if (group.length || keys.some((k) => states[source[k]])) add(def.name, group, source)
  }
  for (const r of rooms)
    if (!used.has(r) && (!ops.rooms?.length || c.air_rooms?.includes(r.id)))
      add(r.name, [r], ops.roomSensors?.[r.name])
  const order = c.air_rooms?.length ? c.air_rooms : opts.rooms
  if (Array.isArray(order) && order.length)
    air.rooms = [
      ...new Set(
        order
          .map((id) => air.rooms.find((r) => r.aliases.includes(id) || r.id === id || r.name === id))
          .filter(Boolean),
      ),
    ]
  if (own && !air.rooms.some(r => r.id === own)) {
    const room = inventory.get(own)
    if (room) add(room.name, [room], ops.roomSensors?.[room.name])
    if (!air.rooms.some(r => r.id === own))
      air.rooms.push({id:own, name:room?.name || own, aliases:[own], contacts:[]})
  }
  air.ids = [
    air.index,
    air.outside,
    air.temp,
    ...air.rooms.flatMap((r) => [...keys, 'temp', 'humidity'].map((k) => r[k])),
  ].filter(Boolean)
}
export function quality(air, read) {
  const rooms = air.rooms
    .map((r) => {
      const metrics = keys
        .flatMap((key) => {
          const id = r[key],
            value = id ? read(id) : NaN
          return Number.isFinite(value) && value >= 0
            ? [{ key, value, id, index: air.score(key, value) }]
            : []
        })
        .sort((a, b) => b.index - a.index)
      return { ...r, metrics, lead: metrics[0], index: metrics[0]?.index }
    })
    .sort((a, b) => (b.index ?? -1) - (a.index ?? -1))
  const lead = rooms[0]?.lead,
    provided = air.index ? read(air.index) : null
  const index = Number.isFinite(provided) && provided >= 0 ? provided : lead?.index
  // A shared index may still use the old CO₂ scale. Use measured ppm for the warning.
  const level = air.stage(lead?.key === 'co2' ? lead.index : index)
  const outside = air.outside ? read(air.outside) : NaN
  const rating = outdoorRating(outside, air.outdoorScale)
  const advice =
    air.recommend && Number.isFinite(index) && Number.isFinite(outside) && outside >= 0
      ? rating.level >= 2 || (outside >= 50 && outside > index)
        ? 'close'
        : (lead?.key === 'co2' ? level >= 3 : index >= air.limits[1]) && outside < 50 && rating.level <= 1
          ? 'open'
          : ''
      : ''
  return { rooms, index, level, lead, outside, advice, rating }
}
export function outdoorRating(value, scale = 'us') {
  const eu = scale === 'eu'
  const limits = eu ? [20, 40, 60, 80, 100] : [50, 100, 150, 200, 300]
  const levels = eu
    ? ['Gut', 'Ausreichend', 'Mäßig', 'Schlecht', 'Sehr schlecht', 'Extrem schlecht']
    : ['Gut', 'Mäßig', 'Ungesund für empfindliche Gruppen', 'Ungesund', 'Sehr ungesund', 'Gefährlich']
  const level = limits.filter((n) => (eu ? value : Math.round(value)) > n).length
  return { level, label: levels[level] }
}
export function airRoomScope(c) {
  const own = c.child?.own
  if (own && !c.air?.rooms.some(r => r.id === own && keys.some(k => r[k])))
    return undefined
  return own
}

export function airNow(m, roomId) {
  const air = m.C.air
  const scope = roomId ? {...air, rooms: air.rooms.filter(r => r.id === roomId), index: null} : air
  return quality(scope, (id) => (m.missing(id) || m.state(id) === '' ? NaN : m.num(id)))
}
export function demoAir(c, put) {
  const rooms = [
    ['Arbeitszimmer', 1583, 21.7, 35, 127],
    ['Wohn- & Esszimmer', 1298, 21.2, 53],
    ['Küche', 1298, 22.3, 58],
    ['Ben', 1205, 19.8, 58],
    ['Schlafzimmer', 1103, 20.8, 54],
    ['Bad', null, 19.8, 56, 100],
    ['Mia', null, 21.8],
  ].map(([name, co2, temp, humidity, voc], i) => {
    const id = ['arbeitszimmer', 'wohnzimmer', 'kueche', 'ben', 'schlafzimmer', 'bad', 'mia'][i]
    const room = { name, id, aliases: i === 1 ? [id, 'esszimmer'] : [id], contacts: [] }
    for (const [k, v] of Object.entries({ co2, temp, humidity, voc, pm25: i === 0 ? 4 : null }))
      if (v != null) put((room[k] = 'sensor.demo_' + id + '_' + k), v)
    return room
  })
  c.air = {
    ...scale({ ...opsDefaults, ops: true }),
    outdoorScale: 'us',
    rooms,
    notify: true,
    recommend: true,
    index: 'sensor.demo_index',
    outside: 'sensor.demo_out',
    temp: 'sensor.demo_temp',
  }
  put(c.air.index, 165)
  put(c.air.outside, 34)
  put(c.air.temp, 4.9)
}
