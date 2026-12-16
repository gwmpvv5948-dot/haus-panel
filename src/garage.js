import { localTime, habitAt, timeline, clockLabel, dismissHabit } from './gate-history.js'
import { icon, btn } from './ui.js'

export function garageConfig(p, options = {}, states = {}) {
  const covers = Object.keys(states).filter(
    (id) => id.startsWith('cover.') && states[id]?.attributes?.device_class === 'garage',
  )
  const cover = options.gate_cover || (covers.length === 1 ? covers[0] : null)
  const contacts = p?.access?.filter?.(
    (x) => x?.name === 'Garagentor' && /^binary_sensor\.[a-z0-9_]+$/.test(x.entity),
  )
  const relays = p?.circuits?.protected?.filter?.((id) => /^switch\.[a-z0-9_]*garagentor$/.test(id))
  const g = {
    minutes: options.gate_minutes ?? 10,
    confirm: options.gate_confirm ?? true,
    seconds: options.gate_seconds ?? 8,
    learn: options.gate_learn ?? true,
    sunset: options.gate_sunset ?? true,
    habit: options.gate_habit ?? true,
  }
  if (cover && /^cover\.[a-z0-9_]+$/.test(cover)) return { ...g, cover }
  if (contacts?.length === 1 && relays?.length === 1 && p.circuits.include?.includes(relays[0]))
    return { ...g, contact: contacts[0].entity, relay: relays[0] }
}

const labels = {
  closed: 'Zu',
  open: 'Offen',
  opening: 'Öffnet',
  closing: 'Schließt',
  stopped: 'Gestoppt · teilweise offen',
  jammed: 'Tor klemmt',
  unavailable: 'Messung unterbrochen',
}
function status(g, entities) {
  const e = entities[g.cover || g.contact]
  if (e?.attributes?.jammed || e?.attributes?.obstruction || ['jammed', 'stuck'].includes(e?.state))
    return 'jammed'
  if (g.cover) return Object.hasOwn(labels, e?.state) ? e.state : 'unavailable'
  if (!['on', 'off'].includes(entities[g.relay]?.state)) return 'unavailable'
  return e?.state === 'on' ? 'open' : e?.state === 'off' ? 'closed' : 'unavailable'
}
const timestamp = (e) => Date.parse(e?.last_changed)
const moving = (s) => s === 'opening' || s === 'closing'
const minute = 60000
// Display only. Commands always recheck the live contact and relay.
function rememberGate(g, S, raw, changed, now) {
  const key =
    S.gateUser && !S.demo ? 'haus-panel:last-gate:' + S.gateUser + ':' + (g.cover || g.contact) : null
  const valid = (x) =>
    x &&
    Object.hasOwn(labels, x.state) &&
    x.state !== 'unavailable' &&
    Number.isFinite(x.time) &&
    x.time <= now
  if (key && !S.gateCacheRead) {
    S.gateCacheRead = true
    try {
      const saved = JSON.parse(localStorage.getItem(key))
      if (valid(saved)) S.gateReading = saved
    } catch {}
  }
  const contact = S.online && g.contact ? S.entities[g.contact]?.state : null
  const state = contact === 'on' ? 'open' : contact === 'off' ? 'closed' : raw
  const live = state !== 'unavailable'
  const reading = live
    ? {
        state,
        time: Number.isFinite(changed)
          ? changed
          : S.gateReading?.state === state
            ? S.gateReading.time
            : now,
      }
    : S.gateEvents?.findLast(valid)
  if (!reading) return S.gateReading
  const prior = S.gateReading
  if (
    prior &&
    ((!live && prior.time >= reading.time) ||
      (prior.state === reading.state && prior.time === reading.time))
  )
    return prior
  S.gateReading = { state: reading.state, time: reading.time }
  if (key)
    try {
      localStorage.setItem(key, JSON.stringify(S.gateReading))
    } catch {}
  return S.gateReading
}
function lastLabel(reading, now, zone) {
  if (!reading) return 'Noch kein Torstatus'
  const { day, hm } = localTime(reading.time, zone)
  const date = day === localTime(now, zone).day ? '' : day.split('-').reverse().join('.') + ' '
  const label = {
    closed: 'zu',
    open: 'offen',
    opening: 'öffnend',
    closing: 'schließend',
    stopped: 'gestoppt',
    jammed: 'blockiert',
  }[reading.state]
  return 'Zuletzt ' + label + ' · ' + date + hm
}
export function gateView(m, now = Date.now()) {
  const { C, S } = m,
    g = C.gate
  if (!g) return
  const e = S.entities[g.cover || g.contact],
    relay = S.entities[g.relay],
    sun = S.entities[C.sun]
  const raw = S.online ? status(g, S.entities) : 'unavailable'
  const changed = timestamp(e),
    position = Number.isFinite(e?.attributes?.current_position)
      ? Math.min(100, Math.max(0, e.attributes.current_position))
      : null
  const last = rememberGate(g, S, raw, changed, now)
  const seconds = (g.learn && S.gateStats?.seconds) || g.seconds || 8
  if (raw !== S.lastGate && raw !== 'unavailable') {
    if (S.lastGate && Number.isFinite(changed)) {
      const rows = (S.gateEvents ??= [])
      if (!rows.length || rows.at(-1).time < changed) rows.push({ time: changed, state: raw })
    }
    S.lastGate = raw
  }
  if (raw === 'unavailable') {
    S.gateOffline ??= S.online
      ? Math.min(
          now,
          (!e || (!g.cover && !['on', 'off'].includes(relay?.state)) ? timestamp(relay) : changed) ||
            now,
        )
      : now
  } else S.gateOffline = null
  if (
    moving(raw) &&
    !S.stopped &&
    (!S.travel || S.travel.command !== (raw === 'opening' ? 'open' : 'close'))
  ) {
    S.travel = { command: raw === 'opening' ? 'open' : 'close', start: changed || now, reported: true }
  }
  if (
    S.travel &&
    g.relay &&
    raw === 'closed' &&
    changed > S.travel.start &&
    S.travel.command === 'open'
  )
    S.travel = null
  const trip = S.travel
  let state = raw,
    progress = 0,
    timeout = false,
    remaining = 0
  if (trip && raw !== 'unavailable' && raw !== 'jammed') {
    const opening = trip.command === 'open',
      elapsed = Math.max(0, (now - trip.start) / 1000)
    const target = opening ? 'open' : 'closed'
    if (moving(raw)) trip.reported = true
    const arrived = raw === target && (!opening || !g.relay || elapsed >= seconds)
    if (arrived || (trip.reported && !moving(raw))) {
      S.travel = null
      if (arrived && (!g.relay || !opening)) S.gateEnd = true
    } else {
      state = opening ? 'opening' : 'closing'
      remaining = Math.max(0, Math.ceil(seconds - elapsed))
      timeout = elapsed >= seconds + 15
      progress =
        position == null
          ? Math.min(0.95, elapsed / seconds)
          : (opening ? position : 100 - position) / 100
    }
  }
  if (S.stopped) {
    if (
      raw === 'closed' ||
      (raw === 'open' && position === 100) ||
      (moving(raw) && changed > S.stopped.time)
    )
      S.stopped = null
    else if (!['unavailable', 'jammed'].includes(raw)) state = 'stopped'
  }
  const age = Math.max(0, now - changed),
    minutes = Math.floor(age / minute)
  const dark = g.sunset !== false && sun?.state === 'below_horizon'
  const warning = ['open', 'stopped'].includes(state) && (age >= g.minutes * minute || dark)
  const offline = state === 'unavailable'
  const fault = offline || state === 'jammed'
  const notice =
    warning || timeout || state === 'jammed' || (offline && now - S.gateOffline >= 30 * minute)
  const time = (t) => (Number.isFinite(t) ? localTime(t, g.zone).hm : '–')
  const reason = [dark ? 'dunkel seit ' + time(timestamp(sun)) : '', 'offen seit ' + time(changed)]
    .filter(Boolean)
    .join(' · ')
  const title = timeout
    ? 'Tor meldet keinen Endzustand'
    : warning && Number.isFinite(minutes)
      ? 'Garage seit ' + minutes + ' min offen'
      : 'Garage · ' + labels[state]
  const info = timeout
    ? 'Bitte Tor prüfen'
    : moving(state)
      ? labels[state] +
        ' … ' +
        (position != null
          ? position + ' % offen'
          : remaining
            ? (g.relay ? 'noch ca. ' : 'noch ') + remaining + ' s'
            : 'gleich fertig …')
      : state === 'closed'
        ? 'Zu · seit ' + time(changed)
        : state === 'open' && Number.isFinite(minutes)
          ? 'Offen · seit ' + minutes + ' min'
          : labels[state]
  const candidate = habitAt(m, now)
  if (state === 'closed' && candidate) S.habitShown = candidate.value
  const recent = state === 'open' && age < 2 * minute && candidate && S.habitShown === candidate.value
  if (state === 'open' && candidate && age >= 2 * minute && S.habitShown === candidate.value) {
    dismissHabit(m, now)
    S.habitShown = null
  }
  const habit = !notice && (state === 'closed' || recent) ? candidate : null
  return {
    state,
    warning,
    reason,
    notice,
    habit,
    fault,
    timeout,
    moving: moving(state),
    position,
    minutes,
    lastState: offline ? last?.state : undefined,
    info: offline ? lastLabel(last, now, g.zone) : info,
    title: offline ? 'Garage · Letzter Stand' : title,
    progress,
    now,
    features: e?.attributes?.supported_features,
    blocked: !!g.relay && relay?.state !== 'off',
    severity: timeout ? 'yellow' : notice || fault ? 'red' : '',
  }
}

function can(g, v, command) {
  if (command === 'stop') return !!g.cover && !!(v.features & 8)
  if (v.blocked) return false
  if (command === 'open')
    return (
      ['closed', 'stopped'].includes(v.state) && (!g.cover || v.features == null || !!(v.features & 1))
    )
  return (
    command === 'close' &&
    ['open', 'stopped'].includes(v.state) &&
    (g.cover ? v.features == null || !!(v.features & 2) : !!g.relay)
  )
}
function symbol(v) {
  const open = v.lastState
    ? v.lastState === 'open'
      ? 1
      : v.lastState === 'closed'
        ? 0
        : 0.5
    : v.moving
      ? v.state === 'opening'
        ? v.progress
        : 1 - v.progress
      : v.position != null
        ? v.position / 100
        : v.state === 'open'
          ? 1
          : v.state === 'stopped'
            ? 0.5
            : 0
  return `<span class="garage-icon"><svg viewBox="0 0 32 32" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M3 28V11L16 4l13 7v17h-4V13H7v15z"/><svg x="8" y="13" width="16" height="15" overflow="hidden"><path style="transform:translateY(-${open * 15}px)" d="M0 2H16M0 6H16M0 10H16M0 14H16"/></svg></svg></span>`
}
function slide(cmd, short, disabled) {
  const open = cmd === 'open'
  const text = short
    ? open
      ? 'Öffnen ›'
      : '‹ Schließen'
    : open
      ? 'Zum Öffnen schieben ›'
      : '‹ Zum Schließen schieben'
  return `<div class="slide gate-slide ${cmd}" data-slide="gate-${cmd}" role="slider" aria-label="${open ? 'Zum Öffnen schieben' : 'Zum Schließen schieben'}" aria-disabled="${disabled}" aria-valuenow="0" aria-valuemin="0" aria-valuemax="100"><span>${text}</span><i>${icon(open ? 'open' : 'lock')}</i></div>`
}
export function garageCard(m, details = false, v = gateView(m)) {
  if (!v) return ''
  const {
    C: { gate: g },
    S,
  } = m
  const { minutes: n, habit: c, notice, moving: travel, state } = v
  const compact = !details && !notice && !c && state !== 'stopped'
  const controls = travel
    ? can(g, v, 'stop')
      ? btn('gateStop', 'Stopp', '', 'chip')
      : ''
    : v.fault
      ? slide(v.lastState === 'open' ? 'close' : 'open', compact, true)
      : ['open', 'close']
          .filter((cmd) => can(g, { ...v, blocked: false }, cmd))
          .map((cmd) => slide(cmd, compact, v.blocked || !!S.gateBusy || (!S.demo && !S.signedIn)))
          .join('')
  const fill = travel ? `<div class="gate-fill ${state}" style="width:${v.progress * 100}%"></div>` : ''
  const cls = 'glass gate ' + v.severity
  const head = (title, sub) =>
    `<button class="gate-head" data-action="security">${symbol(v)}<span><b>${title}</b><small>${sub}</small></span></button>`
  if (compact)
    return `<article class="${cls} gate-compact" data-key="gate-pill">${fill}${head('Garage', v.info)}${controls}</article>`
  if (!details && c)
    return `<section class="gate-soon"><h3>Gleich dran</h3><article data-key="gate-habit" class="glass notice gate gate-habit"><div>${symbol(v)}<div><b>${state === 'open' ? 'Garage offen' : 'Garage öffnen?'}</b><small>meist um ${clockLabel(c.center)} · ${c.weekend ? 'am Wochenende' : 'werktags'}</small></div><small>← heute nicht</small></div>${timeline(c)}${controls}</article></section>`
  if (!details)
    return `<article class="${cls} notice gate-alert" data-key="gate-alert">${fill}${head(v.title, v.warning ? v.reason : v.info)}${controls}</article>`
  const today = localTime(v.now, g.zone).day
  const rows = (S.gateEvents || [])
    .filter((x) => localTime(x.time, g.zone).day === today && Object.hasOwn(labels, x.state))
    .reverse()
  const age = !Number.isFinite(n)
    ? '–'
    : n < 1
      ? 'gerade eben'
      : n < 60
        ? 'vor ' + n + ' min'
        : 'vor ' + Math.floor(n / 60) + ' h'
  return `<article class="${cls} notice" data-key="gate-details">${fill}<b>Garagentor · ${v.info}</b><small>${state === 'unavailable' ? 'Aktueller Torstatus unbestätigt · Bedienung gesperrt' : 'Letzte Änderung · ' + age}</small>${controls}<details class="gate-log"><summary>Verlauf von heute</summary>${rows.map((x) => '<small>' + localTime(x.time, g.zone).hm + ' · ' + labels[x.state] + '</small>').join('') || (S.gateHistoryError ? 'Verlauf nicht verfügbar' : S.loadingGate ? 'Lädt …' : 'Keine Änderungen')}</details></article>`
}
export function confirmGate(host) {
  const request = host.pendingGate
  host.pendingGate = null
  if (host.detail?.[0] !== 'gateConfirm' || request?.model !== host.m) return
  host.close()
  if (Date.now() > request.expires) return host.toast('Bestätigung abgelaufen · Erneut schieben')
  return gateCommand(host, request.command, request)
}
export async function gateCommand(host, command, confirmation) {
  const m = host.m,
    {
      C: { gate: g },
      S,
    } = m
  if (!g || !S.online || document.hidden || !host.isConnected || (command !== 'stop' && S.gateBusy))
    return
  const live = S.demo ? S.entities : host.hass?.states
  if (!live || (!S.demo && !host.hass?.user?.id)) return
  const view = { state: status(g, live), features: live[g.cover]?.attributes?.supported_features }
  if (g.relay && live[g.relay]?.state !== 'off') return
  if (S.travel && command !== 'stop') return
  if (S.stopped && view.state === 'open') view.state = 'stopped'
  if (!can(g, view, command)) return
  if (command === 'stop' && !['opening', 'closing'].includes(view.state) && !S.travel) return
  const changed = live[g.cover || g.contact]?.last_changed
  const relayChanged = live[g.relay]?.last_changed
  if ((command === 'open' && g.confirm) || (command === 'close' && g.relay)) {
    if (!confirmation) {
      host.pendingGate = { model: m, command, changed, relayChanged, expires: Date.now() + 15000 }
      host.show('gateConfirm')
      return
    }
    if (
      confirmation.command !== command ||
      confirmation.changed !== changed ||
      confirmation.relayChanged !== relayChanged
    )
      return host.toast('Torstatus geändert · Erneut prüfen')
  }
  host.close()
  host.clearUndo()
  const stop = command === 'stop',
    start = Date.now(),
    token = {}
  S.gateBusy = token
  if (!stop) {
    S.stopped = null
    S.travel = { command, start }
  }
  host.haptic('light')
  host.queue()
  try {
    if (S.demo) {
      if (g.cover)
        S.entities[g.cover] = {
          ...live[g.cover],
          state: stop ? 'stopped' : command === 'close' ? 'closed' : 'open',
          last_changed: new Date().toISOString(),
        }
    } else if (g.cover) await host.hass.callService('cover', command + '_cover', { entity_id: g.cover })
    else await host.hass.callService('switch', 'turn_on', { entity_id: g.relay })
    if (host.m !== m || S.gateBusy !== token) return
    if (stop) {
      S.travel = null
      S.stopped = { time: Date.now() }
      S.gateEnd = false
    }
  } catch {
    if (S.gateBusy === token) {
      if (!stop) S.travel = null
      host.haptic('warning')
      host.toast('Garagenbefehl fehlgeschlagen · Zugriff und Zustand prüfen')
    }
  } finally {
    if (S.gateBusy === token) S.gateBusy = null
    host.queue()
  }
}
