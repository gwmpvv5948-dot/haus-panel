const fields = {
  sensor: {
    battery: 'battery_level',
    range: 'battery_range',
    status: 'charging_state',
    power: 'charger_power',
    amps: 'charger_actual_current',
    volts: 'charger_voltage',
    phases: 'charger_phases',
    minutes: 'minutes_to_full_charge',
    energy: 'charge_energy_added',
    cableType: 'conn_charge_cable',
    inside: 'inside_temp',
    outside: 'outside_temp',
    departure: 'scheduled_departure_time',
    odo: 'odometer',
    gear: 'shift_state',
    speed: 'speed',
    version: 'version',
    online: 'state',
  },
  binary_sensor: { plug: 'conn_charge_cable', phases: 'charger_phases', online: 'state' },
  number: { limit: 'charge_limit_soc', current: 'charge_current_request' },
  switch: { charge: 'charging_state', defrost: 'defrost_mode', sentry: 'sentry_mode' },
  cover: { port: 'charge_port_door_open', frunk: 'ft', trunk: 'rt', windows: 'windows' },
  lock: { doors: 'locked', cable: 'charge_port_latch' },
  climate: { climate: 'driver_temp' },
  select: {},
  button: { wake: 'wake', blink: 'flash_lights', horn: 'honk' },
  device_tracker: { location: 'location' },
  update: { software: 'software_update_status' },
}
export const wheels = ['fl', 'fr', 'rl', 'rr']
export const seats = ['left', 'right', 'rear_left', 'rear_center', 'rear_right']
seats.forEach((s, i) => (fields.select['seat' + i] = 'seat_heater_' + s))
wheels.forEach((s, i) => {
  fields.sensor[s] = 'tpms_pressure_' + s
  fields.binary_sensor['door' + i] = ['df', 'pf', 'dr', 'pr'][i]
  fields.binary_sensor['win' + i] = ['fd', 'fp', 'rd', 'rp'][i] + '_window'
})
export function fleet(registry, devices, states, o = {}) {
  const opts = o.fleet_options || {},
    order = o.fleet_devices || []
  const cars = []
  for (const d of devices) {
    if (order.length && !order.includes(d.id)) continue
    const rows = registry.filter(
      (x) => x.platform === 'tesla_fleet' && x.device_id === d.id && !x.disabled_by,
    )
    if (!rows.length) continue
    const ids = {},
      classes = {}
    for (const r of rows) {
      const id = r.entity_id,
        domain = id.split('.')[0],
        key = (r.translation_key || o.fleet_keys?.[id] || '').replace(
          /^(charge|climate|vehicle|drive)_state_/,
          '',
        )
      const role = Object.entries(fields[domain] || {}).find(([k, v]) => key === v || key === k)?.[0]
      if (role) ids[role] = id
      const dc = states[id]?.attributes?.device_class || r.original_device_class
      ;(classes[domain + '.' + dc] ??= []).push(id)
    }
    for (const [role, dc] of Object.entries({
      battery: 'sensor.battery',
      online: 'binary_sensor.connectivity',
      speed: 'sensor.speed',
      range: 'sensor.distance',
      doors: 'lock.lock',
      climate: 'climate.undefined',
      location: 'device_tracker.undefined',
    })) {
      if (classes[dc]?.length === 1 && !Object.values(ids).includes(classes[dc][0]))
        ids[role] ??= classes[dc][0]
    }
    if (
      !ids.status &&
      !ids.plug &&
      !ids.power &&
      !ids.seat0 &&
      !ids.range &&
      !ids.charge &&
      !ids.limit &&
      !ids.gear &&
      !ids.odo &&
      !ids.frunk &&
      !ids.wake &&
      !ids.climate &&
      !ids.location &&
      !ids.doors &&
      !/model [s3xy]|cybertruck|roadster/i.test(d.model || '') &&
      !order.includes(d.id)
    )
      continue
    if (/powerwall|energy site|solar inverter|wall connector/i.test(d.model || '')) continue
    const overrides = opts.assignments?.[d.id] || {}
    const protectedCovers = new Set([ids.frunk, ids.trunk, overrides.frunk, overrides.trunk].filter(Boolean))
    for (const [role, id] of Object.entries(overrides)) {
      if ((role === 'port' || role === 'windows') && protectedCovers.has(id)) continue
      if (!id) delete ids[role]
      else if (
        typeof id === 'string' &&
        (['today', 'departure', 'phases', 'online'].includes(role)
          ? /^(sensor|binary_sensor)\./.test(id)
          : rows.some((r) => r.entity_id === id) && fields[id.split('.')[0]]?.[role])
      )
        ids[role] = id
    }
    if (Object.keys(ids).length)
      cars.push({ id: d.id, name: d.name_by_user || d.name || 'Tesla', model: d.model, ids, opts })
  }
  return cars.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
}
export function demoFleet(m) {
  const ids = {},
    data = {
      battery: 68,
      range: 312,
      status: 'charging',
      power: 11,
      amps: 16,
      volts: 230,
      phases: 3,
      minutes: 49,
      energy: 18.4,
      today: 18.4,
      cableType: 'Typ 2 · AC',
      limit: 80,
      current: 16,
      charge: 'on',
      port: 'open',
      cable: 'locked',
      plug: 'on',
      climate: 'off',
      inside: 4,
      outside: 1.5,
      seat0: 'off',
      seat1: 'medium',
      seat2: 'off',
      seat3: 'off',
      seat4: 'low',
      defrost: 'off',
      departure: 'Mo 07:30',
      doors: 'locked',
      door0: 'off',
      door1: 'off',
      door2: 'off',
      door3: 'off',
      frunk: 'closed',
      trunk: 'closed',
      windows: 'closed',
      fl: 2.9,
      fr: 2.9,
      rl: 2.8,
      rr: 2.8,
      odo: 48213,
      software: 'off',
      sentry: 'on',
      horn: 'unknown',
      blink: 'unknown',
      wake: 'unknown',
      location: 'home',
      online: 'on',
      gear: 'P',
      speed: 0,
    }
  for (const [k, v] of Object.entries(data)) {
    const domain = Object.keys(fields).find((d) => fields[d][k]) || 'sensor'
    const id = (ids[k] = domain + '.demo_fleet_' + k.toLowerCase())
    const attributes =
      {
        limit: { min: 50, max: 100 },
        current: { min: 5, max: 32, step: 1 },
        climate: {
          temperature: 21,
          current_temperature: 4,
          preset_modes: ['off', 'dog', 'camp'],
          preset_mode: 'off',
        },
        software: { installed_version: '2026.44' },
      }[k] || {}
    m.S.entities[id] = {
      state: String(v),
      attributes,
      last_updated: new Date(Date.now() - 60000).toISOString(),
    }
  }
  m.C.fleet = [{ name: 'Demoauto', id: 'demo', model: 'Model Y', ids, opts: {} }]
}
export const fmt = (n, d = 0) =>
  Number.isFinite(+n)
    ? (+n).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d })
    : '–'
export const clock = (t) => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
// Only telemetry from the current awake session can replace a confirmed lid state.
// Cached values are display-only and must never authorize a vehicle command.
export function carLids(m, car) {
  const { S } = m
  const online = S.entities[car.ids.online]
  const awake = S.online && ['on', 'online'].includes(online?.state) && !online.attributes?.restored
  const since = Date.parse(online?.last_changed)
  const cache = (S.lidHistory ??= new Map())
  const lids = {}
  for (const k of ['frunk', 'trunk']) {
    const id = car.ids[k]
    if (!id) continue
    const row = S.entities[id]
    const key = JSON.stringify(['haus-panel.lid', S.gateUser, car.id, id])
    const persist = S.gateUser && !S.demo
    const valid = value => ['open', 'closed'].includes(value)
    if (!cache.has(key)) {
      let saved
      if (persist) {
        try { saved = localStorage.getItem(key) } catch {}
      }
      cache.set(key, valid(saved) ? saved : undefined)
    }
    const updated = Date.parse(row?.last_reported || row?.last_updated || row?.last_changed)
    const live = !!(awake && !row?.attributes?.restored && valid(row?.state) &&
      (!Number.isFinite(since) || updated >= since))
    if (live && cache.get(key) !== row.state) {
      cache.set(key, row.state)
      if (persist) {
        try { localStorage.setItem(key, row.state) } catch {}
      }
    }
    lids[k] = { live, value: cache.get(key) }
  }
  return lids
}

// Only fresh reports can trigger a warning. A reading from before disconnect
// may seed the history when the app is opened while the vehicle is offline.
export function carContacts(m, car) {
  const { S } = m
  const link = S.entities[car.ids.online]
  const since = Date.parse(link?.last_changed)
  const awake = S.online && !link?.attributes?.restored && ['online', 'on'].includes(link?.state)
  const offline = !link?.attributes?.restored && ['off', 'offline', 'sleeping', 'asleep'].includes(link?.state)
  const memory = (S.contactHistory ??= new Map())
  function group(prefix, aggregate) {
    const keys = wheels.map((_, i) => prefix + i)
    if (aggregate) keys.push(aggregate)
    const ids = keys.map(k => car.ids[k])
    if (!ids.some(Boolean)) return
    const key = JSON.stringify(['haus-panel.contacts', S.gateUser, car.id, ...ids])
    const persist = S.gateUser && !S.demo
    if (!memory.has(key)) {
      let saved
      if (persist) {
        try { saved = JSON.parse(localStorage.getItem(key)) } catch {}
      }
      memory.set(key, typeof saved?.open === 'boolean' && Number.isFinite(saved.time) ? saved : null)
    }
    const rows = ids.map(id => {
      const row = S.entities[id]
      if (!row || row.attributes?.restored || !['on','off','open','closed','opening'].includes(row.state)) return
      const time = Date.parse(row.last_reported || row.last_updated || row.last_changed)
      if (!Number.isFinite(time)) return
      return { open: ['on','open','opening'].includes(row.state), time, live: awake && (!Number.isFinite(since) || time >= since) }
    })
    function summarize(accept) {
      const entries = rows.map(r => r && accept(r) ? r : null)
      const positions = entries.slice(0, 4).flatMap((r, index) => r?.open ? [{ index, time: r.time }] : [])
      const open = entries.filter(r => r?.open)
      if (open.length) return { open: true, time: Math.max(...open.map(r => r.time)), positions }
      if (entries[4]) return { open: false, time: entries[4].time }
      const all = entries.slice(0,4)
      if (all.every(Boolean)) return { open: false, time: Math.max(...all.map(r => r.time)) }
    }
    const current = summarize(r => r.live)
    const previous = memory.get(key)
    const history = offline && summarize(r => r.time < since)
    // Enrich an existing group-only record without changing its confirmed state.
    const upgrade = previous?.open && !previous.positions && history?.open && history.time === previous.time
    const sample = current || ((!previous || upgrade) && history)
    if (sample && (previous?.open !== sample.open || previous?.time !== sample.time ||
      JSON.stringify(previous?.positions) !== JSON.stringify(sample.positions))) {
      memory.set(key, sample)
      if (persist) {
        try { localStorage.setItem(key, JSON.stringify(sample)) } catch {}
      }
    }
    return { ...memory.get(key), live: !!current }
  }
  return { doors: group('door'), windows: group('win', 'windows'), awake }
}

export function readCar(m, c = m.C.fleet[m.S.carIndex || 0]) {
  const { ids, opts } = c,
    raw = (k) => m.S.entities[ids[k]] || {},
    attr = (k) => raw(k).attributes || {},
    pending = (k) => m.S.carPending?.[ids[k]]
  const state = (k) => pending(k)?.state ?? raw(k).state,
    has = (k) => !!ids[k] && !!m.S.entities[ids[k]],
    num = (k) => +state(k),
    unit = (k) => attr(k).unit_of_measurement
  const distance = (k) => num(k) * (unit(k) === 'mi' ? 1.609344 : 1)
  const temp = (k) => (unit(k) === '°F' ? (num(k) - 32) / 1.8 : num(k))
  const opened = (k) => ['open', 'opening', 'on'].includes(state(k))
  const home = state('location') === 'home',
    sleep = ['off', 'asleep', 'sleeping'].includes(state('online'))
  const status = String(state('status')).toLowerCase(),
    charging = pending('charge')
      ? state('charge') === 'on'
      : ['charging', 'stopped', 'complete', 'disconnected', 'starting', 'nopower'].includes(status)
        ? status === 'charging'
        : state('charge') === 'on' || num('power') > 0
  const plugged = has('plug')
    ? state('plug') === 'on'
    : charging ||
      ['stopped', 'complete', 'starting', 'charging'].includes(status) ||
      state('cable') === 'locked'
  const minutes = num('minutes') * ({ h: 60, s: 1 / 60 }[unit('minutes')] || 1)
  const end = (Date.parse(raw('minutes').last_updated) || Date.now()) + minutes * 60000
  const full = charging && minutes > 0 && end > Date.now() ? 'voll um ' + clock(end) : ''
  const moving =
    !['P', 'PARK', 'UNKNOWN', 'UNAVAILABLE', 'UNDEFINED', 'NONE', ''].includes(
      String(state('gear')).toUpperCase(),
    ) || num('speed') > 0
  const tires = wheels.map((k) => num(k) * ({ psi: 0.0689476, kPa: 0.01, Pa: 0.00001 }[unit(k)] || 1))
  const bad = tires.map((v, i) => {
    const rest = tires.filter((x, j) => i !== j && Number.isFinite(x)).sort((a, b) => a - b)
    return (
      v < (opts.pressure_min ?? 2.5) ||
      Math.abs(v - rest[Math.floor(rest.length / 2)]) > (opts.pressure_delta ?? 0.3) + 1e-6
    )
  })
  const contacts = carContacts(m, c)
  const windows = !!(contacts.windows?.live && contacts.windows.open)
  return {
    c,
    contacts,
    lids: carLids(m, c),
    ids,
    raw,
    attr,
    pending,
    state,
    has,
    num,
    unit,
    distance,
    temp,
    opened,
    home,
    sleep,
    status,
    charging,
    plugged,
    full,
    moving,
    tires,
    bad,
    windows,
  }
}
export const lowCarBattery = percent =>
  (typeof percent === 'number' || (typeof percent === 'string' && percent.trim() !== '')) &&
  percent >= 0 && percent < 15

export function carNotices(m, add, hour = new Date().getHours()) {
  m.C.fleet?.forEach((c, i) => {
    const v = readCar(m, c),
      alerts = []
    if (v.contacts.awake && v.state('doors') === 'unlocked') alerts.push('Nicht verriegelt')
    if (
      v.home &&
      hour >= 20 &&
      v.contacts.awake && lowCarBattery(v.state('battery')) &&
      (v.state('plug') === 'off' || v.status === 'disconnected')
    )
      alerts.push('Akku niedrig')
    if (v.bad.some(Boolean)) alerts.push('Reifendruck prüfen')
    if (v.windows) alerts.push('Fenster offen')
    for (const [k, label] of [['frunk', 'Frunk'], ['trunk', 'Kofferraum']]) {
      const lid = v.lids[k]
      if (lid?.value === 'open') alerts.push(label + (lid.live ? ' offen' : ' zuletzt offen'))
    }
    if (alerts.length) add(m.esc(c.name), 'car:' + i, alerts.join(' · '), '', 'yellow')
  })
}

// Keep the last reading per user and vehicle across unavailable HA states.
export function carSoc(m, car) {
  const { S, C } = m
  const e = S.entities[car.ids.battery]
  const valid = (x) => Number.isFinite(x) && x >= 0 && x <= 100
  const value = e?.state != null && String(e.state).trim() !== '' ? Number(e.state) : NaN
  const current = S.online && !e?.attributes?.restored && valid(value)
  const key = ['haus-panel.soc', S.gateUser, car.id, car.ids.battery].join(':')
  const persist = !S.demo && S.gateUser && car.ids.battery
  const saved = (S.fleetSoc ??= new Map())
  if (current && saved.get(key) !== value) {
    saved.set(key, value)
    if (persist)
      try {
        localStorage.setItem(key, String(value))
      } catch {}
  }
  if (!current && persist && !saved.has(key)) {
    try {
      const cached = localStorage.getItem(key)
      if (cached && valid(Number(cached))) saved.set(key, Number(cached))
    } catch {}
  }
  const fallback = C.fleet.length === 1 && valid(C.live?.saved) ? C.live.saved : NaN
  return {
    value: current ? value : (saved.get(key) ?? (valid(value) ? value : fallback)),
    last:
      !current ||
      ['off', 'sleeping', 'asleep', 'offline', 'unavailable'].includes(m.S.entities[car.ids.online]?.state),
  }
}
