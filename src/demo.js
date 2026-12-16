import { waterIds, daysFor } from './water.js'
export function demo({ S, C, all, kind, totals }) {
  S.demo = true
  const put = (id, v, attributes = {}) => {
    if (id) S.entities[id] = { state: String(v), attributes }
  }
  const days = daysFor(new Date().toISOString().slice(0, 10))
  put(waterIds[0], 165, {
    unit_of_measurement: 'L',
    last_meter_m3: 422.365,
    last_meter_at: new Date().toISOString(),
    daily_liters: Object.fromEntries(
      days.map((day, i) => [day, i === 2 ? null : 220 + Math.round(100 * Math.sin(i))]),
    ),
    today_points: [
      [0, 0],
      [360, 0],
      [370, 52],
      [380, 69],
      [520, 85],
      [540, 120],
      [720, 165],
    ],
  })
  put(waterIds[1], 52.365, { unit_of_measurement: 'm³' })
  put(waterIds[2], 85.524, { unit_of_measurement: 'm³', average_liters: 221.06, remaining_days: 150 })
  put(waterIds[3], 370, { year: days[13].slice(0, 4) })
  for (const id of all) put(id, 'off')
  C.rooms.forEach((r, i) => {
    put(r.temp, [21.1, 20.4, 20.5, 20, 19, 19, 6][i] ?? 20)
    put(r.humidity, 48)
    put(r.co2, 640)
    put(r.cover, 'open', { current_position: 50 })
    put(r.climate, 'heat', { temperature: 21 })
    r.lights.forEach((id, j) => {
      const b = i === 0 ? [46, 60, 0, 31][j] : 0
      put(id, b ? 'on' : 'off', {
        supported_color_modes: ['hs', 'color_temp'],
        brightness: (b || 80) * 2.55,
        friendly_name: C.names[id] || r.name,
      })
    })
    for (const id of r.contacts) put(id, 'off', { friendly_name: 'Fenster · ' + r.name })
    for (const id of r.extras) if (kind(id) === 'switch') put(id, 'off', { friendly_name: 'Steckdose' })
  })
  put(
    C.rooms[0].extras.find((id) => kind(id) === 'media_player'),
    'playing',
    { volume_level: 0.4, media_title: 'Midnight City', media_artist: 'M83' },
  )
  put(C.fan, 'on', { percentage: 40 })
  put(C.locks[0], 'unlocked', { friendly_name: 'Haustür' })
  put(C.door, 'off', { friendly_name: 'Haustür' })
  put(C.garage, 'off', { friendly_name: 'Garage' })
  put(C.weather, 'sunny', { temperature: 1.8, humidity: 77 })
  put(C.sun, 'below_horizon')
  put(C.next, C.automation.time, {
    title: 'Gute Nacht',
    description: 'Rollos ab · Licht aus · Lüftung low',
  })
  put(C.person, 'home')
  put(C.timer, 'idle')
  ;[C.solar, C.house, C.charge, C.grid, C.battery, C.car, C.ev, C.water, ...C.circuits].forEach(
    (id, i) => put(id, [6200, 1400, 2100, -2700, 62, 71, 1100, 0, 900, 500][i] ?? 0),
  )
  S.today = totals([31.4, 17.9, 1.3])
  S.curve = Array.from(
    { length: 24 },
    (_, i) => Math.max(0, Math.sin(((i - 5) * Math.PI) / 14)) ** 2 * 4.5,
  )
  for (let i = 0; i < 4; i++)
    S.years[new Date().getFullYear() - i] = totals([7900 - i * 461, 4490 - i * 319, 1210 + i * 131])
  S.online = true
}

export function demoAlert({ C, S }, level) {
  if (!S.demo) return
  const stamp = new Date().toISOString()
  const red = level === 'red' || level === 'both'
  S.entities[C.ops.level] = {
    state: red ? 'rot' : 'normal',
    last_changed: stamp,
    attributes: { ursachen: red ? ['Garagentor nachts zu lange offen'] : [] },
  }
  S.entities[C.ops.helper] = { state: 'off', attributes: {} }
  S.entities[C.ops.yellow[0]] = {
    state: level === 'yellow' || level === 'both' ? 'on' : 'idle',
    last_changed: stamp,
    attributes: { friendly_name: 'Fenster bei Kälte zu lange offen' },
  }
}
