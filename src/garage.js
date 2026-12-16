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
    vehicle: options.gate_vehicle,
    near: options.gate_near || [],
    distance: options.gate_distance,
    direction: options.gate_direction,
  }
  if (cover && /^cover\.[a-z0-9_]+$/.test(cover)) return { ...g, cover }
  if (contacts?.length === 1 && relays?.length === 1 && p.circuits.include?.includes(relays[0]))
    return { ...g, contact: contacts[0].entity, relay: relays[0] }
}

function metres(entity) {
  const factor = { km: 1000, m: 1, mi: 1609.344, ft: 0.3048 }[
    entity?.attributes?.unit_of_measurement || 'm'
  ]
  const value = parseFloat(entity?.state) * factor
  return value >= 0 ? value : Infinity
}
function approaching(g, entities) {
  if (
    g.pairs?.some(
      ([distance, direction]) =>
        entities[direction]?.state === 'towards' && metres(entities[distance]) < 500,
    )
  )
    return true
  const dist = entities[g.distance],
    dir = entities[g.direction]?.state
  if (dir === 'towards' && metres(dist) < 500) return true
  return g.near.some((id) => {
    const e = entities[id],
      a = e?.attributes
    if (!a || ['unavailable', 'unknown', 'home'].includes(e.state)) return false
    if ((a.dir_of_travel || a.direction_of_travel) !== 'towards') return false
    return metres(a.distance == null ? e : { state: a.distance, attributes: a }) < 500
  })
}
const elapsed = (e, now) => Math.max(0, now - Date.parse(e?.last_changed))
function status(g, entities) {
  const e = entities[g.cover || g.contact]
  if (e?.attributes?.jammed || e?.attributes?.obstruction || ['jammed', 'stuck'].includes(e?.state))
    return 'jammed'
  if (g.cover)
    return ['opening', 'closing', 'closed', 'open'].includes(e?.state) ? e.state : 'unavailable'
  if (entities[g.relay]?.state !== 'off') return 'unavailable'
  return e?.state === 'on' ? 'open' : e?.state === 'off' ? 'closed' : 'unavailable'
}
const labels = {
  open: 'Offen',
  closed: 'Geschlossen',
  opening: 'Öffnet …',
  closing: 'Schließt …',
  unavailable: 'Nicht verfügbar',
  jammed: 'Tor klemmt',
}
export function gateView({ C, S }, now = Date.now()) {
  const g = C.gate
  if (!g) return
  const entities = S.entities,
    e = entities[g.cover || g.contact],
    vehicle = entities[g.vehicle]
  const state = status(g, entities),
    age = elapsed(e, now),
    minutes = Math.floor(age / 60000)
  const near = approaching(g, entities)
  const home = vehicle?.state === 'home' && elapsed(vehicle, now) < 180000
  const memory = (S.gateVisit ??= {})
  if (!near) memory.blocked = false
  if (state !== 'closed') {
    memory.until = 0
    memory.blocked = near
  } else {
    if (home) {
      const arrived = Date.parse(vehicle.last_changed)
      if (arrived > Date.parse(e.last_changed) && memory.arrived !== arrived) {
        memory.arrived = arrived
        memory.until = arrived + 300000
      }
      if (near) memory.blocked = true
    }
    if (near && !memory.blocked && !home) {
      memory.until = now + 300000
      memory.arrived = null
    }
    if (!near && memory.near && !memory.arrived && memory.until > 0) memory.until = now + 300000
  }
  memory.near = near
  const away =
    ['Urlaub', 'Unterwegs'].includes(entities[C.homeStatus]?.state) ||
    entities['zone.home']?.state === '0'
  const warning =
    state === 'open' && (age >= g.minutes * 60000 || away || entities[C.sun]?.state === 'below_horizon')
  const fault = ['jammed', 'unavailable'].includes(state)
  const moving = ['opening', 'closing'].includes(state)
  const arrival = state === 'closed' && memory.until > now
  const severity = fault
    ? 'red'
    : warning
      ? entities[C.homeStatus]?.state === 'Zuhause' && !away
        ? 'yellow'
        : 'red'
      : ''
  const title = arrival
    ? 'Willkommen · Garage'
    : state === 'closed'
      ? 'Garage öffnen'
      : warning && Number.isFinite(minutes)
        ? 'Garage seit ' + minutes + ' min offen'
        : 'Garage · ' + labels[state]
  return {
    state,
    arrival,
    warning,
    fault,
    moving,
    severity,
    title,
    minutes,
    position: e?.attributes?.current_position,
    features: e?.attributes?.supported_features,
  }
}

function can(g, view, command) {
  if (command === 'stop') return !!g.cover && !!(view.features & 8)
  if (command === 'open')
    return view.state === 'closed' && (!g.cover || view.features == null || !!(view.features & 1))
  return (
    command === 'close' &&
    view.state === 'open' &&
    (g.cover ? view.features == null || !!(view.features & 2) : !!g.relay)
  )
}
export function garageCard(m, details = false, v = gateView(m)) {
  if (!v) return ''
  const {
    C: { gate: g },
    S,
  } = m
  const { minutes: n, moving, position, arrival } = v
  const age = !Number.isFinite(n)
    ? ''
    : n < 1
      ? 'gerade eben'
      : n < 60
        ? 'vor ' + n + ' min'
        : 'vor ' + Math.floor(n / 60) + ' h'
  const command = can(g, v, 'open') ? 'open' : can(g, v, 'close') ? 'close' : null
  const opening = command === 'open'
  const text = opening ? 'Zum Öffnen schieben ›' : '‹ Zum Schließen schieben'
  const disabled = !S.online || !!S.gateBusy || (!S.demo && !S.signedIn)
  const slide = command
    ? `<div class="slide gate-slide ${command}" data-slide="gate-${command}" role="slider" aria-label="${text}" aria-disabled="${disabled}" aria-valuenow="0" aria-valuemin="0" aria-valuemax="100"><span>${text}</span><i>${icon(opening ? 'open' : 'lock')}</i></div>`
    : ''
  const fill = moving
    ? `<div class="gate-fill ${Number.isFinite(position) ? '' : 'unknown'}" style="width:${Number.isFinite(position) ? Math.max(0, Math.min(100, position)) : 40}%"></div>`
    : ''
  const heading = details
    ? 'Garagentor · ' + labels[v.state]
    : command === 'close'
      ? 'Garage schließen'
      : opening
        ? 'Garage öffnen'
        : v.title
  const sub = details
    ? 'Letzte Änderung · ' + age
    : command === 'close'
      ? v.warning
        ? v.title
        : 'Tor offen'
      : arrival
        ? 'Willkommen · Tor geschlossen'
        : v.fault
          ? 'Antrieb und Verbindung prüfen'
          : v.state === 'closed'
            ? 'Tor geschlossen'
            : moving && Number.isFinite(position)
              ? position + ' % offen'
              : ''
  const stop = moving && can(g, v, 'stop') ? btn('gateStop', 'Stopp', '', 'chip') : ''
  return `<article class="glass notice gate ${v.severity}" data-key="gate-${v.state}">${fill}<b>${heading}</b>${sub ? '<small>' + sub + '</small>' : ''}${slide}${stop}</article>`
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
  if (!can(g, view, command)) return
  if (command === 'stop' && !['opening', 'closing'].includes(view.state) && !S.gateMotion) return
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
  const token = {}
  S.gateBusy = token
  host.queue()
  const stop = command === 'stop'
  const message = stop
    ? 'Stopp gesendet'
    : g.relay
      ? command === 'open'
        ? 'Öffnungsimpuls gesendet'
        : 'Schließimpuls gesendet'
      : command === 'open'
        ? 'Garage öffnet …'
        : 'Garage schließt …'
  function clear() {
    if (S.gateBusy !== token) return
    S.gateBusy = null
    S.gateMotion = false
    host.gatePill?.remove()
    host.queue()
  }
  try {
    if (S.demo) {
      if (g.cover)
        S.entities[g.cover] = {
          ...live[g.cover],
          state: command === 'close' ? 'closed' : 'open',
          last_changed: new Date().toISOString(),
        }
    } else if (g.cover) await host.hass.callService('cover', command + '_cover', { entity_id: g.cover })
    else await host.hass.callService('switch', 'turn_on', { entity_id: g.relay })
    if (host.m !== m || S.gateBusy !== token || !host.isConnected) return
    host.haptic('success')
    host.gatePill?.remove()
    const stoppable = !stop && can(g, view, 'stop')
    S.gateMotion = stoppable
    const pill = (host.gatePill = document.createElement(stoppable ? 'button' : 'div'))
    pill.className = 'undo gate-pill'
    pill.setAttribute('role', stoppable ? 'button' : 'status')
    pill.textContent = message + (stoppable ? ' · Stopp' : '')
    if (stoppable) pill.dataset.action = 'gateStop'
    host.app.append(pill)
    setTimeout(clear, 5000)
    host.queue()
  } catch {
    clear()
    host.haptic('warning')
    host.toast('Garagenbefehl fehlgeschlagen · Zugriff und Zustand prüfen')
  }
}
