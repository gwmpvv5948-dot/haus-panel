import { co2Warning } from './air.js'
const metrics = {
  temp: ['Temperatur', '°C', '#ffcf80'],
  humidity: ['Feuchte', '%', '#89dfff'],
  co2: ['CO₂', 'ppm', '#93f6cd'],
}
const day = 86400000
export function airLabel(n) {
  return !Number.isFinite(n)
    ? '–'
    : n < 800
      ? 'gut'
      : n < 1000
        ? 'mäßig'
        : n < co2Warning
          ? 'erhöht'
          : n < 3000
            ? 'schlecht'
            : 'kritisch'
}

// Weight each recorded state by its duration. Never carry it across unavailable periods.
export function aggregate(rows, start, end, count) {
  const step = (end - start) / count
  const sum = Array(count).fill(0),
    duration = Array(count).fill(0)
  let min = Infinity,
    max = -Infinity
  const time = (r) => Number(r.lu ?? r.lc) * 1000
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i],
      raw = row.s ?? row.state
    const n = Number(raw),
      a = Math.max(start, time(row)),
      b = i + 1 < rows.length ? Math.min(end, time(rows[i + 1])) : end
    if (raw == null || raw === '' || !Number.isFinite(n) || !(a < b)) continue
    min = Math.min(min, n)
    max = Math.max(max, n)
    for (let j = Math.floor((a - start) / step); j < count && start + j * step < b; j++) {
      const ms = Math.min(b, start + (j + 1) * step) - Math.max(a, start + j * step)
      sum[j] += n * ms
      duration[j] += ms
    }
  }
  return { min, max, values: sum.map((n, i) => (duration[i] ? n / duration[i] : null)) }
}
export async function loadClimate(host, key, days) {
  const { m } = host,
    room = m.S.room
  if (!metrics[key] || !room) return
  const id = room[key],
    end = Date.now(),
    start = end - days * day
  const view = (host.climateView = { room, key, days, start, end })
  host.show('roomClimate')
  if (!id) return
  try {
    const count = days === 1 ? 96 : 7
    if (m.S.demo) {
      const values = Array.from(
        { length: count },
        (_, i) => m.num(id) + Math.sin((i * 9) / count) * { temp: 1, humidity: 5, co2: 130 }[key],
      )
      view.series = { values, min: Math.min(...values), max: Math.max(...values) }
    } else {
      const data = await host.hass.callWS({
        type: 'history/history_during_period',
        entity_ids: [id],
        start_time: new Date(start).toISOString(),
        end_time: new Date(end).toISOString(),
        include_start_time_state: true,
        no_attributes: true,
        significant_changes_only: false,
      })
      view.series = aggregate(data[id] || [], start, end, count)
    }
  } catch {
    view.error = true
  }
  if (host.climateView === view && host.m === m) host.queue()
}
function gauge(n, source) {
  const colors = ['#84f6c2', '#f7df75', '#ffab61', '#fa727e', '#cc90ff']
  const point = (t) => [130 - 111 * Math.cos(t * Math.PI), 125 - 111 * Math.sin(t * Math.PI)]
  const bounds = [400, 800, 1000, co2Warning, 3000, 5000]
  const i = bounds.slice(1, 5).filter((b) => n >= b).length
  const [x, y] = point(
    (i + Math.max(0.06, Math.min(0.94, (n - bounds[i]) / (bounds[i + 1] - bounds[i])))) / 5,
  )
  return `<div class="air-hero glass"><div>LUFTQUALITÄT · CO₂</div><svg viewBox="0 0 260 135" aria-hidden="true">${colors.map((c, i) => `<path d="M${point(i / 5 + 0.012)} A111 111 0 0 1 ${point((i + 1) / 5 - 0.012)}" stroke="${c}" stroke-width="10" stroke-linecap="round" fill="none"/>`).join('')}<circle cx="${x}" cy="${y}" r="8" fill="#262036" stroke="white" stroke-width="3"/></svg><b>${Math.round(n)} <span>ppm</span><strong style="color:${colors[i]}">${airLabel(n)}</strong></b><small>CO₂ · ${source}</small></div>`
}
function chart(view, fmt, zone) {
  const { series, start, end, days, key } = view
  if (!view.room[key] || view.error || !series || !Number.isFinite(series.min))
    return (
      '<p>' +
      (!view.room[key]
        ? 'Kein Sensor zugeordnet'
        : view.error
          ? 'Verlauf nicht verfügbar'
          : !series
            ? 'Lade Verlauf …'
            : 'Keine Aufzeichnungen') +
      '</p>'
    )
  const { min, max, values } = series
  const color = metrics[key][2]
  const time = new Intl.DateTimeFormat('de-DE', {
    timeZone: zone,
    ...(days === 1 ? { hour: '2-digit', minute: '2-digit' } : { weekday: 'short' }),
  })
  const x = (i) => 8 + (314 * i) / (values.length - 1)
  const y = (v) => (max === min ? 72 : 112 - (76 * (v - min)) / (max - min))
  const labels = days === 1 ? 5 : 7
  let path = '',
    fill = '',
    segment = ''
  for (let i = 0; i < values.length; i++) {
    const v = values[i]
    if (v === null) continue
    if (!segment) segment = 'M' + x(i) + ' 125'
    segment += ' L' + x(i) + ' ' + y(v)
    if (values[i + 1] == null) {
      fill += segment + ' V125Z'
      segment = ''
    }
    path += `<circle cx="${x(i)}" cy="${y(v)}" r="${days === 7 ? 3 : 1.6}"/>`
    if (values[i + 1] != null) path += `<path d="M${x(i)} ${y(v)} L${x(i + 1)} ${y(values[i + 1])}"/>`
  }
  const i = view.cursor ?? values.findLastIndex(Number.isFinite),
    n = values[i]
  const label = time.format(start + ((end - start) * (i + 1)) / values.length)
  return `<svg class="air-plot" viewBox="0 0 330 157" aria-label="Verlauf ${metrics[key][0]}"><defs><linearGradient id="airFade" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".36"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
 ${[27, 59, 91, 123].map((y) => `<path d="M8 ${y}H322" stroke="#ffffff30" stroke-dasharray="3 4"/>`).join('')}
 <path d="${fill}" fill="url(#airFade)"/><g stroke="${color}" stroke-width="2" fill="${color}">${path}</g>
 ${Array.from({ length: labels }, (_, j) => `<text x="${8 + (314 * j) / (labels - 1)}" y="147" font-size="12" text-anchor="${j === 0 ? 'start' : j === labels - 1 ? 'end' : 'middle'}" fill="#fffd">${time.format(start + (end - start) * (days === 1 ? j / 4 : (j + 1) / 7))}</text>`).join('')}
 <path d="M${x(i)} 24V124" stroke="#fff6" stroke-dasharray="3 3"/>
 ${n === null ? '' : `<circle cx="${x(i)}" cy="${y(n)}" r="5" stroke="white" stroke-width="2" fill="${color}"/>`}
 <text x="${Math.min(266, Math.max(64, x(i)))}" y="15" text-anchor="middle" fill="white" font-size="13" font-weight="600">${label} · ${n === null ? '–' : fmt(n)}</text></svg>
 <div class="row"><span>Min. <b>${fmt(min)}</b></span><span>Max. <b>${fmt(max)}</b></span></div>`
}
export function climateHTML(host) {
  const { m, climateView: v } = host
  const { room: r, key, days } = v
  const source = (k) => m.esc(m.C.airSources?.[r[k]] || r.name)
  const fmt = (n, k = key) => m.fmt(n, k === 'temp' ? 1 : 0, metrics[k][1])
  const air = m.num(r.co2)
  return `<section class="air">
 ${Number.isFinite(air) ? gauge(air, source('co2')) : ''}
 <div class="air-metrics">${Object.entries(metrics)
   .map(
     ([k, [name, , color]]) =>
       `<button class="glass" style="--ink:${color}" data-action="airMetric:${k}" aria-pressed="${key === k}" ${r[k] ? '' : 'disabled'}><span>${name}</span><b>${fmt(m.num(r[k]), k)}</b><small>${r[k] ? source(k) : 'Kein Sensor'}</small></button>`,
   )
   .join('')}</div>
 <div class="air-chart glass"><div class="row"><b>${metrics[key][0]}</b><div>${[1, 7].map((d) => `<button data-action="airDays:${d}" aria-pressed="${days === d}">${d === 1 ? '24 Std.' : '7 Tage'}</button>`).join('')}</div></div>
 ${chart(v, fmt, host.hass?.config?.time_zone)}</div>
 <small>${m.S.demo ? 'Demo · ' : ''}${days === 1 ? '15-Minuten-Mittel' : '7 × 24 Stunden · Tagesmittel'} · ${r[key] ? source(key) : 'Kein Sensor'}</small></section>`
}
