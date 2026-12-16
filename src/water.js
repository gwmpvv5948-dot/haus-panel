import { waterReading } from './attention.js'
import { localTime } from './gate-history.js'

const today = 'sensor.wassermanager_verbrauch_heute'
const annual = 'sensor.wassermanager_verbrauch_seit_januar'
const forecast = 'sensor.wassermanager_jahresprognose'
const baseline = 'number.wassermanager_ablesewert_1_januar'
export const waterIds = [today, annual, forecast, baseline]
const value = (n) => (n == null || n === '' || !Number.isFinite(+n) ? NaN : +n)
const volume = (m, id, liters = false) => {
  const unit = m.attr(id).unit_of_measurement?.toLowerCase()
  const n = value(m.state(id))
  if (['l', 'liter', 'liters'].includes(unit)) return liters ? n : n / 1000
  if (['m³', 'm3'].includes(unit)) return liters ? n * 1000 : n
  return NaN
}
export function daysFor(date) {
  return Array.from({ length: 14 }, (_, i) =>
    new Date(Date.parse(date + 'T12:00Z') + (i - 13) * 86400000).toISOString().slice(0, 10),
  )
}
export function waterData(m, zone, now = Date.now()) {
  const { day } = localTime(now, zone)
  const days = daysFor(day)
  const a = m.attr(today),
    f = m.attr(forecast)
  const stamp = Date.parse(a.last_meter_at)
  const liters = volume(m, today, true)
  const meter = value(a.last_meter_m3)
  const points = (Array.isArray(a.today_points) ? a.today_points : [])
    .filter(
      (p) =>
        Array.isArray(p) &&
        Number.isFinite(p[0]) &&
        p[0] >= 0 &&
        p[0] < 1440 &&
        Number.isFinite(value(p[1])),
    )
    .sort(([a], [b]) => a - b)
  const matches = Number.isFinite(stamp) && localTime(stamp, zone).day === day
  const start = meter - liters / 1000
  return {
    days,
    liters,
    meter,
    stamp,
    annual: volume(m, annual),
    forecast: volume(m, forecast),
    avg: value(f.average_liters),
    remaining: value(f.remaining_days),
    base: String(m.attr(baseline).year) === day.slice(0, 4) ? value(m.state(baseline)) : NaN,
    daily: days.map((d) => (d === day ? liters : value(a.daily_liters?.[d]))),
    points:
      matches && Number.isFinite(start) ? points.map(([minute, l]) => [minute, start + l / 1000]) : [],
  }
}
function curve(points, fmt) {
  if (!points.length) return '<p>Heute noch kein Zählerverlauf</p>'
  const levels = points.map((p) => p[1]),
    min = Math.min(...levels),
    max = Math.max(...levels)
  const x = (t) => 60 + (262 * t) / 1440,
    y = (n) => (min === max ? 54 : 91 - (74 * (n - min)) / (max - min))
  let line = ''
  for (let i = 1; i < points.length; i++) {
    const [a, b] = points[i - 1],
      [t, v] = points[i]
    line += `<path d="M${x(a)} ${y(b)}L${x(t)} ${y(v)}" ${t - a > 30 ? 'stroke-dasharray="3 5" opacity=".55"' : ''}/>`
  }
  const [t, v] = points.at(-1)
  return `<svg viewBox="0 0 340 120" role="img" aria-label="Zählerstand heute in Kubikmetern">
 ${(min === max ? [min] : [max, (min + max) / 2, min]).map((n) => `<text x="0" y="${y(n) + 4}">${fmt(n, 3)}</text><path d="M60 ${y(n)}H322" stroke="#fff3"/>`).join('')}
 <g stroke="#77eaff" stroke-width="2.6" stroke-linecap="round">${line}</g>
 <circle cx="${x(t)}" cy="${y(v)}" r="4" fill="white"/>
 ${[0, 6, 12, 18, 24].map((h) => `<text x="${x(h * 60)}" y="115" text-anchor="middle">${String(h).padStart(2, '0')}:00</text>`).join('')}</svg>`
}
export function waterHTML(host) {
  const { m } = host,
    { fmt, esc, S } = m
  const flow = waterReading(m)
  const zone = host.hass?.config?.time_zone
  if (!S.entities[today])
    return `<div class="water-view"><b>${esc(flow.text)}</b><small>Keine Daten vom Wassermanager</small></div>`
  const d = waterData(m, zone)
  const cubic = (n) => fmt(n, 3, 'm³')
  const index = S.waterDay ?? 13
  const date = (i) => d.days[i].slice(5).split('-').reverse().join('.') + '.'
  const peak = Math.max(1, ...d.daily.filter(Number.isFinite))
  const time = Number.isFinite(d.stamp)
    ? new Intl.DateTimeFormat('de-DE', {
        dateStyle: 'short',
        timeStyle: 'short',
        timeZone: zone,
      }).format(d.stamp)
    : '–'
  const card = (title, n, sub) =>
    `<div class="glass"><span>${title}</span><b>${n}</b><small>${sub}</small></div>`
  return `<section class="water-view">
 <div class="water-cards">
 ${card('Heute', fmt(d.liters, 0, 'L'), 'Seit Tagesbeginn')}
 ${card('Seit 1. Januar', cubic(d.annual), 'Start · ' + cubic(d.base))}
 ${card('Jahresprognose', (Number.isFinite(d.forecast) ? '≈ ' : '') + cubic(d.forecast), 'Ø ' + fmt(d.avg, 1, 'L/Tag') + ' · ' + fmt(d.remaining, 0) + ' Tage übrig')}
 ${card('Zählerstand', cubic(d.meter), 'Letzte Ablesung')}
 </div>
 <small>Letzter gültiger Stand · ${time}</small>
 ${flow.active || (!m.missing(m.C.water) && flow.text !== '–') ? `<strong>${esc(flow.text)}</strong>` : ''}
 <div class="glass water-graph"><div class="row"><b>Verlauf heute</b><small>Zählerstand · m³</small></div>${curve(d.points, fmt)}</div>
 <div class="glass water-graph"><div class="row"><b>Letzte 14 Tage</b><small aria-live="polite">${date(index)} · ${Number.isFinite(d.daily[index]) ? fmt(d.daily[index], 0, 'L') : 'Kein Wert'}</small></div>
 <div class="water-bars">${d.daily.map((n, i) => `<button data-action="waterDay:${i}" aria-pressed="${index === i}" aria-label="${date(i)} ${Number.isFinite(n) ? fmt(n, 0, 'L') : 'kein Wert'}"><i class="${Number.isFinite(n) ? '' : 'gap'}" style="height:${Number.isFinite(n) ? Math.max(2, (n / peak) * 100) : 100}%"></i></button>`).join('')}</div>
 <div class="row"><small>${date(0)}</small><small>${d.daily.every(Number.isFinite) ? 'Liter pro Tag' : 'Schraffiert · kein Wert'}</small><small>Heute</small></div></div>
 ${S.demo ? '' : '<a href="/wassermanager">Wassermanager öffnen ›</a>'}
 </section>`
}
