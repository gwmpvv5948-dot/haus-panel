import { gateView, gateCommand, can, slide } from './garage.js'
import { localTime, normalizeHistory, contactChanges } from './gate-history.js'
import { icon, btn } from './ui.js'

const paths = {
  shield: 'M12 2 3 6v6q0 7 9 10 9-3 9-10V6Z',
  secure: 'M12 2 3 6v6q0 7 9 10 9-3 9-10V6Z M8 12l3 3 5-6',
  door: 'M3 22h18M6 22V3h12v19M14 13h.5',
  window: 'M3 3h18v18H3z M12 3v18M3 12h18',
  garage: 'M2 21V8L12 2l10 6v13',
  check: 'M4 13l5 5L20 6',
}
function glyph(k, size = 21, closed = 1) {
  if (!paths[k]) return icon(k, size)
  return `<svg width="${size}" height="${size}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/>${k === 'garage' ? '<path style="transform-origin:50% 40%;transform:scaleY(' + closed + ');transition:transform .25s linear" d="M5 10h14M5 13h14M5 16h14M5 19h14"/>' : ''}</svg>`
}
const aliases = {
  KU: 'Küche',
  AZ: 'Arbeitszimmer',
  WZ: 'Wohnzimmer',
  EZ: 'Esszimmer',
  SZ: 'Schlafzimmer',
  FL: 'Flur',
}
export function securePeriod(m, now = Date.now()) {
  const { C, state } = m,
    mode = state(C.homeStatus)
  const hour = Math.floor(localTime(now, C.gate?.zone || C.securityZone).minute / 60)
  const after = Number(C.security_options?.night_hour ?? 22)
  const away = ['Unterwegs', 'Urlaub', 'Abwesend'].includes(mode)
  return {
    away,
    critical:
      away ||
      ['Schlafen', 'Nacht'].includes(mode) ||
      (after < 6 ? hour >= after && hour < 6 : hour >= after || hour < 6),
  }
}
export function sensorInfo(m, id) {
  const { C, attr } = m,
    a = attr(id),
    opts = C.security_options || {}
  const raw = C.names?.[id] || a.friendly_name || id.split('.')[1].replaceAll('_', ' ')
  const kind = id.startsWith('lock.')
    ? 'motor'
    : a.device_class === 'lock' || /türschloss|riegelkontakt/i.test(raw)
      ? 'bolt'
      : a.device_class === 'window' || /fenster/i.test(raw) || C.windows?.includes(id)
        ? 'window'
        : 'door'
  let name = raw.replace(/^(fenster|tür)\s+|\s+(fenster|tür)$/gi, '').trim()
  if (kind === 'bolt' && /haustür|türschloss/i.test(raw)) name = 'Haustür'
  const code = name.toUpperCase()
  return { id, kind, name: opts.names?.[id] || opts.aliases?.[code] || C.roomAliases?.[code] || aliases[code] || name }
}
export function securityState(m, v = gateView(m), now = Date.now()) {
  const { C, S, attr } = m
  const { away, critical } = securePeriod(m, now)
  const gateId = C.gate?.cover || C.gate?.contact
  const rows = [...new Set([...m.contacts, ...C.locks])]
    .filter((id) => id !== gateId && !C.security_options?.hidden?.includes(id))
    .map((id) => {
      const row = sensorInfo(m, id),
        s = S.entities[id]?.state
      const motor = row.kind === 'motor',
        bolt = row.kind === 'bolt'
      const offline =
        !S.online ||
        !!attr(id).restored ||
        !(motor ? ['locked', 'unlocked', 'jammed', 'locking', 'unlocking'] : ['off', 'on']).includes(s)
      const open = !offline && (motor ? s !== 'locked' : s === 'on')
      const red = open && (motor || bolt || (row.kind === 'window' ? away || m.rain() : critical))
      return { ...row, s, open, offline, red }
    })
  rows.sort(
    (a, b) =>
      ['door', 'window', 'bolt', 'motor'].indexOf(a.kind) -
      ['door', 'window', 'bolt', 'motor'].indexOf(b.kind),
  )
  const items = [...rows]
  if (v)
    items.push({
      id: gateId,
      kind: 'garage',
      name: 'Garagentor',
      offline: v.state === 'unavailable',
      open: v.state !== 'unavailable' && (v.state !== 'closed' || v.timeout),
      red: v.state === 'jammed',
    })
  const open = items.filter((x) => x.open),
    offline = items.filter((x) => x.offline)
  const red = open.find((x) => x.kind === 'bolt' && x.red) || open.find((x) => x.red),
    moving = v?.moving && !v.timeout
  const total = items.length,
    secured = total - open.length - offline.length
  const tone = red ? 'red' : open.length || offline.length || !total ? 'amber' : 'green'
  const title =
    red?.kind === 'bolt'
      ? red.name + ' nicht abgeschlossen'
      : red?.kind === 'door'
        ? red.name + ' offen'
        : moving
          ? v.state === 'opening'
            ? 'Garage öffnet'
            : v.state === 'closing'
              ? 'Garage schließt'
              : 'Garage in Bewegung'
          : open.length
            ? open.length + ' offen'
            : offline.length
              ? offline.length + ' ohne Signal'
              : total
                ? 'Alles gesichert'
                : 'Keine Sensoren'
  const subtitle =
    [
      ...open.map((x) => (x.kind === 'bolt' ? x.name + '-Schloss' : x.name)),
      ...(offline.length ? [offline.length + ' ohne Signal'] : []),
    ].join(' · ') ||
    [
      rows.some((x) => x.kind === 'door') ? 'Türen zu' : '',
      rows.some((x) => x.kind === 'window') ? 'Fenster zu' : '',
      v ? 'Garage zu' : '',
    ]
      .filter(Boolean)
      .join(' · ')
  return { rows, items, total, secured, tone, title, subtitle, moving }
}
const time = (m, t) => (Number.isFinite(t) ? localTime(t, m.C.gate?.zone || m.C.securityZone).hm : '')
function since(m, t) {
  return time(m, t) ? ' · seit ' + time(m, t) : ''
}
export function gateDirection(v) {
  if (v.impulse) return v.impulse.command
  return v.state === 'closed' ? 'open' : v.state === 'open' ? 'close' : null
}
function garage(host, v) {
  if (!v) return ''
  const { m } = host,
    { S, C } = m,
    g = C.gate
  const direction = gateDirection(v)
  const run = v.moving && !v.timeout
  const disabled =
    !S.online ||
    S.gateBusy ||
    (!S.demo && !S.signedIn) ||
    (v.impulse ? v.impulse.disabled : !can(g, v, direction))
  const status = v.timeout
    ? 'Tor meldet keinen Endzustand'
    : {
        opening: 'Öffnet …',
        closing: 'Schließt …',
        moving: 'In Bewegung …',
        open: 'Offen' + since(m, v.changed),
        closed: 'Zu' + since(m, v.changed),
        stopped: S.stopped?.unknown ? 'Position unbestätigt' : 'Gestoppt · teilweise offen',
        jammed: 'Tor klemmt',
        unavailable: 'Keine Verbindung',
      }[v.state]
  const closed = v.iconMotion ? 1 - v.iconMotion.open :
    v.state === 'closed'
      ? 1
      : v.state === 'open'
        ? 0
        : run
          ? v.state === 'closing'
            ? v.progress
            : 1 - v.progress
          : 0.5
  if (C.child) return `<article class="sc-card sc-gate ${v.state === 'closed' ? '' : v.state === 'jammed' ? 'red' : 'amber'}"><div class="sc-row"><i class="sc-icon">${glyph('garage',26,closed)}</i><div><b>Garagentor</b><small>${status}</small></div></div></article>`
  let controls = ''
  if (run) {
    const stop = v.impulse ? v.impulse.stop : can(g, v, 'stop')
    controls = `<div class="sc-run"><div><strong>${v.remaining ? 'noch ' + v.remaining + ' s' : 'Warte auf Kontakt'}</strong><small>Geschätzt aus Fahrzeit</small></div>${stop ? '<button class="sc-stop" data-action="gateStop" ' + (v.impulse?.disabled || S.gateBusy ? 'disabled' : '') + '>Stopp</button>' : ''}</div><div class="sc-progress"><i style="width:${v.progress * 100}%"></i></div>`
  } else if (direction && v.state !== 'jammed') {
    const markup =
      direction === 'pulse'
        ? `<div class="slide gate-slide" role="slider" aria-label="Impuls senden" aria-disabled="${!!disabled}" aria-valuenow="0" aria-valuemin="0" aria-valuemax="100" data-slide="gate-pulse"><span>Impuls senden ›</span><i>${glyph('garage')}</i></div>`
        : slide(direction, false, !!disabled).replace(/<i>.*?<\/i>/, '<i>' + glyph('garage') + '</i>')
    controls =
      markup.replace('role="slider"', 'tabindex="0" role="slider" aria-describedby="sc-assist"') +
      '<span class="sc-assist" id="sc-assist">Mit Eingabetaste oder Doppeltipp Bestätigung öffnen</span>'
  } else if (g.cover && v.state === 'stopped') {
    controls = ['open', 'close']
      .filter((k) => can(g, v, k))
      .map((k) => slide(k, false, !!S.gateBusy || (!S.demo && !S.signedIn)))
      .join('')
  }
  const tech = g.relay
    ? 'Impuls-Antrieb ohne Richtungsmeldung · Richtung aus Torkontakt · Fahrzeit ca. ' +
      v.seconds +
      ' s. Nur bei sichtbarer Bewegung stoppen. Bei Stillstand kann der Impuls das Tor starten.'
    : 'Torsteuerung mit Zustandsmeldung · Fahrzeit ca. ' + v.seconds + ' s.'
  return `<article class="sc-card sc-gate ${v.state === 'closed' ? '' : v.state === 'jammed' ? 'red' : 'amber'}"><div class="sc-row"><i class="sc-icon">${glyph('garage', 26, closed)}</i><div><b>Garagentor</b><small>${status}</small></div><button class="sc-info" aria-label="Technik zum Garagentor" aria-expanded="${!!S.scTech}" data-action="sc:tech">i</button></div>${S.scTech ? '<p>' + tech + '</p>' : ''}${controls}</article>`
}
function eventRows(m, items, data, start) {
  const events = []
  for (const x of items) {
    const raw = normalizeHistory(data?.[x.id] || [], {})
    for (const e of contactChanges(raw)) {
      const lock = ['motor', 'bolt'].includes(x.kind)
      if (e.time < start || !['open', 'closed', 'on', 'off', 'locked', 'unlocked'].includes(e.state))
        continue
      const open = ['open', 'on', 'unlocked'].includes(e.state)
      events.push({
        time: e.time,
        label:
          (lock ? x.name + '-Schloss' : x.kind === 'garage' ? 'Garage' : x.name) +
          (open ? (lock ? ' entriegelt' : ' auf') : lock ? ' verriegelt' : ' zu'),
        category: lock ? 'door' : x.kind,
        key: e.time + '-' + x.id,
      })
    }
  }
  return events.sort((a, b) => a.time - b.time)
}
const historyDuration = 24 * 60 * 60 * 1000
export async function securityHistory(host) {
  const m = host.m,
    { S } = m
  if (S.scLoading) return
  const { items } = securityState(m)
  const now = Date.now(),
    start = now - historyDuration
  S.scError = false
  S.scLoading = true
  try {
    if (S.demo) {
      S.scEvents = eventRows(
        m,
        items,
        Object.fromEntries(
          items
            .filter((x) => ['garage', 'bolt'].includes(x.kind))
            .map((x) => [x.id, [S.entities[x.id]]]),
        ),
        start,
      )
      return
    }
    const data = items.length
      ? await host.hass.callWS({
          type: 'history/history_during_period',
          entity_ids: items.map((x) => x.id),
          start_time: new Date(start).toISOString(),
          end_time: new Date(now).toISOString(),
          include_start_time_state: true,
          no_attributes: true,
          significant_changes_only: false,
        })
      : {}
    S.scEvents = eventRows(m, items, data, start)
  } catch {
    S.scError = true
    S.scEvents = []
  } finally {
    S.scLoading = false
    if (host.m === m) host.queue()
  }
}
function historyView(m) {
  const { S, esc } = m,
    now = Date.now(),
    start = now - historyDuration,
    rows = (S.scEvents || []).filter((e) => e.time >= start && e.time <= now),
    n = rows.length
  const pos = (t) => ((t - start) / historyDuration) * 100
  const ticks = Array.from({ length: 9 }, (_, i) => time(m, start + i * historyDuration / 8))
  const label = (e) => time(m, e.time) + ' ' + esc(e.label)
  const selected = rows.find((e) => e.key === S.scSelected)
  const status = S.scLoading
    ? 'Lädt …'
    : S.scError
      ? 'Nicht verfügbar'
      : n + (n === 1 ? ' Ereignis' : ' Ereignisse')
  const header = `<button class="sc-row" aria-expanded="${!!S.scHistory}" data-action="sc:history"><b>Verlauf · 24 h</b><span>${status} ${S.scHistory ? '⌃' : '›'}</span></button>`
  if (!S.scHistory) return `<article class="sc-card sc-history">${header}</article>`
  const entry = (e) => `<span class="sc-${e.category}">${label(e)}</span>`
  const marker = (e) => `<button aria-label="${label(e)}" aria-pressed="${e === selected}" class="sc-${e.category}" data-action="sc:event:${esc(e.key)}" style="left:${pos(e.time)}%"></button>`
  return `<article class="sc-card sc-history">${header}
    <div class="sc-events sc-legend"><span class="sc-door">Türen</span><span class="sc-window">Fenster</span><span class="sc-garage">Garage</span></div>
    ${selected ? `<div class="sc-events" role="status">${entry(selected)}</div>` : ''}
    <div class="sc-scroll" dir="rtl"><div class="sc-day" dir="ltr">
      <div class="sc-axis"><i style="left:100%"></i>${rows.map(marker).join('')}</div>
      <div class="sc-ticks">${ticks.map((h) => '<span>' + h + '</span>').join('')}</div>
    </div></div>
    <div class="sc-events">${rows.slice(-2).reverse().map(entry).join('')}</div></article>`
}

export function securityView(host) {
  const { m } = host,
    { S, C, esc } = m,
    v = gateView(m)
  const { rows, total, secured, tone, title, subtitle, moving } = securityState(m, v)
  const cards = rows
    .filter((x) => x.open && ['bolt', 'motor'].includes(x.kind))
    .map((x) => {
      const door = rows.find(
        (y) =>
          y.kind === 'door' &&
          !y.offline &&
          (y.name === x.name ||
            (y.id === C.door && x.kind === 'bolt' && /haustuer|riegelkontakt/.test(x.id))),
      )
      const when = time(m, Date.parse(S.entities[x.id]?.last_changed))
      const hint =
        (door ? 'Tür ist ' + (door.open ? 'offen' : 'zu') + ' · ' : '') +
        (when ? 'unverriegelt seit ' + when : 'unverriegelt')
      const motor = x.kind === 'motor'
      return `<article class="sc-card red"><div class="sc-row"><i class="sc-icon">${glyph('open')}</i><div><b>${esc(x.name)} nicht abgeschlossen</b><small>${hint}</small></div></div>${C.child ? '' : motor ? (x.s === 'unlocked' ? `<div class="slide" role="slider" tabindex="0" data-slide="${x.id}" aria-valuenow="0" aria-valuemin="0" aria-valuemax="100" aria-label="Zum Verriegeln schieben"><span>Zum Verriegeln schieben ›</span><i>${icon('lock')}</i></div>` : '<p>Schloss prüfen</p>') : '<p>Bitte von Hand abschließen</p>'}</article>`
    })
    .join('')
  const tiles = rows
    .filter((x) => !(x.open && ['bolt', 'motor'].includes(x.kind)))
    .sort((a, b) => Number(b.open) - Number(a.open))
    .map((x) => {
      const lock = ['motor', 'bolt'].includes(x.kind)
      const state = x.offline ? 'kein Signal' : x.open ? 'offen' : lock ? 'verriegelt' : 'zu'
      if (C.child) return `<div class="sc-card sc-tile ${x.offline ? 'offline' : x.red ? 'red' : x.open ? 'amber' : ''}"><span>${glyph(lock ? 'lock' : x.kind, 17)}<em>${state}</em></span><b>${esc(x.name)}</b></div>`
      return btn(
        'sc:sensor:' + x.id,
        `<span>${glyph(lock ? 'lock' : x.kind, 17)}<em>${x.open || x.offline ? state : glyph('check', 15)}</em></span><b>${esc(x.name)}</b>`,
        esc(x.name) + (lock ? ' Schloss' : '') + ' · ' + state,
        'sc-card sc-tile ' + (x.offline ? 'offline' : x.red ? 'red' : x.open ? 'amber' : ''),
      )
    })
    .join('')
  return `<div class="sc"><header><h2 id="heading" tabindex="-1" autofocus>Sicherheit</h2>${btn('close', icon('close'), 'Schließen', 'sc-close')}</header><div class="sc-body">
 <div role="status" class="sc-card sc-summary sc-row ${tone} ${moving ? 'running' : ''}">${glyph(tone === 'green' ? 'secure' : 'shield', 27)}<div><b>${esc(title)}</b><small>${esc(subtitle)}</small></div><div><b>${secured}/${total}</b><small>gesichert</small></div></div>
 ${m.state(C.alarm) === 'triggered' ? '<div class="sc-card red">Alarm ausgelöst</div>' : ''}
 ${cards}${garage(host, v)}${tiles ? '<section><h3>Türen &amp; Fenster</h3><div class="sc-grid">' + tiles + '</div></section>' : ''}
 ${historyView(m)}</div></div>`
}
export function openSecurity(host) {
  const { S } = host.m
  S.scSelected = null
  S.scTech = S.scHistory = false
  securityHistory(host)
}
export function securityAction(host, action, id) {
  const { S } = host.m
  if (action === 'tech') S.scTech = !S.scTech
  if (action === 'history') {
    S.scSelected = null
    S.scHistory = !S.scHistory
    if (S.scHistory) securityHistory(host)
  }
  if (action === 'event') S.scSelected = S.scSelected === id ? null : id
  if (action === 'sensor') {
    if (S.demo) return host.toast('Sensorverlauf nur in Home Assistant')
    host.close()
    return host.emit('hass-more-info', { entityId: id })
  }
  host.queue()
}
export function bindSecurity(host, signal) {
  function assist(e) {
    const el = e.target.closest('.sc [data-slide]')
    if (!el || (e.type === 'click' ? e.detail !== 0 : !['Enter', ' '].includes(e.key))) return
    e.preventDefault()
    e.stopImmediatePropagation()
    if (e.repeat || el.ariaDisabled === 'true' || !el.isConnected) return
    const id = el.dataset.slide
    if (
      !window.confirm(
        el.ariaLabel + ' – bestätigen?' + (id.startsWith('gate-') ? ' Torbereich vorher prüfen.' : ''),
      )
    )
      return
    if (!el.isConnected || host.detail?.[0] !== 'security') return
    if (id.startsWith('gate-')) return gateCommand(host, id.slice(5))
    if (host.m.C.locks.includes(id) && host.m.state(id) === 'unlocked') host.secure(id)
  }
  for (const type of ['keydown', 'click'])
    host.shadowRoot.addEventListener(type, assist, { signal, capture: true })
}
export function demoSecurity() {
  const demoContacts = {
    'binary_sensor.haustuer': ['Haustür', 'door'],
    'binary_sensor.terrasse': ['Terrasse', 'door'],
    'binary_sensor.garagentuer': ['Garagentür', 'door'],
    'binary_sensor.ku': ['KU Fenster', 'window'],
    'binary_sensor.ca': ['CA Fenster', 'window'],
    'binary_sensor.az': ['AZ Fenster', 'window'],
    'binary_sensor.riegel': ['Türschloss', 'lock'],
    'binary_sensor.garagentor': ['Garagentor', 'garage_door'],
  }
  const ids = Object.keys(demoContacts)
  return {
    demoContacts,
    locks: [],
    door: ids[0],
    watched: ids.filter((id) => demoContacts[id][1] !== 'window'),
    windows: ids.slice(3, 6),
    gate: {
      contact: ids.at(-1),
      relay: 'switch.demo_tor',
      seconds: 8,
      minutes: 10,
      paired: true,
      habit: false,
    },
  }
}
