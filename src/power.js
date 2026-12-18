export async function pilot(hass, registry) {
  try {
    const entry_id =
      hass.panels?.['solar-pilot']?.config?.entry_id ||
      registry.find((x) => x.platform === 'solar_pilot' && x.config_entry_id)?.config_entry_id ||
      (await hass.callWS({ type: 'get_panels' }))?.['solar-pilot']?.config?.entry_id
    if (!entry_id) return
    const status = await hass.callWS({ type: 'solar_pilot/status', entry_id })
    if (status?.entities?.grid_power) return { ...status, entry_id }
  } catch {
    /* Optional admin API. Use HAUS-OPS or the Energy dashboard instead. */
  }
}
export function sources(c, p, o, status) {
  const e = p?.energy || {},
    a = status?.entities || {},
    b = status?.source_entities?.learning || {},
    s = status?.settings || {}
  if (!status && !e.grid_power && !e.house_power) return c
  const ids = {
    grid: a.grid_power || e.grid_power,
    charge: a.battery_power || e.battery_power,
    battery: a.house_soc || e.battery_soc,
    ev: o.ev || a.wallbox_power || e.ev_power || p?.vehicle?.power,
    car: o.car || a.car_soc || p?.vehicle?.battery,
    house: e.house_power,
    ac: b.inverter,
    garage: b.garage || e.pv_garage_power,
    shed: b.shed || e.pv_schuppen_power,
    roof: a.pv_power,
    east: e.pv_ost_power,
    west: e.pv_west_power,
  }
  for (const k in ids) if (!/^sensor\.[a-z0-9_]+$/.test(ids[k])) delete ids[k]
  if (!o.weather && /^weather\.[a-z0-9_]+$/.test(b.weather)) c.weather = b.weather
  for (const k of ['battery', 'ev', 'car']) if (ids[k]) c[k] = ids[k]
  c.live = {
    ids,
    entry: status?.entry_id,
    age: s.meter_max_age_s ?? 300,
    carAge: s.car_max_age_s ?? 1800,
    grid: s.grid_export_positive === false ? 1 : -1,
    charge: s.battery_charge_positive === false ? -1 : 1,
  }
  reports(c.live, status)
  return c
}
function reports(live, status) {
  live.stamps = Object.fromEntries(
    Object.values(live.ids).map((id) => [id, status?.source_reports?.[id]]),
  )
  live.saved = status?.last_car_soc
  live.annual = status?.annual_energy
}
export async function updateReports(hass, live) {
  if (!live?.entry || live.pending) return
  live.pending = true
  try {
    reports(live, await hass.callWS({ type: 'solar_pilot/status', entry_id: live.entry }))
  } catch {
    /* Let timestamps expire on disconnection. */
  } finally {
    live.pending = false
  }
}
export function reading(live, entity, key) {
  const { ids, stamps, entry } = live
  const read = (k, soc = false) => {
    const id = ids[k],
      x = entity(id),
      u = x.attributes?.unit_of_measurement
    const t = Math.max(Date.parse(x.last_reported || x.last_updated) || 0, (stamps[id] || 0) * 1000)
    const age = Date.now() - t
    if (
      !id ||
      !x.state?.trim() ||
      x.attributes?.restored ||
      (entry && (age < -60000 || age > 1000 * (k === 'car' ? live.carAge : live.age)))
    )
      return NaN
    const v = Number(x.state)
    if (!Number.isFinite(v)) return NaN
    if (soc) return u === '%' && v >= 0 && v <= 100 ? v : NaN
    return u === 'W' ? v : u === 'kW' ? v * 1000 : NaN
  }
  const positive = (k) => {
    const n = read(k)
    return n >= 0 ? n : NaN
  }
  switch (key) {
    case 'grid':
    case 'charge':
      return read(key) * live[key]
    case 'ev':
      return positive(key)
    case 'battery':
    case 'car':
      return read(key, true)
    case 'solar':
      return (
        (ids.roof ? positive('roof') : positive('east') + positive('west')) +
        positive('garage') +
        positive('shed')
      )
    case 'house': {
      if (!entry) return positive('house')
      const n =
        read('ac') + positive('garage') + positive('shed') + read('grid') * live.grid - positive('ev')
      return n >= -100 && n <= 30000 ? Math.max(n, 0) : NaN
    }
  }
}
