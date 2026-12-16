import { attentionConfig } from './attention.js'
import { findHomeStatus } from './home-status.js'
import { garageConfig } from './garage.js'
import { routineConfig } from './routines.js'
import { applyProfile } from './profile.js'
import { pilot, sources } from './power.js'
import { readOps, alarmConfig, airBindings } from './alarms.js'
import base from './config.js'

export function energyConfig(prefs = {}) {
  const sources = prefs?.energy_sources || []
  const meters = [[], [], []],
    rates = { solar: [], grid: [], charge: [] }
  let battery
  for (const s of sources) {
    if (s.type === 'solar') {
      meters[0].push(s.stat_energy_from)
      if (s.stat_rate) rates.solar.push([s.stat_rate, 1])
    }
    if (s.type === 'grid') {
      meters[1].push(s.stat_energy_to, ...(s.flow_to || []).map((x) => x.stat_energy_to))
      meters[2].push(s.stat_energy_from, ...(s.flow_from || []).map((x) => x.stat_energy_from))
    }
    if (s.type === 'battery') battery ??= s.stat_soc
    if (!['grid', 'battery'].includes(s.type)) continue
    for (const entry of s.power?.length ? s.power : [s]) {
      const group = s.type === 'grid' ? rates.grid : rates.charge,
        sign = s.type === 'grid' ? 1 : -1
      const p = entry.power_config || {}
      if (p.stat_rate || (entry.stat_rate && !Object.keys(p).length))
        group.push([p.stat_rate || entry.stat_rate, sign])
      else if (p.stat_rate_inverted) group.push([p.stat_rate_inverted, -sign])
      else {
        for (const [key, factor] of [
          ['stat_rate_from', sign],
          ['stat_rate_to', -sign],
          ['stat_rate_from_grid', 1],
          ['stat_rate_from_solar', 1],
          ['stat_rate_to_grid', -1],
          ['stat_rate_to_home', -1],
        ]) {
          if (p[key]) group.push([p[key], factor])
        }
      }
    }
  }
  return { rates, battery, meterGroups: meters.map((ids) => [...new Set(ids.filter(Boolean))]) }
}
export async function discover(hass, options) {
  const ws = (type) => hass.callWS({ type })
  const [areas, devices, registry, prefs, ops] = await Promise.all([
    ws('config/area_registry/list'),
    ws('config/device_registry/list'),
    ws('config/entity_registry/list'),
    ws('energy/get_prefs').catch(() => ({})),
    readOps(hass),
  ])
  return configure(hass, options, areas, devices, registry, prefs, ops, await pilot(hass, registry))
}
export function configure(hass, o, areas, devices, registry, prefs, ops, status) {
  const states = hass.states
  const devicesById = new Map(devices.map((x) => [x.id, x]))
  const ids = registry.filter(
    (x) =>
      !x.hidden_by &&
      !x.disabled_by &&
      !devicesById.get(x.device_id)?.disabled_by &&
      !devicesById.get(x.device_id)?.hidden_by,
  )
  const area = (x) => x.area_id || devicesById.get(x.device_id)?.area_id
  const cls = (id) => states[id]?.attributes.device_class
  const find = (domain, dc) =>
    ids.map((x) => x.entity_id).filter((id) => id.startsWith(domain + '.') && (!dc || cls(id) === dc))
  const gate = garageConfig(ops?.profile, o, states)
  if (gate) {
    // A person alone has no direction. Pair only unique Proximity sensors for the selected target.
    const proximity = ids.filter((x) => x.platform === 'proximity' && x.entity_id.startsWith('sensor.'))
    gate.pairs = gate.near.flatMap((id) => {
      if (id.startsWith('proximity.')) return []
      const slug = id.split('.')[1]
      const rows = proximity.filter((x) =>
        ('_' + x.entity_id.slice(7) + '_').includes('_' + slug + '_'),
      )
      const distances = rows.filter((x) => cls(x.entity_id) === 'distance')
      const directions = rows.filter((x) => /direction|richtung/.test(x.entity_id))
      return distances.length === 1 && directions.length === 1
        ? [[distances[0].entity_id, directions[0].entity_id]]
        : []
    })
  }
  const reserved = new Set([...find('cover', 'garage'), gate?.cover, gate?.relay].filter(Boolean))
  const watched = [
    ...(o.doors ?? find('binary_sensor', 'door')),
    ...(o.garages ?? find('binary_sensor', 'garage_door')),
  ]
  const windows = o.windows ?? find('binary_sensor', 'window')
  const chosen = o.areas?.length
    ? o.areas.map((id) => areas.find((a) => a.area_id === id)).filter(Boolean)
    : areas
  const floors = [...new Set(chosen.map((a) => a.floor_id || ''))]
  const rooms = chosen.map((a) => {
    const local = ids
      .filter((x) => area(x) === a.area_id && !reserved.has(x.entity_id))
      .map((x) => x.entity_id)
    const of = (d) => local.filter((id) => id.startsWith(d + '.'))
    const sensor = (dc) => of('sensor').find((id) => cls(id) === dc)
    const floor = floors.indexOf(a.floor_id || '')
    const onFloor = chosen.filter((b) => b.floor_id === a.floor_id),
      index = onFloor.indexOf(a),
      rows = Math.ceil(onFloor.length / 2)
    return {
      id: a.area_id,
      name: a.name,
      floor,
      box: [(index % 2) * 50, (Math.floor(index / 2) * 100) / rows, 50, 100 / rows],
      temp: sensor('temperature'),
      humidity: sensor('humidity'),
      co2: sensor('carbon_dioxide'),
      lights: of('light'),
      cover: of('cover')[0],
      climate: of('climate')[0],
      contacts: local.filter((id) => windows.includes(id) || watched.includes(id)),
      extras: local
        .filter(
          (id) =>
            id.startsWith('switch.') ||
            (id.startsWith('fan.') && (!o.fan || o.fan === id)) ||
            (id.startsWith('media_player.') && (!o.sonos?.length || o.sonos.includes(id))),
        )
        .concat(of('cover').slice(1), of('climate').slice(1)),
    }
  })
  const unassigned = [o.fan, ...(o.sonos || [])].filter(
    (id) => id && !rooms.some((r) => r.extras.includes(id)),
  )
  if (rooms.length) rooms[0].extras.push(...unassigned)
  const { rates, battery, meterGroups } = energyConfig(prefs)
  const sceneIds = o.scenes?.length ? o.scenes : find('scene').slice(0, 4)
  const person = Object.keys(states).find(
    (id) => id.startsWith('person.') && hass.user?.id && states[id].attributes.user_id === hass.user.id,
  )
  const config = {
    ...base,
    ...o,
    homeStatus: findHomeStatus(states),
    ops: {
      ...alarmConfig(states, o, ops),
      air: airBindings(ops?.air, states, areas, devicesById, registry),
    },
    rooms,
    person,
    watched,
    windows,
    door: watched[0],
    garage: null,
    locks: o.locks ?? find('lock'),
    alarm: o.alarm || find('alarm_control_panel')[0],
    scenes: Object.fromEntries(sceneIds.map((id, i) => [i, id])),
    names: {},
    colors: {},
    hall: o.hall || find('light').find((id) => /flur|hallway/.test(id)),
    fan: o.fan || find('fan')[0],
    weather: o.weather || find('weather')[0],
    car: o.car,
    ev: o.ev,
    water: o.water,
    timer: o.timer,
    next: o.next,
    circuits: o.circuits || [],
    meters: meterGroups.flat(),
    meterGroups,
    rates,
    battery: battery || o.battery,
    charge: o.charge || '@charge',
    grid: o.grid || '@grid',
    solar: o.solar || '@solar',
    house: o.house || '@house',
  }
  applyProfile(config, ops?.profile, o, ids, area, states)
  config.attention = attentionConfig(config, ops?.profile, chosen, ids, area, states)
  config.gate = gate
  for (const r of config.rooms) {
    if (reserved.has(r.cover)) r.cover = null
    r.extras = r.extras.filter((id) => !reserved.has(id))
    r.lights = r.lights.filter((id) => !reserved.has(id))
  }
  if (gate)
    config.scenes = Object.fromEntries(
      Object.entries(config.scenes).filter(
        ([, id]) =>
          !/(garage|garagentor)/i.test(id + ' ' + (states[id]?.attributes?.friendly_name || '')) &&
          !states[id]?.attributes?.entity_id?.some?.((key) => reserved.has(key)),
      ),
    )
  config.routine = routineConfig(config, ops?.profile, areas, hass.config?.time_zone, states)
  return sources(config, ops?.profile, o, status)
}
export async function loadPlan(file, rooms) {
  if (!file) return
  const path = file
    .replace(/^\/config\/www\//, '')
    .split('/')
    .map(encodeURIComponent)
    .join('/')
  const response = await fetch('/local/' + path, { credentials: 'same-origin' })
  if (!response.ok) throw Error('SVG')
  const xml = new DOMParser().parseFromString(await response.text(), 'image/svg+xml')
  const view = xml.documentElement.getAttribute('viewBox')?.trim().split(/[ ,]+/).map(Number)
  if (view?.length !== 4 || !view.every(Number.isFinite) || view[2] <= 0 || view[3] <= 0)
    throw Error('viewBox')
  const plans = {}
  // Rebuild geometry only. Never insert untrusted SVG markup, scripts, links or CSS.
  for (const room of rooms) {
    const node = xml.getElementById(room.id)
    if (!node) continue
    let d = node.getAttribute('d')
    if (node.localName === 'rect') {
      const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((k) => Number(node.getAttribute(k)))
      d = 'M' + x + ' ' + y + 'h' + w + 'v' + h + 'h-' + w + 'Z'
    }
    if (node.localName === 'polygon') d = 'M' + node.getAttribute('points') + 'Z'
    if (d && /^[MLHVCSQTAZ0-9e., +\-\s]+$/i.test(d)) plans[room.id] = d
  }
  if (!Object.keys(plans).length) throw Error('SVG IDs')
  return { view, plans }
}
export function observe(hass, onChange) {
  let active = true,
    timer
  const stops = ['area', 'entity', 'device'].map((type) =>
    hass.connection
      .subscribeEvents(() => {
        if (active) {
          clearTimeout(timer)
          timer = setTimeout(onChange, 400)
        }
      }, type + '_registry_updated')
      .catch(() => null),
  )
  return () => {
    active = false
    clearTimeout(timer)
    for (const stop of stops) stop.then((fn) => fn?.())
  }
}
