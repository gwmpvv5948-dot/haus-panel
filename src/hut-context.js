export const additions = {
  sonne: 'Sonnenbrille',
  kalt: 'Schal & Mütze',
  regen: 'Regenschirm',
  paket: 'Paket',
  kaffee: 'Kaffee',
  willkommen: 'Willkommen',
  fenster: 'Zeigt aufs Fenster',
  klopfen: 'Klopft an die Scheibe',
  lampe: 'Taschenlampe',
  eis: 'Eiszapfen',
  muetze: 'Schlafmütze',
  decke: 'Kuscheldecke',
  stern: 'Sternschnuppe',
}
export function eventScene(p, id, old, next) {
  if (!old || !next || old.state === next.state || ['unknown', 'unavailable'].includes(next.state))
    return
  if (p.packages.includes(id)) {
    if (
      id.startsWith('event.')
        ? Number.isFinite(Date.parse(next.state))
        : old.state === 'off' && next.state === 'on'
    )
      return { scene: 'paket' }
  }
  if (
    p.people.includes(id) &&
    next.state === 'home' &&
    !['unknown', 'unavailable'].includes(old.state)
  ) {
    return {
      scene: 'willkommen',
      name: p.showName ? (next.attributes?.friendly_name || '').trim().split(/\s+/)[0] : '',
    }
  }
}

export function conditions(m, now = new Date()) {
  const p = m.hut,
    w = m.C.weather,
    sun = m.state('sun.sun'),
    state = m.state(w)
  const attr = m.attr(p.outdoor || w) || {}
  const value = p.outdoor ? m.state(p.outdoor) : attr.temperature
  const temp =
    (attr.unit_of_measurement || attr.temperature_unit) === '°F'
      ? ((Number(value) - 32) * 5) / 9
      : Number(value)
  const cold =
    value != null && value !== '' && Number.isFinite(temp) && temp < p.coldAt + (p.cold ? 0.5 : 0)
  p.cold = cold
  const rain =
    ['rainy', 'pouring', 'lightning-rainy'].includes(state) ||
    (!!p.rainSensor && m.state(p.rainSensor) === 'on')
  const sunny = p.solar
    ? Number(m.state(p.solar)) >= p.solarAt
    : state === 'sunny' && sun === 'above_horizon'
  const time = now.getHours() * 60 + now.getMinutes()
  const [h, min] = p.start.split(':').map(Number)
  const evening =
    sun === 'below_horizon' && time >= 720 && (p.start === p.end || h < 12 || time < h * 60 + min)
  const coffee = time >= 360 && time < 600 && (!p.machine || m.state(p.machine) === 'on')
  return { cold, rain, sunny, evening, coffee, clear: state === 'clear-night' && !rain }
}
export function contextScenes(p, c, mood, trigger, windows, now) {
  const enabled = (s) => s && !p.disabled.includes(s)
  const first = (...values) => values.find(enabled) || ''
  let base = '',
    weather = ''
  if (mood === 'fein') weather = first(c.rain && 'regen', c.cold && 'kalt', c.sunny && 'sonne')
  if (mood === 'alarm') trigger = first(trigger, c.cold && 'eis', c.evening && 'lampe')
  if (mood === 'nacht') base = first(c.cold && 'decke', 'muetze')
  if (mood === 'hinweis' && windows.length) base = first('fenster')
  const oldest = Math.min(
    ...windows.map((x) => Date.parse(x?.last_changed)).filter(Number.isFinite),
  )
  return {
    base,
    trigger,
    weather,
    window: !!windows.length,
    overdue: now - oldest >= 600000,
    coffee: c.coffee,
    clear: c.clear,
    rain: c.rain,
  }
}
export function randomScene(mood, context, last, allowed, hour, random = Math.random) {
  const choices =
    mood === 'fein'
      ? ['pfeifen', 'rauchringe', 'kraftsport', 'paket', 'willkommen', ...(context.coffee ? ['kaffee'] : [])]
      : mood === 'nacht'
        ? ['schnarchen', 'traeumen', 'saegen', ...(hour >= 2 ? ['sabbern'] : [])]
        : []
  const available = choices.filter((s) => allowed(s) && s !== last)
  const weather = context.weather
  // Weather can recur after a base cycle. Ordinary random scenes never repeat.
  if (weather && allowed(weather) && (!available.length || random() < 0.7))
    return weather
  return available[Math.floor(random() * available.length)]
}
