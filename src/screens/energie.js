import { icon, btn } from '../ui.js'
export function aggregate(rows, groups, monthly, totals) {
  const sums = {},
    curve = Array(24).fill(0)
  groups.forEach((group, i) => {
    for (const id of group) {
      for (const row of rows[id] || []) {
        if (!Number.isFinite(row.change)) continue
        const date = new Date(row.start),
          year = date.getFullYear()
        const sum = (sums[year] ??= [0, 0, 0])
        sum[i] += row.change
        if (!monthly && i === 0) curve[date.getHours()] += row.change
      }
    }
  })
  return { data: Object.fromEntries(Object.entries(sums).map(([y, a]) => [y, totals(a)])), curve }
}
export async function statistics(hass, { C, S, totals }, refresh) {
  if (S.demo || !C.meters.length || !S.online) return
  const run = (S.run = Symbol()),
    today = new Date()
  today.setHours(0, 0, 0, 0)
  await Promise.all(
    (C.live?.annual ? ['hour'] : ['hour', 'month']).map(async (period) => {
      const monthly = period === 'month',
        start = monthly ? new Date(C.firstYear, 0, 1) : today
      try {
        const rows = await hass.callWS({
          type: 'recorder/statistics_during_period',
          statistic_ids: C.meters,
          start_time: start.toISOString(),
          period,
          types: ['change'],
          units: { energy: 'kWh' },
        })
        if (run !== S.run) return
        const { data, curve } = aggregate(rows, C.meterGroups, monthly, totals)
        if (monthly) S.years = data
        else {
          S.today = data[today.getFullYear()]
          S.curve = curve
        }
        refresh()
      } catch {
        if (run === S.run) {
          S.statsError = true
          refresh()
        }
      }
    }),
  )
}
// Strommanager accounts for meter replacements and partial years.
export function annualYears(annual) {
  const years = {}
  for (const row of [...(annual.history || []), annual]) {
    const { year, generation_kwh: pv, kwh: use, export_kwh: out, import_kwh: net } = row
    if (!Number.isInteger(year)) continue
    const values = [pv, use, out, net].map(n => Number.isFinite(n) && n >= 0 ? n : NaN)
    const valid = values.every(Number.isFinite) && out <= pv + .001 && net <= use + .001
    years[year] = {
      values,
      autark: valid && use > 0 ? 100 * (use - net) / use : NaN,
      own: valid && pv > 0 ? 100 * (pv - out) / pv : NaN,
    }
  }
  return years
}
export function energyView(model) {
  const { C, S, num, watts, fmt, weather, name, esc, clamp } = model
  const labels = ['Erzeugt', 'Verbraucht', 'Eingespeist', 'Vom Netz']
  function years() {
    const records = C.live?.annual ? annualYears(C.live.annual) : S.years
    const max = Math.max(1, ...Object.values(records).flatMap((d) => d.values).filter(Number.isFinite))
    return (
      Object.keys(records)
        .sort()
        .reverse()
        .map((y) => {
          const data = records[y]
          return `<article class="year"><h2>${y}</h2>${data.values.map((n, i) => `<div class="metric m${i}">${labels[i]} <b>${fmt(n, 1, 'kWh')}</b><i style="transform:scaleX(${Math.max(0, n / max || 0)})"></i></div>`).join('')}<small>Autarkie ${fmt(data.autark, 1, '%')} · Eigenverbrauch ${fmt(data.own, 1, '%')}</small></article>`
        })
        .join('') || 'Keine Langzeitdaten verfügbar'
    )
  }
  function flow(d, n, color) {
    return n
      ? `<path d="${d}" style="stroke:var(--${color});animation-duration:${Math.max(0.22, 1.8 / (1 + Math.abs(n) / 1300))}s;animation-direction:${n < 0 ? 'reverse' : 'normal'}"/>`
      : ''
  }
  function energy() {
    const grid = watts(C.grid) * C.gridSign,
      pv = watts(C.solar),
      charge = watts(C.charge) * C.chargeSign,
      ev = watts(C.ev)
    const power = (n) => fmt(Math.abs(n) / 1000, 2, 'kW')
    const now = new Date(),
      peak = Math.max(0.01, ...(S.curve || []))
    const minute = (now.getHours() + now.getMinutes() / 60) * 13
    const points = (S.curve || []).map((v, i) => [i * 13, 32 - (v * 30) / peak].join(',')).join(' ')
    const tip = C.suggestions?.length
      ? C.suggestions.map(name).join(' · ') + ' starten'
      : esc(C.suggestion)
    return `<section class="page energy"><header><div><small>Jetzt · ${weather()}</small><h1>Energie</h1></div><b class="glass pill green">Autark ${fmt(S.today?.autark, 0, '%')}</b></header>
    <div class="flow">
    <svg viewBox="0 0 360 380" preserveAspectRatio="none" aria-hidden="true">
      ${flow('M180 63V215', pv, 'light')}
      ${flow(pv > 0 && charge > 0 ? 'M180 63 Q52 99 54 216' : 'M180 216 Q107 133 54 216', charge, 'good')}
      ${flow(pv > 0 && grid < 0 ? 'M180 63 Q310 99 306 216' : 'M180 216 Q260 133 306 216', -grid, 'power')}
      ${flow('M180 216V336', ev, 'power')}
    </svg>
    <button data-action="energyDays:solar" title="Solar · Tagesstatistik" aria-haspopup="dialog" class="glass node sun ${pv > 0 ? 'glow' : ''}">${icon('sun')}<strong>${power(pv)}</strong><small>Solar</small></button>
    <button data-action="energyDays:house" title="Hausverbrauch · Tagesstatistik" aria-haspopup="dialog" class="glass node home">${icon('house')}<strong>${power(watts(C.house))}</strong><small>Haus</small></button>
    <button data-action="energyDays:battery" title="Akku · Tagesstatistik" aria-haspopup="dialog" class="glass node battery"><i style="transform:scaleY(${clamp(num(C.battery) || 0) / 100})"></i><strong>${fmt(num(C.battery), 0, '%')}</strong><small>Akku ${charge > 0 ? '+' : charge < 0 ? '−' : ''}${power(charge)}</small></button>
    <button data-action="energyDays:grid" title="Stromnetz · Tagesstatistik" aria-haspopup="dialog" class="glass node net"><strong>${power(grid)}</strong><small>${!Number.isFinite(grid) ? 'Netz' : grid < 0 ? 'Einspeisung' : 'Netzbezug'}</small><small class="green">${grid < 0 ? '+' : ''}${fmt((-grid * (grid < 0 ? C.sell : C.buy)) / 1000, 2, '€/h')}</small></button>
    ${btn('car', '<b>Tesla ' + (!Number.isFinite(num(C.car)) && Number.isFinite(C.live?.saved) && C.live.saved >= 0 && C.live.saved <= 100 ? fmt(C.live.saved, 0, '%') + ' (alt)' : fmt(num(C.car), 0, '%')) + '</b><small>' + (!Number.isFinite(ev) ? '–' : ev > 0 ? power(ev) : 'lädt nicht') + '</small>', '', 'glass node car')}
    </div>
    <article class="glass day"><header><small>Heute · kWh</small>${btn('years', 'Jahr ' + now.getFullYear() + ' ›')}</header>
    ${
      S.today
        ? `<div class="metrics">${S.today.values.map((n, i) => `<div class="m${i}"><strong>${fmt(n, 1)}</strong><small>${labels[i]}</small></div>`).join('')}</div>
    <svg viewBox="0 0 312 34" aria-label="PV-Tageskurve"><polyline fill="none" stroke="var(--light)" stroke-width="2" points="${points}"/><path stroke="white" stroke-dasharray="2 3" d="M${minute} 0v34"/></svg>`
        : '<small>Keine Zählerdaten verfügbar</small>'
    }</article>
    ${grid < -C.ueberschuss_schwelle_w || C.pvIds?.length ? `<div class="glass pill tip">${grid < -C.ueberschuss_schwelle_w
      ? `${icon('bulb', 17)} Jetzt gut: <b>${tip}</b>`
      : `${icon('sun',17)} Solar aktuell <b>${power(pv)}</b>`}</div>` : ''}
    ${C.pvIds?.length ? '<div data-forecast data-key="pv"></div>' : ''}</section>`
  }
  return { energy, years }
}
