import { partyActive } from './home-status.js'
import { icon } from './ui.js'

// HAUS-OPS uses the 80 V stage for Low. Never substitute another fan.
export function routineConfig(c, p, areas, zone, states = {}) {
  const candidates = Object.keys(states)
  function single(domain, pattern) {
    const ids = candidates.filter(
      (id) => id.startsWith(domain + '.') && /trafo|ventilation|lueftung/.test(id) && pattern.test(id),
    )
    return ids.length === 1 ? ids[0] : undefined
  }
  const lowButton = single('input_button', /_(80v?|low)$/)
  const voltage = single('number', /volt(age)?$/)
  if (!c.curated || !Array.isArray(p?.blinds)) return
  const ground = areas.filter((a) => /^(erdgeschoss|eg|ground_floor)$/i.test(a.floor_id))
  const lights = [
    ...new Set(
      c.rooms
        .filter(
          (r) =>
            ground.some((a) => a.area_id === r.id) &&
            !/terrass|außen|aussen|outdoor|garage|balkon|carport|hof/i.test(r.id + ' ' + r.name),
        )
        .flatMap((r) => r.lights),
    ),
  ]
  const pick = (room, device) => {
    const matches = c.rooms
      .filter((r) => room.test(r.id))
      .flatMap((r) => r.lights)
      .filter((id) => lights.includes(id) && device.test(id))
    return matches.length === 1 ? matches[0] : null
  }
  const morning = [
    pick(/^esszimmer$/, /[._](ess)?tisch$/),
    pick(/^kue?che$/, /[._]schrank$/),
    pick(/^esszimmer$/, /[._]fado$/),
  ]
  const covers = ['küche', 'terrasse'].map((label) => {
    const matches = p.blinds.filter((x) => x?.name?.trim().toLowerCase() === label)
    return matches.length === 1 ? matches[0].entity : null
  })
  if (
    !lights.length ||
    new Set(covers).size !== 2 ||
    !covers.every(
      (id) =>
        /^cover\.[a-z0-9_]+$/.test(id) && c.rooms.some((r) => r.cover === id || r.extras?.includes(id)),
    )
  )
    return
  return {
    radio: /^(input_button|script)\.[a-z0-9_]+$/.test(p.music?.radio) ? p.music.radio : null,
    lights,
    morning,
    covers,
    zone,
    lowButton,
    voltage,
    timer: /^timer\.[a-z0-9_]+$/.test(p.timer) ? p.timer : null,
  }
}

export function period(zone, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone, weekday: 'short', hour: '2-digit', hourCycle: 'h23',
  }).formatToParts(now)
  const hour = Number(parts.find(x => x.type === 'hour').value)
  const weekend = ['Sat', 'Sun'].includes(parts.find(x => x.type === 'weekday').value)
  if (hour >= 22 || hour < 5) return 'night'
  return hour < (weekend ? 11 : 10) ? 'morning' : null
}

export function windowKey(zone, mode, now = new Date()) {
  // Shift past midnight into the previous evening while keeping the HA calendar date.
  const date = new Date(now.getTime() - (mode === 'night' ? 6 : 0) * 3600000)
  return mode + '-' + new Intl.DateTimeFormat('sv-SE', { timeZone: zone }).format(date)
}
function marked(S, key, value) {
  try {
    return localStorage.getItem('haus-panel:' + key) === value || S[key] === value
  } catch {
    return S[key] === value
  }
}
function mark(S, key, value) {
  S[key] = value
  try {
    localStorage.setItem('haus-panel:' + key, value)
  } catch {}
}
export function routineCard(C, S) {
  const cfg = C.routine
  if (!cfg || partyActive(C, S)) return ''
  const mode = period(cfg.zone)
  if (!mode || marked(S, 'completed', windowKey(cfg.zone, mode))) return ''
  const night = mode === 'night',
    title = night ? 'Gute Nacht' : 'Guten Morgen',
    symbol = night ? 'moon' : 'sun'
  const description = night
    ? 'EG &amp; Garten aus · Lüftung Low'
    : S.entities[C.sun]?.state === 'below_horizon'
      ? 'Esstisch · Küchenschrank · Fado Esszimmer'
      : 'Licht und Lüftung unverändert'
  const result = S.routineResult?.mode === mode ? S.routineResult.text : ''
  return `<article class="glass notice routine" data-key="routine-${mode}">
 <div class="row"><i class="badge">${icon(symbol)}</i><div><b>${title}</b><small>Küche &amp; Terrasse · Rollos ${night ? 'schließen' : 'öffnen'}</small><small>${description}</small>${!night && cfg.radio ? '<small>RadioEins · Küche</small>' : ''}${C.homeStatus ? '<small>Home-Status → ' + (night ? 'Schlafen' : 'Zuhause') + '</small>' : ''}</div></div>
 <div class="slide" data-slide="routine-${mode}" role="slider" tabindex="0" aria-label="${title} starten" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-disabled="${!!S.runningRoutine || !S.online}"><span>${S.runningRoutine ? 'Wird ausgeführt …' : 'Zum Starten schieben ›'}</span><i>${icon(symbol)}</i></div>
 ${result ? '<small role="status">' + result + '</small>' : ''}</article>`
}

export function steps(m, mode) {
  const { C, state, attr } = m,
    cfg = C.routine,
    night = mode === 'night'
  const commands = []
  const add = (id, service, data, done) => commands.push({ id, service, data, done })
  for (const id of cfg.covers) {
    const target = night ? 0 : 100
    add(
      id,
      night ? 'close_cover' : 'open_cover',
      {},
      () =>
        state(id) === (night ? 'closed' : 'open') &&
        (attr(id).current_position == null || attr(id).current_position === target),
    )
  }
  for (const id of night
    ? cfg.lights
    : state(C.sun) === 'below_horizon'
      ? cfg.morning.filter(Boolean)
      : []) {
    if (night) add(id, 'turn_off', {}, () => state(id) === 'off')
    else {
      if (
        id.startsWith('light.') &&
        attr(id).supported_color_modes?.some((x) =>
          ['brightness', 'color_temp', 'hs', 'xy', 'rgb', 'rgbw', 'rgbww', 'white'].includes(x),
        )
      )
        add(
          id,
          'turn_on',
          { brightness_pct: 30 },
          () => state(id) === 'on' && Math.abs(attr(id).brightness - 76.5) < 3,
        )
      else add(id, 'turn_on', {}, () => state(id) === 'on')
    }
  }
  if (night)
    add(
      cfg.lowButton,
      'press',
      {},
      () => Number(state(cfg.voltage)) === 80 && (!cfg.timer || state(cfg.timer) !== 'active'),
    )
  if (!night && cfg.radio) {
    const key = windowKey(cfg.zone, mode)
    add(cfg.radio, cfg.radio.startsWith('input_button.') ? 'press' : 'turn_on', {}, () =>
      marked(m.S, 'radioSent', key),
    )
  }
  if (C.homeStatus) {
    const option = night ? 'Schlafen' : 'Zuhause'
    add(C.homeStatus, 'select_option', { option }, () => state(C.homeStatus) === option)
  }
  return commands
}

export async function runRoutine(host, mode) {
  const m = host.m,
    { S, C, state, missing } = m,
    cfg = C.routine
  if (
    !cfg ||
    S.settingMode ||
    S.runningRoutine ||
    S.demo ||
    !S.online ||
    !mode ||
    mode !== period(cfg.zone)
  )
    return
  const key = windowKey(cfg.zone, mode)
  if (marked(S, 'completed', key)) return
  S.runningRoutine = true
  S.routineResult = null
  host.queue()
  const sunlight = state(C.sun)
  const commands = steps(m, mode)
  const failed = new Set()
  const send = (id, service, data) =>
    host.hass.callService(id.split('.')[0], service, { ...data, entity_id: id })
  try {
    await Promise.all(
      commands.map(async (cmd) => {
        const { id, service, data, done } = cmd
        if (done()) return
        try {
          if (
            !S.online ||
            !S.entities[id] ||
            state(id) === 'unavailable' ||
            (id !== cfg.lowButton && id !== cfg.radio && missing(id))
          )
            throw Error()
          if (id === cfg.lowButton && cfg.timer && state(cfg.timer) === 'active')
            await send(cfg.timer, 'cancel', {})
          await send(id, service, data)
          if (id === cfg.radio) mark(S, 'radioSent', key)
        } catch {
          failed.add(cmd)
        }
      }),
    )
    // A completed service call does not mean the blind has reached its end stop.
    const deadline = Date.now() + 60000
    while (
      host.isConnected &&
      host.m === m &&
      S.online &&
      Date.now() < deadline &&
      commands.some((c) => !failed.has(c) && !c.done())
    )
      await new Promise((resolve) => setTimeout(resolve, 500))
    const pending = commands.filter((c) => failed.has(c) || !c.done())
    if (mode === 'morning' && !['above_horizon', 'below_horizon'].includes(sunlight))
      pending.push('sun')
    if (mode === 'morning' && sunlight === 'below_horizon')
      pending.push(...cfg.morning.filter((id) => !id))
    const text = pending.length
      ? pending.length + ' nicht bestätigt · Geräte prüfen'
      : 'Alle Zielzustände bestätigt'
    if (!pending.length) mark(S, 'completed', key)
    S.routineResult = { mode, text }
    if (host.m === m && host.isConnected) {
      host.toast(text)
      host.haptic(pending.length ? 'warning' : 'success')
    }
  } finally {
    S.runningRoutine = false
    if (host.m === m) host.queue()
  }
}
