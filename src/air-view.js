import { airNow, airRoomScope, colors, labels, keys, names, units } from './air.js'
import { btn, icon } from './ui.js'
import { ventState } from './ventilation.js'
const finite = Number.isFinite
const temperature = (m, id) => (id?.startsWith('climate.') ? m.attr(id).current_temperature : m.num(id))
const time = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' })
const day = new Intl.DateTimeFormat('de-DE', { weekday: 'short' })
const clock = (t) => time.format(t)
const pad = (n) => String(n).padStart(2, '0')
const n = (v) => v.toLocaleString('de-DE', { maximumFractionDigits: 0 })
const pct = (i) => Math.max(0, Math.min(100, i / 2.5))
export const badge = (i, label = labels[i]) =>
  `<span class="aq-badge" style="background:${colors[i]}">${label}</span>`
function ring(a, q) {
  const point = (v, r) => {
    const rad = (((v / 250) * 240 - 120) * Math.PI) / 180
    return [130 + r * Math.sin(rad), 132 - r * Math.cos(rad)]
  }
  const [x, y] = point(q.index, 96)
  return `<div class="aq-ring"><svg viewBox="0 0 260 212" aria-hidden="true">${Array.from(
    { length: 25 },
    (_, i) => {
      const v = i * 10 + 5,
        [x, y] = point(v, 87),
        [u, w] = point(v, 106)
      return `<line x1="${x}" y1="${y}" x2="${u}" y2="${w}" stroke="${colors[a.stage(v)]}" opacity="${i * 10 < q.index ? 1 : 0.2}" stroke-width="6" stroke-linecap="round"/>`
    },
  ).join('')}${[0, 50, 100, 150, 200, 250]
    .map((v) => {
      const [x, y] = point(v, 121)
      return `<text x="${x}" y="${y + 4}" text-anchor="middle">${v}</text>`
    })
    .join('')}<circle cx="${x}" cy="${y}" r="7" stroke="#181624" stroke-width="3" fill="white"/></svg>
 <div class="glass"><strong>${n(q.index)}</strong>${badge(q.level)}${q.lead ? `<small>wegen ${names[q.lead.key]}</small>` : ''}</div></div>`
}
function metrics(a, list, h) {
  return keys
    .map((k) => {
      const item = list.find((x) => x.key === k)
      if (!item) return ''
      const values = h?.series[item.id]?.filter(finite) || []
      const lo = Math.min(...values),
        hi = Math.max(...values),
        pos = (v) => pct(a.score(k, v))
      return `<div class="aq-metric"><div>${names[k]} ${badge(a.stage(item.index))}<b>${n(item.value)} <small>${units[k]}</small></b></div>${item.source ? `<div class="aq-source">${item.source}</div>` : ''}<div class="aq-track">${colors.map((c, i) => `<i style="background:${c};flex:${(a.limits[i] ?? 250) - (a.limits[i - 1] ?? 0)}"></i>`).join('')}<b style="left:${pct(item.index)}%"></b>${values.length ? `<em style="left:${pos(lo)}%;width:${pos(hi) - pos(lo)}%"></em>` : ''}</div>${values.length ? `<small>24 h: ${n(lo)} – ${n(hi)}</small>` : ''}</div>`
    })
    .join('')
}
function roomsView(m, a, q, out) {
  const co = q.rooms.flatMap((r) => r.metrics.filter((x) => x.key === 'co2'))
  return `${out ? `<div class="glass aq-card">${out}<small>Besser als innen in ${q.rooms.filter((r) => r.index > q.outside).length} Räumen</small></div>` : ''}<div class="aq-rooms">${q.rooms
    .map((r) => {
      const x = r.metrics.find((x) => x.key === 'co2') || r.lead
      const fill = x
        ? x.key === 'co2'
          ? Math.min(100, Math.max(0, (x.value - 400) / 16))
          : pct(x.index)
        : 0
      const i = a.stage(r.index)
      const climate = [
        finite(temperature(m, r.temp)) ? m.fmt(temperature(m, r.temp), 1, '°') : '',
        finite(m.num(r.humidity)) ? m.fmt(m.num(r.humidity), 0, '%') : '',
      ].filter(Boolean)
      return `<button class="glass aq-tile" data-key="${m.esc(r.id)}" data-action="aqRoom:${m.esc(r.id)}" style="--level:${fill}%;--shade:${colors[i]}"><b>${m.esc(r.name)}</b><strong>${x ? n(x.value) : climate.shift() || ''} <small>${x ? (x.key === 'co2' ? 'ppm' : names[x.key]) : ''}</small></strong><small>${x ? badge(i) + ' ' + climate.join(' · ') : 'Kein Luftsensor'}</small></button>`
    })
    .join(
      '',
    )}${co.length ? `<div class="glass aq-tile"><small>Ø INNEN</small><strong>${n(co.reduce((s, x) => s + x.value, 0) / co.length)} <small>ppm</small></strong><small>Ziel unter ${n(a.points.co2[2])}</small></div>` : ''}</div>`
}
function graph(a, r, S) {
  const y = (v) => 160 - 0.6 * Math.min(250, v),
    x = (i) => 30 + (300 * i) / 287
  const stops = [0, ...a.limits, 250]
  const path = r.day
    .map(({ value: v }, i) =>
      finite(v) ? `${finite(r.day[i - 1]?.value) ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}` : '',
    )
    .join(' ')
  if (!path.trim()) return '<p>Kein Indexverlauf verfügbar</p>'
  const j = S.aqCursor ?? r.day.findLastIndex((d) => finite(d.value)),
    d = r.day[j]
  const when = (t) =>
    (new Date(t).toDateString() === new Date().toDateString() ? '' : 'gestern ') + clock(t)
  const label = (v) => (finite(v) ? n(v) + ' · ' + labels[a.stage(v)] : 'Datenlücke')
  return `<div class="glass aq-card"><div class="row"><small>24 STUNDEN</small>${btn('aqTable', S.aqTable ? 'Als Kurve' : 'Als Tabelle')}</div>
 ${
   S.aqTable
     ? `<div class="aq-scroll"><table><thead><tr><th>Zeit</th><th>Index</th><th>Stufe</th><th>Ursache</th></tr></thead><tbody>${r.day
         .filter((d) => finite(d.value))
         .map(
           (d) =>
             `<tr><td>${clock(d.time)}</td><td>${n(d.value)}</td><td>${labels[a.stage(d.value)]}</td><td>${names[d.key] || ''}</td></tr>`,
         )
         .join('')}</tbody></table></div>`
     : `<svg class="aq-plot" viewBox="0 0 334 184" tabindex="0" role="slider" aria-label="Luftindex der letzten 24 Stunden" aria-valuemin="0" aria-valuemax="287" aria-valuenow="${j}" aria-valuetext="${clock(d.time)} · ${label(d.value)}">
 <defs><linearGradient id="aqGradient" gradientUnits="userSpaceOnUse" x1="0" y1="160" x2="0" y2="10">${colors.map((c, i) => [i, i + 1].map((k) => `<stop offset="${pct(stops[k])}%" stop-color="${c}"/>`).join('')).join('')}</linearGradient></defs>
 <rect x="30" y="10" width="300" height="150" fill="url(#aqGradient)" opacity=".08"/>
 ${[0, 50, 100, 150, 200, 250].map((v) => `<text y="${y(v) + 3}" x="1">${v}</text><path d="M30 ${y(v)}h300" stroke="#fff2"/>`).join('')}
 ${['−24 h', '−18', '−12', '−6', 'jetzt'].map((l, i) => `<text x="${30 + 75 * i}" y="178" text-anchor="${i === 4 ? 'end' : i ? 'middle' : 'start'}">${l}</text>`).join('')}
 <path fill="url(#aqGradient)" opacity=".16" d="${path
   .split('M')
   .slice(1)
   .map((s) => `M${s} L${s.trim().split(' ').at(-2)} 160 H${s.split(' ')[0]}Z`)
   .join('')}"/>
 <path fill="none" stroke="url(#aqGradient)" stroke-width="2.4" d="${path}"/>
 <path d="M${x(j)} 10v150" stroke="#fff8"/>${finite(d.value) ? `<circle cx="${x(j)}" cy="${y(d.value)}" r="4" fill="white"/>` : ''}</svg>
 <output>${clock(d.time)} · ${label(d.value)} ${names[d.key] || ''}</output>`
 }</div>
 <div class="aq-rooms">${[r.high, r.low].map((v, i) => `<div class="glass aq-card"><small>${i ? 'TIEFPUNKT' : 'HÖCHSTWERT'}</small><b>${n(v.value)}</b> ${when(v.time)}${i && r.vented ? ' · gelüftet' : ''}<div>${badge(a.stage(v.value))}</div></div>`).join('')}</div>`
}
function week(m, a, r, h) {
  const w = r.pattern,
    selected = m.S.aqCell
  const text = (i) =>
    `${day.format(h.times[i])} ${clock(h.times[i])} · ${n(r.grid[i])} · ${labels[a.stage(r.grid[i])]}`
  return `<div class="glass aq-card"><small>7 TAGE · JE STUNDE</small><div class="aq-grid">${r.grid.map((v, i) => `${i % 24 === 0 ? `<span>${i === 144 ? 'Heute' : day.format(h.times[i])}</span>` : ''}${finite(v) ? `<button aria-label="${text(i)}" data-action="aqCell:${i}" style="background:${colors[a.stage(v)]}"></button>` : '<i></i>'}`).join('')}</div><div class="aq-hours">00<span>06</span><span>12</span><span>18</span>23</div>
 ${finite(r.grid[selected]) ? `<output>${text(selected)}</output>` : ''}
 ${w ? `<p><b>${w.name} am schlechtesten</b> (${pad(w.start)}–${pad(w.end)} Uhr${w.room ? ', meist ' + m.esc(w.room) : ''}). ${m.C.vent ? btn('ventSheet', 'Lüftung ab ' + pad(w.start) + ':30 prüfen ›') : 'Lüftung vor diesem Zeitraum prüfen.'}</p>` : ''}</div>`
}
export function airView(m) {
  const { C, S, esc, fmt } = m,
    a = C.air,
    h = S.airHistory,
    tab = S.aqTab || 0,
    own = C.child?.own,
    scope = airRoomScope(C),
    q = airNow(m, tab === 0 ? scope : undefined)
  const ownFirst = (x,y) => own ? Number(y.id === own) - Number(x.id === own) : 0
  if (own && tab !== 0) q.rooms.sort(ownFirst)
  const selected = q.rooms.find((r) => r.id === S.aqRoom),
    room = q.rooms[0]
  const outdoor = m.num(a.temp),
    t = finite(outdoor) ? outdoor : m.attr(C.weather).temperature
  const out =
    finite(q.outside) && q.outside >= 0
      ? `Außen · AQI ${n(q.outside)} ${badge(Math.min(4, q.rating.level), q.rating.label)}${finite(t) ? ' · ' + fmt(t, 1, '°C') : ''}`
      : ''
  const updated = Date.parse(m.entity((!scope && a.index) || q.lead?.id).last_updated)
  let title = ['Luftqualität', 'Räume', 'Verlauf'][tab],
    sub = [
      `${scope ? esc(room?.name || scope) : own ? 'Gesamtes Haus' : 'Innen'} · Index 0–250${finite(updated) ? ' · vor ' + Math.max(0, Math.floor((Date.now() - updated) / 60000)) + ' min' : ''}`,
      `${q.rooms.filter((r) => m.num(r.co2) > a.points.co2[2]).length} von ${q.rooms.length} Räumen über ${n(a.points.co2[2])} ppm`,
      'Index 0–250 · Farbe = Stufe',
    ][tab]
  let body = ''
  if (tab === 0) {
    const maximum = !scope && a.maximum !== false
    const list = maximum
      ? keys.flatMap((key) => {
          const readings = q.rooms.flatMap((r) =>
            r.metrics.filter((x) => x.key === key).map((x) => ({ ...x, room: r.name })),
          )
          if (!readings.length) return []
          const high = Math.max(...readings.map((x) => x.value))
          const top = readings.filter((x) => x.value === high)
          return [{ ...top[0], source: esc(top.map((x) => x.room).join(' · ')) }]
        })
      : room?.metrics || []
    const first = room,
      drop = h?.result[first?.id]?.drop,
      co = m.num(first?.co2)
    const vent = C.vent && ventState(m)
    const tip =
      first?.lead?.key === 'co2' && drop && co > 400
        ? `10 min → ca. ${n(Math.max(400, co - drop))} ppm`
        : '5–10 min Stoßlüften'
    body =
      (finite(q.index) ? ring(a, q) : scope
        ? `<div class="glass aq-card"><b>${esc(room?.name || own)}</b><p>${keys.some(k => room?.[k]) ? 'Aktuell keine Luftmesswerte verfügbar.' : 'Für dein Zimmer ist kein Luftqualitätssensor eingerichtet.'}</p></div>`
        : '<p>Kein Innenindex verfügbar</p>') +
      (q.advice
        ? `<div class="glass aq-card aq-${q.advice}"><b>${q.advice === 'open' ? 'Jetzt lüften lohnt sich' : 'Fenster lieber zu'}</b><div>${out}</div>${q.advice === 'open' ? `<div class="row"><small>${first?.lead ? esc(first.name) + ' zuerst:<br>' : ''}${tip}</small>${vent && !vent.locked ? btn(vent.minutes ? 'ventSheet' : 'vent:boost', vent.minutes ? 'Turbo läuft · ' + vent.minutes + ' min' : 'Lüftung Turbo · ' + C.vent.turbo + ' min', '', 'aq-boost') : ''}</div>` : ''}</div>`
        : '') +
      (list.length ? `<small>${maximum ? 'Höchste Werte im Haus' : esc(room.name)}</small>` : '') +
      metrics(a, list, h) +
      (scope ? '' : `<small>${keys
        .filter((k) => !q.rooms.some((r) => r[k]))
        .map((k) => names[k] + ': kein Sensor')
        .join(' · ')}</small>`)
  } else if (tab === 1) body = roomsView(m, a, q, out)
  else {
    const ranked = [...q.rooms].sort(
      (x, y) => ownFirst(x,y) || (h?.result[y.id]?.high?.value ?? -1) - (h?.result[x.id]?.high?.value ?? -1),
    )
    const r = h?.result[selected?.id || 'all']
    const buttons = [
      { name: 'Gesamt', id: 'all' },
      ...ranked.filter((x, i) => S.aqMore || i < 3 || x === selected),
    ]
    if (own && buttons[1]?.id === own) buttons.unshift(buttons.splice(1,1)[0])
    body = `<div class="aq-tabs glass aq-select ${S.aqMore ? 'more' : ''}">${buttons.map((x) => btn('aqRoom:' + esc(x.id), esc(x.name), '', x.id === (selected?.id || 'all') ? 'on' : '')).join('')}${ranked.length > 3 ? btn('aqMore', S.aqMore ? 'Weniger' : 'Mehr ›', '', 'aq-more') : ''}</div>`
    if (selected) {
      const climate = [
        finite(temperature(m, selected.temp)) ? fmt(temperature(m, selected.temp), 1, '°C') : '',
        finite(m.num(selected.humidity)) ? fmt(m.num(selected.humidity), 0, '%') : '',
      ].filter(Boolean)
      body += `<div class="row"><b>${[esc(selected.name), ...climate].join(' · ')}</b>${C.vent || selected.fan ? btn(C.vent ? 'ventSheet' : 'fanSheet:' + selected.fan, icon('breeze'), 'Lüftung', 'chip') : ''}</div>`
    }
    body += r
      ? graph(a, r, S) + (r.grid.some(finite) ? week(m, a, r, h) : '')
      : S.airError
        ? 'Verlauf nicht verfügbar'
        : 'Verlauf wird geladen …'
    if (selected) body += metrics(a, selected.metrics, h)
  }
  return `<section class="aq" data-key="air-${tab}" style="--tone:${finite(q.index) ? colors[q.level] : '#867aba'}"><header><div><h1 id="heading">${title}</h1><small>${sub}</small></div>${btn('close', icon('close'), 'Schließen', 'chip')}</header><div class="glass aq-tabs">${['Jetzt', 'Räume', 'Verlauf'].map((s, i) => btn('aqTab:' + i, s, '', tab === i ? 'on' : '')).join('')}</div>${body}</section>`
}
export function airAction(host, key, id) {
  const { S, C } = host.m
  if (key === 'roomClimate') {
    const room = C.air.rooms.find((x) => x.id === S.room.id || x.aliases.includes(S.room.id))
    S.aqRoom = room?.id === C.child?.own ? airRoomScope(C) : room?.id
    S.aqTab = room ? 2 : 1
  } else if (key === 'luft') {
    S.aqTab = 0
    S.aqRoom = airRoomScope(C) || null
  } else if (key === 'aqTab') S.aqTab = Number(id)
  else if (key === 'aqRoom') {
    S.aqRoom = id
    S.aqTab = 2
  } else if (key === 'aqTable') S.aqTable = !S.aqTable
  else if (key === 'aqMore') S.aqMore = !S.aqMore
  else if (key === 'aqCell') S.aqCell = Number(id)
  if (['roomClimate', 'luft', 'aqRoom', 'aqTab'].includes(key)) {
    S.aqCursor = S.aqCell = null
    S.aqTable = false
    if (host.detail?.[0] !== 'luft') return host.show('luft')
    host.$('dialog .aq')?.scrollTo(0, 0)
  }
  host.queue()
}
