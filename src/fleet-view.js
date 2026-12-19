import { carSoc, readCar, fmt, clock, wheels } from './fleet.js'
import { btn, icon } from './ui.js'
const action = (k, text, cls = '') => btn('fc:' + k, text, '', cls)
const join = (xs) => xs.filter(Boolean).join(' · ')
const line = (a, b) => (a || b ? `<div class="fr">${a || ''}${b || ''}</div>` : '')
const small = (s) => (s ? `<small>${s}</small>` : '')
const toggle = (v, k, t) =>
  v.has(k) ? action(k, t + `<i class="fs ${v.state(k) === 'on' ? 'active' : ''}"></i>`, 'ftoggle') : ''
const step = (k, value) =>
  `<div class="fstep">${action(k + ':-1', '−')}<b>${value}</b>${action(k + ':1', '+')}</div>`
function charge(v, esc) {
  const { has, num, charging, full, unit, state, status } = v
  const soc = num('battery'),
    goal = num('limit')
  const phase = state('phases') === 'on' ? 3 : state('phases') === 'off' ? 1 : num('phases')
  const stats = join([
    Number.isFinite(num('power')) && fmt(num('power') / (unit('power') === 'W' ? 1000 : 1), 1) + ' kW',
    has('amps') && fmt(num('amps')) + ' A',
    phase && phase + ' Phase' + (phase === 1 ? '' : 'n'),
    has('volts') && fmt(num('volts')) + ' V',
  ])
  const desc = charging
    ? '⚡ Lädt'
    : status === 'complete'
      ? 'Ladeziel erreicht'
      : v.plugged
        ? 'Pausiert'
        : status === 'disconnected' || state('plug') === 'off'
          ? 'Kein Kabel'
          : ''
  const energy = has('today') ? 'today' : 'energy'
  const controls = [
    'battery',
    'range',
    'charge',
    'current',
    'limit',
    'power',
    'status',
    'amps',
    'volts',
    'phases',
  ].some(has)
  return `${
    controls
      ? `<div class="fc">
 ${line(`<div class="fsoc">${has('battery') ? '<strong>' + fmt(soc) + '<em> %</em></strong>' : ''}${has('range') ? '<b>' + fmt(v.distance('range')) + ' km' + small('Reichweite') + '</b>' : ''}</div>`, `<b class="fend ${charging ? 'fgreen' : ''}">${desc}${small(full)}</b>`)}
 ${Number.isFinite(soc) || Number.isFinite(goal) ? `<div class="fbar" ${Number.isFinite(goal) ? 'data-gesture="limit"' : ''} style="--soc:${soc || 0}%;--goal:${Number.isFinite(goal) ? goal : soc}%">${Number.isFinite(goal) ? '<i></i>' : ''}</div>` : ''}
 ${line(small(stats), Number.isFinite(goal) ? '<b class="goal">Ziel ' + fmt(goal) + ' %</b>' : '')}
 ${line(has('charge') ? action('charge', charging ? 'Laden stoppen' : 'Laden starten', 'fmain') : '', has('current') ? step('current', fmt(num('current')) + ' A') : '')}
 </div>`
      : ''
  }
 ${has(energy) ? line(' <span>' + (energy === 'today' ? 'Heute geladen' : 'Ladevorgang') + '</span>', '<b>' + fmt(num(energy) / (unit(energy) === 'Wh' ? 1000 : 1), 1) + ' kWh</b>') : ''}
 ${has('port') ? action('port', 'Ladeklappe <b>' + (v.opened('port') ? 'Offen' : state('port') === 'closed' ? 'Zu' : '–') + ' ›</b>', 'ftoggle') : ''}
 ${has('cable') || has('cableType') ? line('<span>Ladekabel</span>', '<b>' + join([{ locked: 'Verriegelt', unlocked: 'Entriegelt' }[state('cable')], esc(state('cableType'))]) + '</b>') : ''}
 ${departure(v, esc)}`
}
function departure(v, esc) {
  const d = v.state('departure')
  if (!d || ['unknown', 'unavailable'].includes(d)) return ''
  const date = Date.parse(d)
  return action(
    'departure',
    'Abfahrt <b>' +
      (Number.isFinite(date)
        ? new Date(date).toLocaleString('de-DE', { weekday: 'short', hour: '2-digit', minute: '2-digit' })
        : esc(d)) +
      '</b>',
    'ftoggle',
  )
}
function climate(v, esc) {
  const { attr, state, has, pending } = v,
    a = attr('climate'),
    target = pending('climate')?.attributes?.temperature ?? a.temperature
  const inside = has('inside') ? v.temp('inside') : a.current_temperature
  const running = state('climate') && !['off', 'unavailable', 'unknown'].includes(state('climate'))
  const age = Date.parse(v.raw('climate').last_changed)
  const seats = ['Fahrer', 'Beifahrer', 'Hinten L', 'Mitte', 'Hinten R']
    .map((name, i) => {
      const k = 'seat' + i
      if (!has(k)) return ''
      const n = Math.max(0, +state(k) || ['off', 'low', 'medium', 'high'].indexOf(state(k)))
      return action(
        k,
        `<span aria-label="Stufe ${n}">${[1, 2, 3].map((j) => '<i class="' + (j <= n ? 'hot' : '') + '"></i>').join('')}</span>${name}`,
        'seat s' + i + (n ? ' warm' : ''),
      )
    })
    .join('')
  const modes = (a.preset_modes || []).filter((x) => ['off', 'keep', 'dog', 'camp'].includes(x))
  return `${v.moving ? '<b class="fwarn">Während der Fahrt nicht verfügbar</b>' : ''}<fieldset ${v.moving ? 'disabled' : ''}>
 ${
   has('climate') || has('inside') || has('outside')
     ? `<div class="fc">
 ${line('<div>' + (inside != null ? small('Innen') + '<strong>' + fmt(inside, 1) + '°</strong>' : '') + small(has('outside') ? 'Außen ' + fmt(v.temp('outside'), 1) + '°' : '') + '</div>', target != null ? '<div class="ftemp">' + small('Ziel') + step('climate', fmt(target, 1) + '°') + '</div>' : '')}
 ${has('climate') ? action('climate:toggle', icon('breeze', 19) + (running ? join(['Klima läuft', age && Math.floor((Date.now() - age) / 60000) + ' min', 'Stopp']) : inside > target || v.temp('outside') > 26 ? 'Vorkühlen starten' : 'Vorheizen starten'), 'fmain ' + (running ? 'warm' : '')) : ''}
 </div>`
     : ''
 }
 <div class="fclim">${seats ? `<div class="cabin"><small>VORNE</small>${seats}<small>Stufe 0 → 1 → 2 → 3</small></div>` : ''}
 <div>${toggle(v, 'defrost', 'Enteisen')}${modes.length ? '<div class="fpresets">' + small('Bleibt an') + modes.map((x) => action('climate:' + x, { off: 'Aus', dog: 'Hund', camp: 'Camp', keep: 'An' }[x], (pending('climate')?.attributes?.preset_mode ?? a.preset_mode) === x ? 'active' : '')).join('') + '</div>' : ''}${departure(v, esc)}</div></div></fieldset>`
}
function vehicle(v, esc) {
  const { has, state, opened, bad, tires, attr } = v
  const warning = bad.some(Boolean)
  const body = `<img class="fmodel" src="/haus_panel_files/vehicle-xray.png" width="1600" height="620" draggable="false" alt="Tesla Model 3 in der X-Ray-Ansicht von HAUS-OPS">`
  const contactLabel = (label, reading) => {
    if (!reading) return ''
    if (!reading.live) return reading.time ? '' : '<span>' + label + ' –</span>'
    return '<span class="' + (reading.open ? 'fwarn' : '') + '">' + label + (reading.open ? ' offen' : ' zu') + '</span>'
  }
  const lastContact = (label, reading) => {
    if (!reading?.time || reading.live) return ''
    if (reading.open && Array.isArray(reading.positions) && reading.positions.length) {
      const names = label === 'Türen'
        ? ['Fahrertür vorne', 'Beifahrertür vorne', 'Tür hinten links', 'Tür hinten rechts']
        : ['Fahrerfenster vorne', 'Beifahrerfenster vorne', 'Fenster hinten links', 'Fenster hinten rechts']
      const lines = reading.positions.filter(p => Number.isInteger(p?.index) && names[p.index] && Number.isFinite(p.time))
        .sort((a, b) => b.time - a.time)
        .map(p => lastContact(names[p.index], { open: true, time: p.time })).join('')
      if (lines) return lines
    }
    const date = new Date(reading.time)
    const day = date.toDateString() === new Date().toDateString() ? '' : date.toLocaleDateString('de-DE') + ' · '
    return small(label + ' zuletzt ' + (reading.open ? 'offen' : 'zu') + ' · ' + day + clock(date) + ' Uhr')
  }
  const locked = state('doors') === 'locked'
  const sw = attr('software'),
    update = state('software') === 'on'
  const lidStatus = (k, label) => {
    const lid = v.lids[k]
    if (!lid) return ''
    const open = lid.value === 'open'
    const text = lid.value ? (lid.live ? '' : 'zuletzt ') + (open ? 'offen' : 'zu') : '–'
    return '<span class="' + (open ? 'fwarn' : '') + '">' + label + ' ' + text + '</span>'
  }
  const holds = ['frunk', 'trunk'].filter((k) => v.lids[k]?.live && state(k) === 'closed')
  return `${body}<div class="fplan">
 <div class="flabel">${contactLabel('Türen', v.contacts.doors)}${contactLabel('Fenster', v.contacts.windows)}</div>
 <div class="flabel right">${lidStatus('frunk', 'Frunk')}${lidStatus('trunk', 'Kofferraum')}</div>
 ${wheels.map((k, i) => (has(k) ? `<div class="ftire ${i % 2 ? 'right' : ''} ${bad[i] ? 'fwarn' : ''}" style="top:${i < 2 ? 48 : 92}px"><b>${fmt(tires[i], 1)}</b> bar${small('Reifen ' + ['VL', 'VR', 'HL', 'HR'][i])}</div>` : '')).join('')}
 <div class="flabel bottom">${has('port') ? '<span class="' + (opened('port') ? 'fwarn' : '') + '">Ladeklappe ' + (opened('port') ? 'offen' : state('port') === 'closed' ? 'zu' : '–') + '</span>' : ''}</div></div>
 ${lastContact('Türen', v.contacts.doors)}${lastContact('Fenster', v.contacts.windows)}
 ${warning ? '<b class="fwarn">Reifendruck prüfen</b>' : ''}
 ${v.moving ? small(join([esc(state('gear')), has('speed') && fmt(v.num('speed')) + ' ' + esc(v.unit('speed') || 'km/h')])) : ''}
 ${v.c.opts.home_only && !v.home ? small('Öffnen nur zu Hause möglich') : ''}
 ${v.contacts.awake && ['locked', 'unlocked'].includes(state('doors')) ? `<div class="flock ${locked ? 'secured' : ''}" data-gesture="doors"><i>${icon(locked ? 'open' : 'lock')}</i>${locked ? 'Verriegelt · Öffnen ›' : 'Offen · Verriegeln ›'}</div>` : ''}
 <div class="factions">${holds.map((k) => `<button data-gesture="${k}">${icon('vehicle')}${k === 'frunk' ? 'Frunk' : 'Kofferraum'}</button>`).join('')}${has('blink') ? action('blink', icon('bulb') + 'Blinken') : ''}${has('horn') ? action('horn', icon('speaker') + 'Hupen') : ''}</div>
 ${line(small(holds.length ? holds.map((k) => (k === 'frunk' ? 'Frunk' : 'Kofferraum')).join('/') + ' · 1 s halten' : ''), small(join([has('odo') && fmt(v.distance('odo')) + ' km', has('software') && (update || sw.installed_version) ? action('software', update ? 'Update ' + esc(sw.latest_version) + ' ›' : 'SW ' + esc(sw.installed_version) + (state('software') === 'off' ? ' ✓' : '')) : esc(state('version'))])))}
 ${toggle(v, 'sentry', 'Wächter-Modus')}${v.windows && has('windows') ? action('windows', 'Fenster schließen', 'fmain') : ''}`
}
export function carCard(m) {
  const cars = m.C.fleet
  if (!cars?.length) return ''
  const index = m.S.carIndex || 0
  const c = cars[index],
    v = readCar(m, c)
  const { value, last } = carSoc(m, c)
  const text = Number.isFinite(value) ? fmt(value) + ' %' : '–'
  const note = last && Number.isFinite(value) ? 'Zuletzt' : v.charging && m.S.online ? 'Lädt' : ''
  return btn(
    'car:' + index,
    icon('vehicle') + text + small(note),
    join([m.esc(c.name), note, text]),
    'glass orb car-orb' + (note === 'Lädt' ? ' charging' : ''),
  )
}
export function carView(m) {
  const { S, C, esc } = m
  if (!C.fleet?.length)
    return (
      '<section class="fleet">' + btn('close', 'Schließen') + 'Kein Tesla-Fleet-Fahrzeug gefunden.</section>'
    )
  const v = readCar(m),
    { c, state, has, raw, sleep } = v,
    t = S.carTab ?? 0
  const stamp = Math.max(
    0,
    ...Object.keys(c.ids)
      .filter((k) => !['online', 'location'].includes(k))
      .map((k) => Date.parse(raw(k).last_updated) || 0),
  )
  const since = Date.parse(raw('online').last_changed)
  const loc = v.home ? 'zu Hause' : state('location') === 'not_home' ? 'Unterwegs' : esc(state('location'))
  const age = stamp && Math.max(0, Math.floor((Date.now() - stamp) / 60000))
  const online = has('online')
    ? sleep
      ? (state('online') === 'off' ? 'offline' : 'schläft') + (since ? ' seit ' + clock(since) : '')
      : ['online', 'on'].includes(state('online'))
        ? '<span class="fgreen">online</span>'
        : 'offline'
    : ''
  return `<section class="fleet">
 <div>${btn('close', '×', 'Schließen', 'fback')}${C.fleet.length > 1 ? '<div class="fchoose">' + C.fleet.map((car, i) => action('choose:' + i, esc(car.name), car === c ? 'active' : '')).join('') + '</div>' : ''}
 ${line('<h1 id="heading" tabindex="-1" autofocus>' + esc(c.name) + '</h1>', has('location') ? `<button class="floc" data-action="fc:location" ${sleep ? 'disabled' : ''}>⌖ ${S.demo ? 'Garage' : loc}</button>` : '')}
 ${small(join([esc(c.model), loc, online, stamp && (sleep ? 'Daten von ' + clock(stamp) : age ? 'vor ' + age + ' min' : 'gerade eben')]))}</div>
 ${has('wake') ? '<button class="fwake" data-gesture="wake">Aufwecken <small>1,2 s halten</small></button>' : ''}
 ${S.waking === c.id ? '<small role="status">Weckt Auto …</small>' : ''}
 ${S.carSigning ? '<a href="/config/integrations/integration/tesla_fleet">Befehl abgelehnt · virtueller Schlüssel fehlt ›</a>' : ''}
 ${S.carNotice ? `<div role="status" class="fwarn">${esc(S.carNotice)}</div>` : ''}
 <fieldset class="fcontrols" ${sleep ? 'disabled inert' : ''}><div class="ftabs">${['Fahrzeug', 'Laden', 'Klima'].map((x, i) => action('tab:' + i, x, t === i ? 'active' : '')).join('')}</div>
 <div class="fcontent" data-key="${t}">${[vehicle, charge, climate][t](v, esc)}</div></fieldset></section>`
}
