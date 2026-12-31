import { contactChanges, mqttGate, localTime, habitAt, timeline, clockLabel, dismissHabit } from './gate-history.js'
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
  if (options.gate_impulse || options.gate_contact) {
    if (
      !/^(switch|button|script)\.[a-z0-9_]+$/.test(options.gate_impulse) ||
      !/^binary_sensor\.[a-z0-9_]+$/.test(options.gate_contact)
    )
      return
    return { ...g, relay: options.gate_impulse, contact: options.gate_contact, paired: true }
  }
  if (cover && /^cover\.[a-z0-9_]+$/.test(cover)) return { ...g, cover }
  if (contacts?.length === 1 && relays?.length === 1 && p.circuits.include?.includes(relays[0]))
    return { ...g, contact: contacts[0].entity, relay: relays[0] }
}

const labels = {
  moving: 'In Bewegung',
  closed: 'Zu',
  open: 'Offen',
  opening: 'Öffnet',
  closing: 'Schließt',
  stopped: 'Gestoppt · teilweise offen',
  jammed: 'Tor klemmt',
  unavailable: 'Messung unterbrochen',
}
export const gateDirect = 'sensor.haus_panel_gate_direct'
function impulseMode(g, entities) {
  return !!g.relay && !!g.contact && (g.paired || entities[gateDirect]?.state === g.contact)
}
function relayReady(g, entities) {
  const e = entities[g.relay]
  return g.relay.startsWith('button.') ? !!e && e.state !== 'unavailable' : e?.state === 'off'
}
function impulseState(g, S, entities, now) {
  const stop = now < S.stopUntil,
    pause = now < S.pulseUntil
  const contact = entities[g.contact]
  const state = status(g, entities)
  const command =
    S.stopped || S.travel?.expired || S.travel?.unknown
      ? 'pulse'
      : state === 'closed'
        ? 'open'
        : state === 'open'
          ? 'close'
          : 'pulse'
  return {
    stop,
    command,
    disabled:
      !!S.gateBusy ||
      pause ||
      !S.online ||
      (!S.signedIn && !S.demo) ||
      !relayReady(g, entities) ||
      state === 'jammed' ||
      !!contact?.attributes?.restored ||
      (!stop && !!S.travel && !S.travel.expired),
    refresh: pause ? S.pulseUntil : stop ? Math.min(now + 250, S.stopUntil) : null,
  }
}
function impulseControl({ stop, disabled, command }) {
  if (stop)
    return (
      '<button class="chip impulse-stop" data-action="gateStop" ' +
      (disabled ? 'disabled' : '') +
      '>Stopp</button>'
    )
  return gateHold(command, disabled)
}
function stateAtEnd(g, live, trip) {
  const e = live[g.contact]
  return status(g, live) === 'closed' && (trip.command === 'close' || timestamp(e) > trip.start)
}
function travelSeconds(g, S, command) {
  if (command === 'open' && g.openSeconds) return g.openSeconds
  return (g.learn && S.gateStats?.seconds) || g.seconds || 8
}
async function sendImpulse(host, g, S, live, command) {
  const now = Date.now(),
    control = impulseState(g, S, live, now)
  if (control.stop && S.travel && stateAtEnd(g, live, S.travel)) return
  if (control.disabled || command !== (control.stop ? 'stop' : control.command)) return
  const token = {},
    seconds = travelSeconds(g, S, command)
  S.gateBusy = token
  S.pulseUntil = now + 1000
  S.stopUntil = control.stop ? 0 : now + seconds * 1000
  if (!control.stop) {
    S.travel = { command, start: now, unknown: command === 'pulse', direct: true }
    S.stopped = null
  }
  host.clearUndo()
  host.haptic('light')
  host.queue()
  try {
    const domain = g.relay.split('.')[0]
    if (!S.demo)
      await host.hass.callService(domain, domain === 'button' ? 'press' : 'turn_on', {
        entity_id: g.relay,
      })
    else if (!control.stop) {
      const trip = S.travel
      setTimeout(() => {
        if (S.travel !== trip) return
        live[g.contact] = {
          ...live[g.contact],
          state: command === 'open' ? 'on' : 'off',
          last_changed: new Date().toISOString(),
        }
        host.queue()
      }, seconds * 1000)
    }
    if (control.stop) {
      S.travel = null
      S.stopped = { time: Date.now(), contact: live[g.contact]?.last_changed }
    }
  } catch {
    if (!control.stop) {
      S.travel = null
      S.stopUntil = 0
    }
    host.toast('Impuls nicht bestätigt · Tor prüfen')
  } finally {
    if (S.gateBusy === token) S.gateBusy = null
    host.queue()
  }
}
export const gateCheck = 'sensor.haus_panel_gate_check'
export function gateBackup(g, entities) {
  const [primary, backup] = (entities[gateCheck]?.state || '').split('|')
  if (
    g?.contact &&
    primary === g.contact &&
    backup !== primary &&
    /^binary_sensor\.[a-z0-9_]+$/.test(backup)
  )
    return backup
}
function source(g, entities, now) {
  if (!g.contact) return g
  const p = entities[g.contact]
  if (
    !['unknown', 'unavailable'].includes(p?.state) ||
    p.attributes?.jammed ||
    p.attributes?.obstruction
  )
    return g
  const backup = gateBackup(g, entities)
  if (!backup) return g
  const [, , value, seconds] = entities[gateCheck].state.split('|')
  const age = now - Number(seconds) * 1000
  const b = entities[backup]
  if (
    !(age >= 0 && age < 20000) ||
    b?.attributes?.device_class !== 'garage_door' ||
    !['on', 'off'].includes(value) ||
    b.state !== value ||
    b.attributes.restored ||
    !(timestamp(b) <= Number(seconds) * 1000 + 999)
  )
    return g
  return { ...g, contact: backup, confirm: true }
}
function status(g, entities) {
  const e = entities[g.cover || g.contact]
  if (e?.attributes?.restored) return 'unavailable'
  if (e?.attributes?.jammed || e?.attributes?.obstruction || ['jammed', 'stuck'].includes(e?.state))
    return 'jammed'
  if (g.cover) return Object.hasOwn(labels, e?.state) ? e.state : 'unavailable'
  if (!relayReady(g, entities) && entities[g.relay]?.state !== 'on') return 'unavailable'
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
  let active = source(g, S.entities, now)
  const mqtt = mqttGate(g, S.entities)
  const primary = S.entities[g.contact]
  // Only the display may use this fallback. Never infer freshness from the door's
  // last change: a closed gate may stay closed for days.
  let mqttExpires
  if (
    mqtt &&
    S.online &&
    (!primary || ['unknown', 'unavailable'].includes(primary.state)) &&
    !primary?.attributes?.jammed &&
    !primary?.attributes?.obstruction
  ) {
    const backup = S.entities[mqtt.contact],
      uptime = S.entities[mqtt.uptime]
    const updated = Date.parse(uptime?.last_updated)
    if (
      backup?.attributes?.device_class === 'garage_door' &&
      !backup.attributes.restored &&
      !backup.attributes.jammed &&
      !backup.attributes.obstruction &&
      ['on', 'off'].includes(backup.state) &&
      !uptime?.attributes?.restored &&
      uptime?.state &&
      Number.isFinite(Number(uptime.state)) &&
      updated <= now &&
      now < updated + 65000
    ) {
      active = { ...g, contact: mqtt.contact }
      mqttExpires = updated + 65000
    }
  }
  const e = S.entities[active.cover || active.contact],
    relay = S.entities[g.relay],
    sun = S.entities[C.sun]
  const raw = S.online ? status(active, S.entities) : 'unavailable'
  const changed = timestamp(e),
    position = Number.isFinite(e?.attributes?.current_position)
      ? Math.min(100, Math.max(0, e.attributes.current_position))
      : null
  const last = rememberGate(g, S, raw, changed, now)
  const previousGate = S.lastGate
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
  if (S.travel && g.relay && raw === 'closed' && changed > S.travel.start && S.travel.command === 'open')
    S.travel = null
  const trip = S.travel
  const seconds = travelSeconds(g, S, trip?.command ?? (raw === 'closed' ? 'open' : 'close'))
  if (trip?.pulse && relay?.state === 'off' && timestamp(relay) > trip.start)
    trip.reset ??= relay.last_changed
  let state = raw,
    progress = 0,
    timeout = false,
    remaining = 0
  if (trip?.direct && raw === 'jammed') {
    S.stopUntil = 0
    S.travel = null
  } else if (trip?.unknown) {
    const elapsed = (now - trip.start) / 1000
    if (raw === 'closed' && changed > trip.start) {
      S.travel = null
      S.stopUntil = 0
    } else if (elapsed >= seconds) {
      S.travel = null
      if (raw !== 'closed') S.stopped = { time: now, unknown: true }
    } else {
      state = 'moving'
      remaining = Math.ceil(seconds - elapsed)
      progress = elapsed / seconds
    }
  } else if (trip && (trip.direct || raw !== 'unavailable') && raw !== 'jammed') {
    const opening = trip.command === 'open',
      elapsed = Math.max(0, (now - trip.start) / 1000)
    const target = opening ? 'open' : 'closed'
    if (moving(raw)) trip.reported = true
    // A single closed-limit contact opens as soon as the door leaves the floor.
    const arrived = raw === target && (!opening || !g.relay || elapsed >= seconds || position === 100)
    if (arrived || (trip.reported && !moving(raw))) {
      S.travel = null
      if (arrived && (!g.relay || !opening)) S.gateEnd = true
    } else {
      state = opening ? 'opening' : 'closing'
      remaining = Math.max(0, Math.ceil(seconds - elapsed))
      timeout = elapsed >= seconds + 15
      if (timeout && trip.direct) trip.expired = true
      progress =
        position == null
          ? Math.min(0.95, elapsed / seconds)
          : (opening ? position : 100 - position) / 100
    }
  }
  if (S.stopped) {
    if (
      (raw === 'closed' && (!S.stopped.contact || changed > Date.parse(S.stopped.contact))) ||
      (raw === 'open' && position === 100) ||
      (moving(raw) && changed > S.stopped.time)
    )
      S.stopped = null
    else if (!['unavailable', 'jammed'].includes(raw)) state = 'stopped'
  }
  if (!S.travel && S.stopUntil) S.stopUntil = 0
  if (timeout && trip?.direct) state = raw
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
  const info =
    state === 'moving'
      ? 'Fahrt · noch ca. ' + remaining + ' s'
      : timeout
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
  const iconMotion = gateIconMotion(S, state, previousGate, trip, now, timeout)
  const impulse = impulseMode(g, S.entities) ? impulseState(g, S, S.entities, now) : null
  const candidate = impulse ? null : habitAt(m, now)
  if (state === 'closed' && candidate) S.habitShown = candidate.value
  const recent = state === 'open' && age < 2 * minute && candidate && S.habitShown === candidate.value
  if (state === 'open' && candidate && age >= 2 * minute && S.habitShown === candidate.value) {
    dismissHabit(m, now)
    S.habitShown = null
  }
  const habit = !notice && (state === 'closed' || recent) ? candidate : null
  return {
    state,
    iconMotion,
    impulse,
    warning,
    reason,
    notice,
    habit,
    fault,
    timeout,
    moving: moving(state) || state === 'moving',
    seconds,
    remaining,
    changed,
    raw,
    position,
    minutes,
    checkExpires:
      mqttExpires ??
      (active !== g ? Number(S.entities[gateCheck].state.split('|')[3]) * 1000 + 20000 : null),
    lastState: offline ? last?.state : undefined,
    info:
      state === 'stopped' && g.relay
        ? 'Stopp gesendet · Tor prüfen'
        : offline
          ? lastLabel(last, now, g.zone)
          : active !== g
            ? info + ' · MQTT'
            : info,
    title: offline ? 'Garage · Letzter Stand' : title,
    progress,
    now,
    features: e?.attributes?.supported_features,
    pulseStop: pulseStop(g, S, S.entities, raw, now),
    blocked: !!g.relay && relay?.state !== 'off',
    severity: timeout ? 'yellow' : notice || fault ? 'red' : '',
  }
}

// A relay pulse is directional only while the original trip is still in progress.
function pulseStop(g, S, entities, raw, now) {
  const trip = S.travel,
    relay = entities[g.relay]
  if (!g.relay || !trip?.pulse || S.gateBusy || raw !== 'open' || relay?.state !== 'off') return false
  const reset = timestamp(relay),
    elapsed = now - trip.start
  const seconds = travelSeconds(g, S, trip.command)
  return (
    reset > trip.start &&
    reset <= trip.start + 3000 &&
    reset <= now &&
    elapsed >= 1000 &&
    elapsed < seconds * 1000 &&
    (!trip.reset || trip.reset === relay.last_changed)
  )
}
export function can(g, v, command) {
  if (command === 'stop') return v.pulseStop || (!!g.cover && !!(v.features & 8))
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
// The visual travel time is independent of relay guards and position estimates.
const iconDuration = 15000
function gateIconMotion(S, state, previous, trip, now, timeout) {
  const end = state === 'open' || state === 'closed'
  if (timeout || (!moving(state) && !end)) {
    S.gateIcon = null
    return
  }
  if (moving(state)) {
    S.gateIcon = { target: state === 'opening' ? 'open' : 'closed', start: trip?.start ?? now }
  } else if (S.gateIcon?.target !== state) {
    // An external remote can change a binary contact without an app command.
    S.gateIcon = (previous === 'open' || previous === 'closed') && previous !== state
      ? { target: state, start: now } : null
  }
  if (!S.gateIcon) return
  const fraction = Math.max(0, Math.min(1, (now - S.gateIcon.start) / iconDuration))
  if (end && fraction === 1) S.gateIcon = null
  return { open: state === 'opening' || state === 'open' ? fraction : 1 - fraction, active: fraction < 1 }
}

function symbol(v, large = false) {
  const open = v.iconMotion?.open ?? (v.lastState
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
            : 0)
  if (large) return `<svg class="gate-drawing" aria-hidden="true" viewBox="0 0 180 106" fill="none"><path d="M5 99H175" stroke="#94abba" stroke-width="2"/><path d="M16 98V29L90 6L164 29V98" fill="#43576a" stroke="#96a7b5" stroke-width="2"/><path d="M7 30L90 4L173 30" stroke="#c7dce9" stroke-width="5" stroke-linecap="round"/><rect x="28" y="31" width="124" height="67" fill="#0c1421"/><path d="M43 97V78L53 73L63 54H117L127 73L137 78V97Z" fill="#364759"/><path d="M60 72L68 59H112L120 72Z" fill="#172334"/><path d="M51 83H65M115 83H129" stroke="#ffcd84" stroke-width="5"/><g class="gate-panel" style="transform:scaleY(${1 - open * .95})"><rect x="28" y="31" width="124" height="67" fill="#889ead"/><path d="M28 44H152M28 57H152M28 70H152M28 83H152" stroke="#43556a" stroke-width="2"/><path d="M80 90H100" stroke="#293b49" stroke-width="4" stroke-linecap="round"/><path d="M28 97H152" stroke="#ffcb78" stroke-width="3"/></g></svg>`
  return `<span class="garage-icon"><svg viewBox="0 0 32 32" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M3 28V11L16 4l13 7v17h-4V13H7v15z"/><svg x="8" y="13" width="16" height="15" overflow="hidden"><path style="transform:translateY(-${open * 15}px)" d="M0 2H16M0 6H16M0 10H16M0 14H16"/></svg></svg></span>`
}
export function gateHold(cmd, disabled) {
  const title = { open: 'Öffnen', close: 'Schließen', pulse: 'Impuls' }[cmd]
  return `<button class="gate-hold gate-${cmd}" data-gate-hold="${cmd}" aria-disabled="${disabled}" ${disabled ? 'disabled' : ''} aria-label="Garagentor · ${title} · 1 Sekunde halten"><b>${cmd === 'pulse' ? 'Impuls senden' : 'Garage ' + title.toLowerCase()}</b><span>1 s halten</span></button>`
}
export function garageCard(m, details = false, v = gateView(m)) {
  if (!v || m.C.child) return ''
  const {
    C: { gate: g },
    S,
  } = m
  const { minutes: n, habit: c, notice, moving: travel, state } = v
  const controls = v.impulse
    ? impulseControl(v.impulse)
    : travel
      ? can(g, v, 'stop')
        ? btn('gateStop', 'Stopp', '', 'chip')
        : ''
      : state === 'stopped' && g.relay
        ? ''
        : v.fault
          ? gateHold(v.lastState === 'open' ? 'close' : 'open', true)
          : ['open', 'close']
              .filter((cmd) => can(g, { ...v, blocked: false }, cmd))
              .map((cmd) => gateHold(cmd, v.blocked || !!S.gateBusy || (!S.demo && !S.signedIn)))
              .join('')
  const fill = travel ? `<div class="gate-fill ${state}" style="width:${v.progress * 100}%"></div>` : ''
  const cls = 'glass gate ' + v.severity
  if (!details && c)
    return `<section class="gate-soon"><h3>Gleich dran</h3><article data-key="gate-habit" class="glass notice gate gate-habit"><div>${symbol(v)}<div><b>${state === 'open' ? 'Garage offen' : 'Garage öffnen?'}</b><small>meist um ${clockLabel(c.center)} · ${c.weekend ? 'am Wochenende' : 'werktags'}</small></div><small>← heute nicht</small></div>${timeline(c)}${controls}</article></section>`
  if (!details) {
    const title = v.fault || v.timeout ? v.title : state === 'closed' ? 'Geschlossen'
      : state === 'moving' ? 'In Fahrt' : state === 'open' && !notice ? 'Geöffnet'
      : notice && !travel ? v.title : labels[state] || v.title
    const info = v.timeout ? 'Bitte Tor prüfen' : travel && v.remaining ? 'Noch ca. ' + v.remaining + ' s'
      : v.warning && !travel ? v.reason : v.info
    const meter = travel ? `<div class="gate-meter"><div style="width:${v.progress * 100}%"></div></div>` : ''
    return `<article class="${cls} gate-preview" data-key="gate-pill">
      <button class="gate-head" data-action="security"><span><small>GARAGENTOR</small><b>${title}</b><small>${info}</small></span>${symbol(v, true)}</button>
      ${meter}${controls}</article>`
  }
  const today = localTime(v.now, g.zone).day
  const rows = contactChanges(S.gateEvents || [])
    .filter((x) => localTime(x.time, g.zone).day === today && Object.hasOwn(labels, x.state))
    .reverse()
  const age = !Number.isFinite(n)
    ? '–'
    : n < 1
      ? 'gerade eben'
      : n < 60
        ? 'vor ' + n + ' min'
        : 'vor ' + Math.floor(n / 60) + ' h'
  return `<article class="${cls} notice" data-key="gate-details">${fill}<b>Garagentor · ${v.info}</b><small>${v.impulse ? 'Impuls ohne Richtungsprüfung · Stopp nur bei Bewegung' : state === 'unavailable' ? 'Aktueller Torstatus unbestätigt · Bedienung gesperrt' : 'Letzte Änderung · ' + age}</small>${controls}<details class="gate-log"><summary>Verlauf von heute</summary>${rows.map((x) => '<small>' + localTime(x.time, g.zone).hm + ' · ' + labels[x.state] + (x.mqtt ? ' · MQTT' : '') + '</small>').join('') || (S.gateHistoryError ? 'Verlauf nicht verfügbar' : S.loadingGate ? 'Lädt …' : 'Keine Änderungen')}</details></article>`
}
export function confirmGate(host) {
  const request = host.pendingGate
  host.pendingGate = null
  if (host.detail?.[0] !== 'gateConfirm' || request?.model !== host.m) return
  if (request.security) host.show('security')
  else host.close()
  if (Date.now() > request.expires) return host.toast('Bestätigung abgelaufen · Erneut halten')
  return gateCommand(host, request.command, request)
}
export async function gateCommand(host, command, confirmation, fromHold = false) {
  const m = host.m,
    {
      C: { gate: g },
      S,
    } = m
  if (m.C.child || !g || !S.online || document.hidden || !host.isConnected || (command !== 'stop' && S.gateBusy))
    return
  const live = S.demo ? S.entities : host.hass?.states
  if (!live || (!S.demo && !host.hass?.user?.id)) return
  if (impulseMode(g, live) !== impulseMode(g, S.entities)) return
  if (impulseMode(g, live)) {
    if (command !== 'stop' && (fromHold || confirmation)) {
      const control = impulseState(g, S, live, Date.now())
      if (control.disabled || control.stop || control.command !== command) return
      const snapshot = JSON.stringify([g.contact, g.relay, live[g.contact]?.state,
        live[g.contact]?.last_changed, live[g.relay]?.last_changed])
      if (fromHold) {
        const request = { security: host.detail?.[0] === 'security', model: m, command,
          snapshot, expires: Date.now() + 15000 }
        if (!host.show) {
          const label = { open: 'Garage öffnen', close: 'Garage schließen', pulse: 'Impuls ohne Richtungsprüfung senden' }[command]
          if (window.confirm(label + '? Nur bei freier Sicht und freiem Torbereich bestätigen.') && Date.now() <= request.expires)
            return gateCommand(host, command, request)
          return
        }
        host.pendingGate = request
        host.show('gateConfirm')
        return
      }
      if (confirmation.snapshot !== snapshot || confirmation.command !== command)
        return host.toast('Torstatus geändert · Erneut prüfen')
    }
    return sendImpulse(host, g, S, live, command)
  }
  if (confirmation?.snapshot) return
  if (command === 'pulse' || (g.relay && S.stopUntil && command === 'stop')) return
  const active = source(g, live, Date.now())
  const sensor = active.cover || active.contact
  const view = { state: status(active, live), features: live[g.cover]?.attributes?.supported_features }
  if (g.relay && live[g.relay]?.state !== 'off') return
  if (S.travel && command !== 'stop') return
  if (S.stopped && g.relay && view.state !== 'closed') return
  if (S.stopped && view.state === 'open') view.state = 'stopped'
  view.pulseStop = pulseStop(g, S, live, view.state, Date.now())
  if (!can(g, view, command)) return
  if (command === 'stop' && !['opening', 'closing'].includes(view.state) && !S.travel) return
  const changed = live[sensor]?.last_changed
  const relayChanged = live[g.relay]?.last_changed
  const direct = g.relay && gateBackup(g, live) && live[gateCheck].state.split('|')[4] === 'direct'
  if (
    fromHold || confirmation ||
    (!direct && ((command === 'open' && active.confirm) || (command === 'close' && g.relay)))
  ) {
    if (!confirmation) {
      host.pendingGate = {
        security: host.detail?.[0] === 'security',
        model: m,
        command,
        sensor,
        changed,
        relayChanged,
        expires: Date.now() + 15000,
      }
      host.show('gateConfirm')
      return
    }
    if (
      confirmation.command !== command ||
      confirmation.sensor !== sensor ||
      confirmation.changed !== changed ||
      confirmation.relayChanged !== relayChanged
    )
      return host.toast('Torstatus geändert · Erneut prüfen')
  }
  if (host.detail?.[0] !== 'security') host.close()
  host.clearUndo()
  const stop = command === 'stop',
    start = Date.now(),
    token = {}
  S.gateBusy = token
  if (!stop) {
    S.stopped = null
    S.travel = { command, start, pulse: !!g.relay && !!(direct || gateBackup(g, live)) }
  }
  if (stop && g.relay) S.travel.pulse = false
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
