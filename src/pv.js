export function pvIds(status, states = {}) {
  const display = status?.source_entities?.display || {}
  const e = status?.entities || {}
  const today = display.forecast_day_1 || e.forecast_day ||
    e.forecast?.replace(/prognose_verbleibende_leistung_heute$/, 'prognose_heute')
      .replace(/forecast_remaining_today$/, 'forecast_today') ||
    Object.keys(states).find(id => /^sensor\.solcast.*(prognose_heute|forecast_today)$/.test(id))
  return Array.from({length: 7}, (_, i) => {
    const n = i + 1
    if (display['forecast_day_' + n]) return display['forecast_day_' + n]
    if (!i) return today
    if (today?.endsWith('prognose_heute')) return today.replace(/heute$/, i === 1 ? 'morgen' : 'tag_' + n)
    if (today?.endsWith('forecast_today')) return today.replace(/today$/, i === 1 ? 'tomorrow' : 'day_' + n)
  }).filter(id => /^sensor\.[a-z0-9_]+$/.test(id))
}

const valid = n => Number.isFinite(n) && n >= 0
const half = 1800000
export function pvDays(ids, entity, zone, now) {
  const date = new Intl.DateTimeFormat('sv-SE', {timeZone: zone})
  const noon = Date.parse(date.format(now) + 'T12:00:00Z')
  const days = Array.from({length:7}, (_, i) => {
    const d = new Date(noon + i * 86400000)
    return {key:d.toISOString().slice(0,10), label:['Heute','Morgen'][i] ||
      d.toLocaleDateString('de-DE',{weekday:'short',timeZone:'UTC'}), slots:new Map()}
  })
  for (const id of ids) {
    const {state, attributes:a} = entity(id) || {}
    if (!a || ['unavailable','unknown'].includes(state) || a.dataCorrect === false ||
        !Array.isArray(a.detailedForecast)) continue
    let first
    for (const row of a.detailedForecast) {
      const t = Date.parse(row?.period_start)
      if (!Number.isFinite(t)) continue
      const key = date.format(t)
      first ??= key
      const day = days.find(d => d.key === key)
      if (day && valid(row.pv_estimate)) day.slots.set(t,row.pv_estimate)
    }
    const day = days.find(d => d.key === first)
    if (!day || !['Wh','kWh'].includes(a.unit_of_measurement)) continue
    const factor = a.unit_of_measurement === 'Wh' ? .001 : 1
    if (valid(a.estimate)) day.total = a.estimate * factor
    if (valid(a.estimate10)) day.low = a.estimate10 * factor
  }
  return days
}

// HA replaces state objects on changes. Live power updates leave these seven untouched.
const forecasts = new WeakMap()
export function pvView(model, now) {
  const {C,S,entity} = model
  if (!C.pvIds?.length) return ''
  const previous = forecasts.get(S)
  const minute = Math.floor(+now / 60000)
  const states = C.pvIds.map(id => entity(id))
  const key = [S.pvDate, S.locale, S.number, C.securityZone, minute, ...states]
  if (previous && key.length === previous.key.length &&
      key.every((value,i) => value === previous.key[i])) return previous.html
  const html = forecastMarkup(model, now)
  forecasts.set(S, {key, html})
  return html
}

function forecastMarkup({C,S,entity,fmt}, now) {
  const zone = C.securityZone || 'Europe/Berlin'
  const days = pvDays(C.pvIds,entity,zone,+now)
  const day = days.find(d => d.key === S.pvDate) || days[0]
  const max = Math.max(.01,...days.map(d => d.total || 0))
  const time = new Intl.DateTimeFormat('de-DE',{timeZone:zone,hour:'2-digit',minute:'2-digit'})
  const values = [...day.slots].sort(([a],[b]) => a-b)
  const peak = Math.max(0,...day.slots.values())
  const best = values.find(([,p]) => p === peak)
  const remaining = values.reduce((sum,[t,p]) => sum + p * Math.max(0,Math.min(half,t+half-now))/3600000,0)
  const bars = days.map(d => `<button data-action="pvDay:${d.key}" aria-pressed="${d===day}" aria-label="${d.label} ${fmt(d.total,1,'kWh')}">
    <b>${fmt(d.total,1)}</b><span><i style="height:${100*(d.total || 0)/max}%"></i></span>${d.label}</button>`).join('')
  const chart = values.map(([t,p]) => {
    const [h,m] = time.format(t).split(':').map(Number)
    const height = peak ? 64*p/peak : 0
    return `<rect x="${12*h+m/5}" y="${66-height}" width="5" height="${height}" rx="1.5"/>`
  }).join('')
  const today = day === days[0]
  const complete = values.length && time.format(values.at(-1)[0]) === '23:30' &&
    values[0][0] <= +now && values.every(([t],i) => !i || t-values[i-1][0] === half)
  return `<article class="glass pv-card">
    <header><b>PV-Ausblick · 7 Tage</b><small>kWh</small></header>
    <div class="pv-week">${bars}</div>
    <header><b>PV-Prognose</b><small>${day.label} · ${day.key.slice(8)}.${day.key.slice(5,7)}.</small></header>
    ${valid(day.total) ? `<strong>${fmt(day.total,1,'kWh')}</strong>` : '<small>Keine Tagesprognose</small>'}
    ${valid(day.low) ? `<small>Konservativ (P10) · ${fmt(day.low,1,'kWh')}</small>` : '<small>Konservativ (P10) · –</small>'}
    ${values.length ? `<svg viewBox="0 0 288 68" role="img" aria-label="PV-Leistung in kW im Tagesverlauf">${chart}</svg>
    <div class="pv-axis"><span>0 Uhr</span><span>6</span><span>12</span><span>18</span><span>24 Uhr</span></div>
    ${peak ? `<small>Spitze · ${fmt(peak,2,'kW')} um ${time.format(best[0])} Uhr</small>` : '<small>Keine Leistungsspitze</small>'}
    <small>${today && complete ? 'Noch erwartet · ' + fmt(remaining,1,'kWh') : 'Solcast · Hauptanlage'}</small>` : '<small class="pv-missing">Kein Tagesverlauf verfügbar</small>'}
  </article>`
}
