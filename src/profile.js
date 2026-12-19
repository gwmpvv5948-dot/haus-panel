const list = (a) => (Array.isArray(a) ? a : [])
const valid = (id, domains) =>
  typeof id === 'string' && /^[a-z_]+\.[a-z0-9_]+$/.test(id) && domains.includes(id.split('.')[0])
const key = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')

export function applyProfile(c, p, o, ids, area, states) {
  if (!p) return c
  const access = list(p.access)
  const entries = (a, d) => list(a).filter((x) => valid(x?.entity, d))
  const unique = (a) => [...new Set(a)]
  const contacts = unique(entries(access, ['binary_sensor']).map((x) => x.entity))
  if (contacts.length) {
    const window = (id) =>
      states[id]?.attributes?.device_class === 'window' ||
      /fenster|window/i.test(access.find((x) => x.entity === id)?.name)
    c.windows = o.windows ?? contacts.filter(window)
    c.watched = unique([
      ...contacts.filter(id=>['opening','lock'].includes(states[id]?.attributes?.device_class)),
      ...(o.doors ??
        contacts.filter((id) => !window(id) && states[id]?.attributes?.device_class !== 'garage_door')),
      ...(o.garages ?? contacts.filter((id) => states[id]?.attributes?.device_class === 'garage_door')),
    ])
    c.door =
      c.watched.find((id) =>
        /haustür|haustuer|front door/i.test(access.find((x) => x.entity === id)?.name),
      ) || c.watched[0]
  }
  if (access.length) c.locks = o.locks ?? unique(entries(access, ['lock']).map((x) => x.entity))
  for (const x of entries(
    [...access, ...list(p.blinds), ...list(p.switches)],
    ['binary_sensor', 'lock', 'cover', 'switch'],
  ))
    if (typeof x.name === 'string') c.names[x.entity] = x.name
  const scenes = unique(
    Object.values(p.light_scenes || {}).filter((id) => valid(id, ['scene']) && states[id]),
  )
  if (!o.scenes?.length && scenes.length) c.scenes = Object.fromEntries(scenes.map((id, i) => [i, id]))
  if (!o.timer && valid(p.timer, ['timer'])) c.timer = p.timer
  if (!o.weather && valid(p.weather_entity, ['weather'])) c.weather = p.weather_entity
  if (!o.water && valid(p.water?.flow, ['sensor'])) c.water = p.water.flow
  const selected = unique(
    list(p.lights).filter(
      (id) => valid(id, ['light', 'switch']) && !list(p.light_exclude).includes(id),
    ),
  )
  if (!p.light_selection_saved && !selected.length) return c
  const rooms = c.rooms
  const named = (n) => rooms.find((r) => key(r.name) === key(n) || key(r.id) === key(n))
  const match = (n) => {
    const token = key(n)
    if (!token) return
    const candidates = rooms.filter((r) => {
      const a = key(r.name)
      return [a.slice(0, 2), a.endsWith('zimmer') ? a[0] + 'z' : '', a.replace(/zimmer$/, '')].includes(
        token,
      )
    })
    return (
      named(n) ||
      (token === 'wohnen' && named('wohnzimmer')) ||
      (candidates.length === 1 ? candidates[0] : undefined)
    )
  }
  const areas = new Map(ids.map((x) => [x.entity_id, area(x)]))
  const prefix = (id) => match(id?.split('.')[1]?.split('_')[0])
  const local = (id) => rooms.find((r) => r.id === areas.get(id))
  const extra = (name = 'Weitere') => {
    if (o.areas?.length) return
    const r = { id: 'ops_' + key(name), name, floor: 0, lights: [], extras: [], contacts: [] }
    rooms.push(r)
    return r
  }
  const place = (id, n) =>
    named(n) || local(id) || prefix(id) || (!areas.get(id) && (named('Weitere') || extra()))
  for (const r of rooms) {
    r.lights = []
    r.extras = []
    r.contacts = []
    r.cover = r.climate = r.temp = r.humidity = r.co2 = undefined
  }
  for (const x of entries(p.climate, ['sensor'])) {
    const r = named(x.name) || local(x.entity) || (x.name && extra(x.name))
    if (r) r.temp = x.entity
  }
  const mappedRooms = new Map()
  for (const [name, s] of Object.entries(p.air_quality?.roomSensors || {})) {
    for (const n of name.split(/\s*&\s*/)) {
      const r = match(n.replace(/-$/, '') === 'Wohn' ? 'Wohnzimmer' : n)
      if (!r) continue
      for (const [k, field] of [
        ['temperature', 'temp'],
        ['humidity', 'humidity'],
        ['co2', 'co2'],
      ]) {
        const id = s?.[k]
        if (!valid(id, ['sensor'])) continue
        r[field] ??= id
        if (!mappedRooms.has(id)) mappedRooms.set(id, new Set())
        mappedRooms.get(id).add(r)
      }
    }
  }
  c.airSources = {}
  for (const r of rooms) {
    for (const id of [r.temp, r.humidity, r.co2].filter(Boolean)) {
      // A Netatmo station prefix can differ from the module's actual room.
      // Keep the existing source lookup for shared readings.
      const assigned = mappedRooms.get(id)
      const owner = assigned?.size === 1 ? assigned.values().next().value : prefix(id) || local(id)
      if (owner) c.airSources[id] = owner.name
    }
  }
  for (const id of selected) place(id)?.lights.push(id)
  c.hall = o.hall || selected.find((id) => /flur|hallway/.test(id))
  for (const id of [...c.windows, ...c.watched]) {
    const r = local(id) || prefix(id) || match(c.names[id]?.split(' ')[0])
    r?.contacts.push(id)
  }
  for (const { entity: id, name } of entries(p.blinds, ['cover'])) {
    const r = local(id) || prefix(id) || match(name) || place(id)
    if (r && !r.cover) r.cover = id
    else if (r && r.cover !== id) r.extras.push(id)
  }
  const thermostats = entries(p.thermostats, ['climate'])
  for (const { name, entity: id } of thermostats) {
    const r = named(name) || local(id)
    if (!r || (thermostats.filter((x) => x.entity === id).length > 1 && prefix(id) !== r)) continue
    r.climate = id
  }
  // Only use a unique virtual thermostat with an unambiguous room prefix.
  for (const r of rooms) {
    const candidates = ids
      .map((x) => x.entity_id)
      .filter(
        (id) =>
          /^climate\..+_vtherm$/.test(id) &&
          states[id] &&
          prefix(id) === r &&
          !rooms.some((other) => other.climate === id),
      )
    if (!r.climate && candidates.length === 1) r.climate = candidates[0]
  }
  for (const { entity: id } of entries(p.switches, ['switch']))
    if (!selected.includes(id)) place(id)?.extras.push(id)
  for (const [n, id] of o.sonos?.length ? o.sonos.map((id) => ['', id]) : Object.entries(p.music || {}))
    if (valid(id, ['media_player'])) place(id, n)?.extras.push(id)
  c.fan = o.fan || (valid(p.vent?.fan, ['fan']) ? p.vent.fan : c.fan)
  if (c.fan) place(c.fan)?.extras.push(c.fan)
  c.rooms = rooms.filter(
    (r) =>
      r.temp ||
      r.co2 ||
      r.humidity ||
      r.contacts.length ||
      r.lights.length ||
      r.cover ||
      r.climate ||
      r.extras.length,
  )
  if (!c.rooms.length) c.rooms = rooms.slice(0, 1)
  const floors = unique(c.rooms.map((r) => r.floor))
  const groups = floors.map((f) => c.rooms.filter((r) => r.floor === f))
  groups.forEach((g, f) =>
    g.forEach((r, i) => {
      r.floor = f
      r.extras = unique(r.extras)
      const h = 100 / Math.ceil(g.length / 2)
      r.box = [(i % 2) * 50, Math.floor(i / 2) * h, 50, h]
    }),
  )
  c.curated = true
  return c
}
