import { applyLayout } from './light-layout.js'
import { pvIds } from './pv.js'
import {boundedRead} from './startup.js'
import { linkMusic } from './music-library.js'
import {fleet} from './fleet.js'
import { setupLights } from './light-sheet.js'
import { bindLivingRoom } from './speaker-start.js'
import { players } from './media.js'
import { configureAir } from './air.js'
import { findAC } from './ac.js'
import { attentionConfig } from './attention.js'
import { findHomeStatus } from './home-status.js'
import { garageConfig } from './garage.js'
import { routineConfig } from './routines.js'
import { applyProfile } from './profile.js'
import { pilot, sources } from './power.js'
import { readOps, alarmConfig, airBindings } from './alarms.js'
import { configureVent } from './ventilation.js'
import { household, configureHousehold } from './household.js'
import base from './config.js'

export function energyConfig(prefs = {}) {
  const sources = prefs?.energy_sources || []
  const meters = [[], [], []],
    rates = { solar: [], grid: [], charge: [] }
  const batteryMeters = [[], []]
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
    if (s.type === 'battery') {
      battery ??= s.stat_soc
      batteryMeters[0].push(s.stat_energy_to)
      batteryMeters[1].push(s.stat_energy_from)
    }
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
  const unique = ids => [...new Set(ids.filter(Boolean))]
  return { rates, battery, meterGroups: meters.map(unique), batteryMeters: batteryMeters.map(unique) }
}
import { childRoom, restrictRooms } from './child-access.js'
export async function discover(hass, options, onProfile) {
  const opsRequest = readOps(hass,onProfile)
  const ws = (type) => hass.callWS({ type })
  const entities = ws('config/entity_registry/list')
  const [areas, devices, registry, prefs, ops, local, memory, status, floors, layout] = await Promise.all([
    ws('config/area_registry/list'),
    ws('config/device_registry/list'),
    entities,
    boundedRead(ws('energy/get_prefs').catch(() => ({})), 2500, {}),
    opsRequest,
    options.household ?? household(),
    boundedRead(ws('haus_panel/ac_memory').catch(() => ({})), 2500, {}),
    boundedRead(hass.panels?.['solar-pilot']?.config?.entry_id
      ? pilot(hass, [])
      : entities.then(rows => pilot(hass, rows)), 3000, null),
    boundedRead(ws('config/floor_registry/list').catch(() => []), 2500, []),
    boundedRead(ws('haus_panel/light_layout').catch(() => null), 2500, null),
  ])
  const config = configure(
    hass,
    options,
    areas,
    devices,
    registry,
    prefs,
    ops,
    status,
  )
  config.startCounts = { rooms: areas.length, devices: devices.filter(d => !d.disabled_by).length }
  config.radioShortcut = ops?.profile?.music?.radio
  configureHousehold(config, local)
  setupLights(config, registry, devices, areas, floors || [], hass.states)
  applyLayout(config,layout)
  config.personalMusic = true
  config.musicUser = hass.user?.id
  config.nativeSpotify = local?.nativeSpotify
  config.volumeLimits = local?.volumeLimits
  config.players = players(config.rooms, registry, hass.states, options.sonos, local?.onlineSpeakers, local?.speakerActivities)
  linkMusic(config.players, registry, devices, local?.musicPlayers)
  bindLivingRoom(config.players, hass.states)
  configureAir(config, ops?.air, local, registry, hass.states, childRoom(hass, config.childRooms))
  configureVent(config, local, hass.states)
  findAC(config, hass.states, registry, devices, local, memory)
  return restrictRooms(config, hass, areas, devices, registry)
}
export function configure(hass, o, areas, devices, registry, prefs, ops, status) {
  const states = hass.states
  const devicesById = new Map(devices.map((x) => [x.id, x]))
  const ids = registry.filter(
    (x) =>
      x.platform !== 'music_assistant' &&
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
  if (gate) gate.zone = hass.config?.time_zone
  const reserved = new Set([...find('cover', 'garage'), gate?.cover, gate?.relay].filter(Boolean))
  const vehicles=new Set(ids.filter(x=>/tesla|vehicle|bmw|volkswagen|automotive|mercedes|kia_uvo|fordpass|volvo/i.test(x.platform||'')||/^(car|vehicle|tesla)_/.test(x.entity_id.split('.')[1])).map(x=>x.entity_id))
  const watched = [
    ...find('binary_sensor','opening'),...find('binary_sensor','lock'),
    ...(o.doors ?? find('binary_sensor', 'door')),
    ...(o.garages ?? find('binary_sensor', 'garage_door')),
  ].filter(id=>!vehicles.has(id))
  const windows = (o.windows ?? find('binary_sensor', 'window')).filter(id=>!vehicles.has(id))
  const chosen = o.areas?.length
    ? o.areas.map((id) => areas.find((a) => a.area_id === id)).filter(Boolean)
    : areas
  const floors = [...new Set(chosen.map((a) => a.floor_id || ''))]
  const soundSettings = new Set(ids.filter(e => e.platform === 'sonos' && e.entity_category === 'config').map(e => e.entity_id))
  const rooms = chosen.map((a) => {
    const local = ids
      .filter((x) => area(x) === a.area_id && !vehicles.has(x.entity_id) && !reserved.has(x.entity_id))
      .map((x) => x.entity_id)
    const of = (d) => local.filter((id) => id.startsWith(d + '.'))
    const sensors = ids.filter(x => area(x) === a.area_id && !vehicles.has(x.entity_id) && x.entity_category !== 'diagnostic' &&
      x.entity_id.startsWith('sensor.')).map(x => x.entity_id)
    const sensor = (dc) => sensors.find(id => cls(id) === dc)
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
      co2: sensor('carbon_dioxide') || sensors.find(id => /co2/i.test(id) && states[id]?.attributes.unit_of_measurement === 'ppm'),
      pm25: sensor('pm25'),
      pm10: sensor('pm10'),
      voc: sensor('voc_index') || sensors.find(id => /voc_index/i.test(id)) ||
        sensor('volatile_organic_compounds') || sensor('volatile_organic_compounds_parts') ||
        sensors.find(id => /voc/i.test(id + ' ' + states[id]?.attributes.friendly_name)),
      lights: of('light'),
      cover: of('cover')[0],
      climate: of('climate')[0],
      contacts: local.filter((id) => windows.includes(id) || watched.includes(id)),
      extras: local
        .filter(
          (id) =>
            (id.startsWith('switch.') && !soundSettings.has(id)) ||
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
  const { rates, battery, meterGroups, batteryMeters } = energyConfig(prefs)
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
    securityZone:hass.config?.time_zone,
    locks: (o.locks ?? find('lock')).filter(id=>!vehicles.has(id)),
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
    circuits: o.circuits ?? [...new Set(Object.values(ops?.profile?.circuits?.power || {})
      .filter(id => /^sensor\.[a-z0-9_]+$/.test(id)))],
    meters: meterGroups.flat(),
    batteryMeters,
    meterGroups,
    rates,
    battery: battery || o.battery,
    charge: o.charge || '@charge',
    grid: o.grid || '@grid',
    solar: o.solar || '@solar',
    house: o.house || '@house',
  }
  config.fleet = fleet(ids,devices,states,o)
  const airInventory = rooms.map(r => ({...r}))
  applyProfile(config, ops?.profile, o, ids, area, states)
  for(const key of ['locks','watched','windows'])config[key]=config[key].filter(id=>!vehicles.has(id))

  config.airInventory = airInventory
  config.attention = attentionConfig(config, ops?.profile, chosen, ids, area, states)
  config.lightExclusions = new Set([...reserved, ...vehicles])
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
  // Puls uses the combined lighting and streaming script when installed.
  const film = 'script.wohnzimmer_film'
  if (states[film] && !config.child) {
    const ids = Object.values(config.scenes).map(id =>
      id === 'scene.kino' || id === 'scene.film' ? film : id,
    )
    config.scenes = Object.fromEntries([...new Set([...ids, film])].entries())
  }
  config.routineAdmin = hass.user?.is_admin === true
  config.routine = routineConfig(config, ops?.profile, areas, hass.config?.time_zone, states)
  config.pvIds = pvIds(status, states)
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
export function observe(hass, onChange, onLayout) {
  let active = true,
    timer
  const stops = ['area', 'entity', 'device', 'floor'].map((type) =>
    hass.connection
      .subscribeEvents(() => {
        if (active) {
          clearTimeout(timer)
          timer = setTimeout(onChange, 400)
        }
      }, type + '_registry_updated')
      .catch(() => null),
  )
  if (onLayout) stops.push(hass.connection.subscribeEvents(() => {
    if (active) onLayout()
  }, 'haus_panel_light_layout_changed').catch(()=>null))
  return () => {
    active = false
    clearTimeout(timer)
    for (const stop of stops) stop.then((fn) => fn?.())
  }
}
