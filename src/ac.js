export const modes = ['cool', 'dry', 'fan_only', 'heat', 'heat_cool', 'auto', 'off']
export const hues = {
  heat: '#ff8a3d',
  cool: '#4fa8ff',
  dry: '#3fd0c0',
  fan_only: '#a9c4da',
  off: '#9aa0aa',
  auto: '#9d99ff',
  heat_cool: '#9d99ff',
}
const names = {
  cool: 'Kühlen',
  dry: 'Trocknen',
  fan_only: 'Lüften',
  heat: 'Heizen',
  auto: 'Auto',
  heat_cool: 'Auto',
  off: 'Aus',
  silent: 'Leise',
  quiet: 'Leise',
  low: 'Niedrig',
  medium: 'Mittel',
  middle: 'Mittel',
  high: 'Hoch',
  full: 'Max',
  turbo: 'Max',
  vertical: 'Auf/Ab',
  horizontal: 'Seitlich',
  both: 'Beides',
  eco: 'Eco',
  boost: 'Boost',
  sleep: 'Schlaf',
  comfort: 'Komfort',
  away: 'Abwesend',
  frost: 'Frostschutz',
  'freeze protection': 'Frostschutz',
  none: 'Standard',
  unavailable: '–',
  unknown: '–',
}
export const label = (v, k) =>
  k === 'swing_mode' && v?.toLowerCase() === 'off'
    ? 'Fest'
    : names[v?.toLowerCase()] ||
      String(v || '–')
        .replaceAll('_', ' ')
        .replace(/^./, (x) => x.toUpperCase())
export const isAC = (a) => modes.slice(0, 4).filter((k) => a?.hvac_modes?.includes(k)).length >= 2
export const adjustable = (mode) => ['cool', 'heat', 'auto', 'heat_cool'].includes(mode)
export const bounds = (a) => ({
  min: a.min_temp ?? 16,
  max: a.max_temp ?? 30,
  step: a.target_temp_step > 0 ? a.target_temp_step : 0.5,
})
export function target(a, start, dx = 0, snap = true) {
  const { min, max, step } = bounds(a),
    v = start - dx / 38
  return Math.max(
    min,
    Math.min(max, +(snap ? min + Math.round((v - min) / step) * step : v).toFixed(snap ? 2 : 1)),
  )
}
export function findAC(c, states, registry, devices, local = {}, memory = {}) {
  const byId = new Map(devices.map((x) => [x.id, x.area_id]))
  const area = (x) => x?.area_id || byId.get(x?.device_id)
  const assigned = c.ac_devices?.length ? c.ac_devices : local.ac_devices
  const ids = assigned?.length
    ? assigned
    : Object.keys(states).filter(
        (id) => id.startsWith('climate.') && (isAC(states[id].attributes) || isAC(memory[id]?.last)),
      )
  c.ac = {}
  for (const id of ids) {
    if (!/^climate\.[a-z0-9_]+$/.test(id) || (!states[id] && !memory[id])) continue
    const item = registry.find((x) => x.entity_id === id)
    if (item?.platform === 'tesla_fleet') continue
    const map = { ...local.ac_sensors?.[id], ...c.ac_sensors?.[id] }
    const room =
      c.rooms.find((r) => r.id === map.room) ||
      c.rooms.find((r) => r.climate === id || r.extras.includes(id)) ||
      c.rooms.find((r) => r.id === area(item))
    const byDevice = registry.filter((x) => item?.device_id && item.device_id === x.device_id)
    function find(domain, cls, re, strict = false) {
      const ok = (x) => {
        const key = x.entity_id,
          a = states[key]?.attributes
        return (
          key.startsWith(domain + '.') &&
          a &&
          (!cls || a.device_class === cls) &&
          (!re || re.test(key + ' ' + a.friendly_name))
        )
      }
      const match = byDevice.find(ok)
      if (match || strict || !room) return match?.entity_id
      const candidates = registry.filter((x) => area(x) === room.id && ok(x))
      return candidates.length === 1 ? candidates[0].entity_id : undefined
    }
    const sensor = (k, cls, re) =>
      /^sensor\.[a-z0-9_]+$/.test(map[k]) ? map[k] : find('sensor', cls, re)
    const ac = (c.ac[id] = {
      id,
      room: room?.name || states[id]?.attributes?.friendly_name || 'Klimaanlage',
      temp: room?.temp,
      humidity: map.humidity || room?.humidity || find('sensor', 'humidity'),
      outdoorWeather: states['weather.dresden_stadt'] ? 'weather.dresden_stadt' : c.weather,
      outdoor: sensor('outdoor', 'temperature', /outdoor|außen|aussen/i),
      energy: sensor('energy', 'energy'),
      power: sensor('power', 'power'),
      daily: map.daily,
      fan_mode: find('select', null, /fan|lüfter/i, true),
      swing_mode: find('select', null, /swing|lamelle/i, true),
      plan:
        map.plan ||
        Object.keys(states).find(
          (k) =>
            /^(schedule|automation|calendar)\./.test(k) &&
            states[k].attributes?.member_entities?.includes?.(id),
        ),
      ...memory[id],
    })
    if (map.power && !map.energy) ac.energy = undefined
    if (!map.power && !map.energy && ac.energy && /today|yesterday|gestern|heute/.test(ac.energy)) {
      const total = byDevice.find(
        (x) =>
          states[x.entity_id]?.attributes?.device_class === 'energy' &&
          /total|gesamt/.test(x.entity_id),
      )
      if (total) ac.energy = total.entity_id
    }
    if (room && room.climate !== id && !room.extras.includes(id)) room.extras.unshift(id)
  }
}
export function settings(m, d) {
  const locked = !m.S.online || m.missing(d.id)
  const a = locked ? { ...d.last } : { ...m.attr(d.id), mode: m.state(d.id) }
  for (const k of ['fan_mode', 'swing_mode']) {
    if (!a[k + 's']?.length && d[k]) {
      a[k + 's'] = m.attr(d[k]).options || []
      if (!locked) a[k] = m.state(d[k])
    }
  }
  if (!locked) {
    d.last = { ...a }
    if (a.mode !== 'off') d.run = { ...a }
  }
  for (const [k, v] of Object.entries(d.pending || {})) a[k] = v.value
  return { ...a, locked }
}
export function service(d, a, key, value) {
  const external = d[key] && ['fan_mode', 'swing_mode'].includes(key) && !a[key + 's']?.length
  if (external) return ['select', 'select_option', { entity_id: d[key], option: value }]
  const field = key === 'mode' ? 'hvac_mode' : key
  return ['climate', 'set_' + field, { entity_id: d.id, [field]: value }]
}
export function syncAC(host) {
  const m = host.m
  for (const d of Object.values(m.C.ac || {})) {
    const a = settings(m, d)
    for (const [key, job] of Object.entries(d.pending || {})) {
      const [domain, , data] = service(d, m.attr(d.id), key, job.value)
      const live =
        domain === 'select'
          ? m.state(data.entity_id)
          : key === 'mode'
            ? m.state(d.id)
            : m.attr(d.id)[key]
      if (a.locked || live === job.value) job.finish(!a.locked)
    }
  }
}
function report(host, d) {
  d.error = 'Klimaanlage hat nicht reagiert'
  host.toast(d.error)
  clearTimeout(d.errorTimer)
  d.errorTimer = setTimeout(() => {
    d.error = null
    host.queue()
  }, 4000)
}
export function sendAC(host, d, key, value, delay = 0) {
  const m = host.m,
    a = settings(m, d)
  const call = service(d, m.attr(d.id), key, value)
  if (a.locked || m.missing(call[2].entity_id) || value == null) return Promise.resolve(false)
  if (key === 'temperature' && (!adjustable(a.mode) || !Number.isFinite(value)))
    return Promise.resolve(false)
  if (key !== 'temperature' && !(key === 'mode' ? a.hvac_modes : a[key + 's'])?.includes(value))
    return Promise.resolve(false)
  d.pending ??= {}
  if (key === 'mode') for (const job of Object.values(d.pending)) job.finish(false)
  d.pending[key]?.finish(false)
  return new Promise((resolve) => {
    const job = (d.pending[key] = {
      value,
      finish(ok, fail = false) {
        if (d.pending[key] !== job) return
        clearTimeout(job.timer)
        delete d.pending[key]
        if (fail && host.m === m) report(host, d)
        host.queue()
        resolve(ok)
      },
    })
    host.queue()
    async function send() {
      if (
        host.m !== m ||
        !m.S.online ||
        m.missing(d.id) ||
        m.missing(call[2].entity_id) ||
        (key === 'temperature' && !adjustable(m.state(d.id)))
      )
        return job.finish(false)
      job.timer = setTimeout(() => job.finish(false, true), 5000)
      try {
        if (m.S.demo) {
          const e = m.S.entities[d.id]
          if (key === 'mode') {
            e.state = value
            e.last_changed = new Date().toISOString()
            m.S.entities[d.power].state = value === 'off' ? '0' : '540'
          } else e.attributes[key] = value
        } else await host.hass.callService(...call)
        if (host.m === m) syncAC(host)
      } catch {
        job.finish(false, true)
      }
    }
    if (delay) job.timer = setTimeout(send, delay)
    else send()
  })
}
export async function changeMode(host, d, mode, restore = false) {
  const m = host.m,
    a = settings(m, d),
    run = restore ? { ...d.run } : null
  if (!(await sendAC(host, d, 'mode', mode)) || mode === 'off' || host.m !== m) return
  const b = settings(m, d)
  const n = restore
    ? run.temperature
    : m.C.ac_start === false
      ? null
      : mode === 'heat' && a.temperature < 20
        ? (m.C.ac_heat ?? 22)
        : mode === 'cool' && a.temperature > 25
          ? (m.C.ac_cool ?? 23)
          : null
  const steps = restore
    ? [
        ['preset_mode', run.preset_mode],
        ['temperature', n],
        ['fan_mode', run.fan_mode],
        ['swing_mode', run.swing_mode],
      ]
    : [['temperature', n]]
  for (const [key, v] of steps) {
    if (host.m !== m || settings(m, d).mode !== mode || d.pending?.[key]) return
    if (v == null || settings(m, d)[key] === v || (key === 'temperature' && !adjustable(mode))) continue
    if (key !== 'temperature' && !b[key + 's']?.includes(v)) continue
    if (
      !(await sendAC(
        host,
        d,
        key,
        key === 'temperature' ? target(b, v) : v,
        key === 'temperature' ? (m.C.ac_delay ?? 800) : 0,
      ))
    )
      return
  }
}
