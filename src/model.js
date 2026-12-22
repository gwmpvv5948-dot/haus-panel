import { sharedRoutines } from './routines.js'
import { waterIds } from './water.js'
import { reading } from './power.js'
export function model(C, initial = {}) {
  // Keep the full inventory for climate readings, alerts and routines.
  const priority = ['wohnzimmer', 'esszimmer', 'küche']
  const label = (r) => r.name.trim().toLowerCase()
  const rank = (r) => {
    if (C.child && r.id === C.child.own) return -1
    const index = priority.indexOf(label(r))
    return index < 0 ? priority.length : index
  }
  const roomOrder = C.rooms.filter((r) => label(r) !== 'bad').sort((a, b) => rank(a) - rank(b))
  const devices = (r) => [...r.lights, r.cover, r.climate, ...r.extras].filter(Boolean)
  const lights = [...new Set([...C.rooms.flatMap((r) => r.lights), C.hall].filter(Boolean))]
  const contacts = [
    ...new Set(
      [
        ...(C.windows || C.rooms.flatMap((r) => r.contacts)),
        ...(C.watched || [C.door, C.garage]),
      ].filter(Boolean),
    ),
  ]
  const all = [
    ...new Set(
      [...C.rooms.flatMap(devices), ...lights, ...C.locks, ...contacts, C.alarm].filter(Boolean),
    ),
  ]
  const S = Object.assign(initial, {
    entities: {},
    draft: {},
    online: false,
    page: 'puls',
    room: roomOrder[0],
    years: {},
    arrival: '',
    last: {},
    demo: false,
  })
  const rawEntity = (id) => S.draft[id] ?? S.entities[id] ?? {}
  // A switched Sonos can still be playing through MA while native discovery is down.
  const playbackId = (id) => {
    const player = C.players?.[id]
    const alternate = player?.music?.entity
    if (!player?.wakeActivity || !alternate) return id
    const native = rawEntity(id).state
    if (native && !['unavailable', 'unknown', 'off'].includes(native)) return id
    return ['playing', 'buffering', 'paused'].includes(rawEntity(alternate).state) ? alternate : id
  }
  const entity = (id) => rawEntity(playbackId(id))
  const state = (id) => entity(id).state
  const attr = (id) => entity(id).attributes ?? {}
  const missing = (id) => !state(id) || ['unavailable', 'unknown'].includes(state(id))
  const num = (id) =>
    C.live && id && (id === C.car || id === C.battery) && C.live.ids[id === C.car ? 'car' : 'battery']
      ? reading(C.live, entity, id === C.car ? 'car' : 'battery')
      : Number(state(id))
  const raw = (id) => num(id) * (attr(id).unit_of_measurement === 'kW' ? 1000 : 1)
  const watts = (id) => {
    if (C.live && id) {
      const k = ['house', 'solar', 'grid', 'charge', 'ev'].find((k) => C[k] === id)
      if (
        k &&
        (C.live.ids[k] ||
          (k === 'house' && C.live.entry) ||
          (k === 'solar' && (C.live.ids.roof || C.live.ids.east)))
      )
        return reading(C.live, entity, k)
    }
    if (id === C.house && id === '@house') {
      const a = watts(C.solar),
        b = watts(C.grid),
        c = watts(C.charge)
      return Number.isFinite(b) ? b + (a || 0) - (c || 0) : NaN
    }
    const key = id === C.grid ? 'grid' : id === C.charge ? 'charge' : id === C.solar ? 'solar' : null
    const sources = C.rates?.[key]
    return sources?.length
      ? sources.reduce((sum, [sensor, sign]) => sum + raw(sensor) * sign, 0)
      : raw(id)
  }
  const fmt = (n, d = 0, u = '') =>
    Number.isFinite(n)
      ? n.toLocaleString(S.locale || 'de-DE', {
          useGrouping: S.number === 'none' ? false : undefined,
          minimumFractionDigits: d,
          maximumFractionDigits: d,
        }) + (u ? ' ' + u : '')
      : '–'
  const esc = (text) => String(text ?? '').replace(/[<>&"']/g, (k) => '&#' + k.charCodeAt(0) + ';')
  const name = (id) =>
    esc(C.names[id] || attr(id).friendly_name || id?.split('.')[1]?.replaceAll('_', ' '))
  const kind = (id) => id?.split('.')[0]
  const clamp = (n, a = 0, b = 100) => Math.min(b, Math.max(a, n))
  const level = (id) =>
    kind(id) === 'media_player'
      ? S.volumeTargets?.get(id)?.value ?? Math.round((attr(id).volume_level ?? 0) * 100)
      : kind(id) === 'fan'
        ? state(id) === 'off'
          ? 0
          : (attr(id).percentage ?? 100)
        : kind(id) === 'climate'
          ? (attr(id).temperature ?? 20)
          : kind(id) === 'cover'
            ? (attr(id).current_position ?? (state(id) === 'open' ? 100 : 0))
            : state(id) === 'on'
              ? Math.round((attr(id).brightness ?? 255) / 2.55)
              : 0
  const weather = () =>
    ({
      sunny: 'sonnig',
      cloudy: 'bewölkt',
      partlycloudy: 'leicht bewölkt',
      rainy: 'Regen',
      pouring: 'Starkregen',
      'clear-night': 'klar',
      snowy: 'Schnee',
      fog: 'Nebel',
      lightning: 'Gewitter',
      'lightning-rainy': 'Gewitter',
    })[state(C.weather)] || 'Wetter'
  const rain = () => ['rainy', 'pouring', 'lightning-rainy'].includes(state(C.weather))
  const totals = ([pv, out, net]) => {
    const use = net + pv - out
    return {
      values: [pv, use, out, net],
      autark: use > 0 ? 100 * (1 - net / use) : NaN,
      own: pv > 0 ? 100 * (1 - out / pv) : NaN,
    }
  }
  const monitored = new Set(
    [
      ...all,
      ...(C.fleet||[]).flatMap(c=>Object.values(c.ids)),
      ...(C.lightRooms || []).flatMap(r => [...r.lights, ...r.covers]),
      ...(C.air?.ids || []),
      ...Object.values(C.ac || {}).flatMap((d) => [
        d.id,
        d.power,
        d.energy,
        d.daily,
        d.humidity,
        d.outdoor,
        d.plan,
        d.fan_mode,
        d.swing_mode,
      ]),
      ...Object.values(C.attention || {})
        .flat()
        .filter((id) => typeof id === 'string'),
      ...Object.values(C.live?.ids || {}),
      ...(C.pvIds || []),
      C.gate?.cover,
      C.gate?.contact,
      C.gate?.relay,
      ...Object.keys(C.players || {}),
      ...Object.values(C.players || {}).map(p => p.music?.entity),
      ...Object.values(C.players || {}).flatMap(p => Object.values(p.settings)),
      ...(C.radioGroup || []),
      ...(C.routine?.shared ? Object.values(sharedRoutines).flatMap(({script,stamp})=>[script,stamp]) : []),
      C.routine?.radio,
      C.routine?.lowButton,
      C.routine?.voltage,
      C.routine?.timer,
      C.ops?.level,
      C.ops?.helper,
      C.vent?.voltage, C.vent?.timer, ...(C.vent?.buttons || []),
      C.vent?.co2, C.vent?.humidity, C.vent?.filter, C.vent?.plan,
      ...(C.ops?.yellow || []),
      ...(C.ops?.air || []).flatMap((binding) => binding.sensors),
      ...(C.suggestions || []),
      ...Object.values(C.rates || {})
        .flat()
        .map((x) => x[0]),
      ...C.rooms.flatMap((r) => [r.temp, r.humidity, r.co2]),
      ...C.circuits,
      ...C.meters,
      ...waterIds,
      ...Object.values(C.scenes),
      ...Object.values(C).filter((v) => typeof v === 'string' && v.includes('.')),
    ].filter(Boolean),
  )
  return {
    C,
    S,
    roomOrder,
    devices,
    lights,
    contacts,
    all,
    entity,
    playbackId,
    state,
    attr,
    missing,
    num,
    watts,
    fmt,
    formatLevel: (id, value) => {
      if (kind(id) === 'climate') return fmt(value, 1, '°C')
      const percent = fmt(value, 0, '%')
      if (kind(id) !== 'cover') return percent
      const de = !S.lang || S.lang.startsWith('de')
      if (value === 0) return de ? 'Geschlossen' : 'Closed'
      if (value === 100) return de ? 'Offen' : 'Open'
      return percent + (de ? ' offen' : ' open')
    },
    esc,
    name,
    kind,
    clamp,
    level,
    weather,
    rain,
    totals,
    monitored,
  }
}
