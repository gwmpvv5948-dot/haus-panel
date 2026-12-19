import { co2Warning } from './air.js'
import { icon, btn } from './ui.js'
import { localTime } from './gate-history.js'
export const stages = [
  ['Aus', 0, 0, '#a1a7be', 'power', 'aus'],
  ['Normal', 80, 60, '#4fc3f7', 'breeze', 'Low'],
  ['Stufe 1', 150, 110, '#5ee0a0', 'breeze', 'mittel'],
  ['Stufe 2', 175, 160, '#a78bfa', 'breeze', 'stark'],
  ['Max', 230, 220, '#ff9b5a', 'breeze', 'dauerhaft'],
]
const minute = 60000
export function configureVent(c, profile, states) {
  const v = profile?.ventilation
  if (
    !v ||
    !Array.isArray(v.buttons) ||
    !/^number\.[a-z0-9_]+$/.test(v.voltage) ||
    v.buttons?.length !== 5 ||
    !v.buttons.every((x) => /^input_button\.[a-z0-9_]+$/.test(x))
  )
    return
  const timer = c.vent_timer || v.timer || c.timer
  if (!/^timer\.[a-z0-9_]+$/.test(timer)) return
  c.vent = {
    ...v,
    timer,
    humidityName: c.vent_humidity ? null : v.humidityName,
    humidity: c.vent_humidity || v.humidity,
    filter: c.vent_filter || v.filter,
    plan: c.vent_plan || v.plan,
    co2: c.vent_co2 || v.co2,
    max: c.vent_max ?? 120,
    turbo: Math.min(c.vent_minutes ?? 20, c.vent_max ?? 120),
    threshold: c.vent_threshold ?? 1000,
    suggest: c.vent_suggest !== false,
  }
  const row = states[v.voltage]
  if (row && row.state !== 'unknown' && row.state !== 'unavailable') c.vent.reload = !!v.reload
}
export function ringMinutes(angle, max = 120) {
  const raw = (Math.max(0, Math.min(360, angle)) * max) / 360
  const snap = [15, 30, 45, 60, 90, 120, max].find((n) => n <= max && Math.abs(n - raw) <= 3.5)
  return snap ?? Math.min(max, Math.round(raw / 5) * 5)
}
export function advance(angle, prev, next) {
  const delta = ((next - prev + 540) % 360) - 180
  return Math.max(0, Math.min(360, angle + delta))
}
export function rising(samples, now) {
  let i = samples.length - 1
  if (i < 2 || now - samples[i][0] > 10 * minute) return 0
  const last = samples[i]
  while (
    i > 0 &&
    samples[i][1] >= samples[i - 1][1] &&
    samples[i][0] - samples[i - 1][0] <= 15 * minute
  )
    i--
  return samples.length - i >= 3 && last[1] > samples[i][1]
    ? Math.floor((last[0] - samples[i][0]) / minute)
    : 0
}
function sources(m) {
  const v = m.C.vent
  return v.co2 ? [v.co2] : [...new Set(m.C.rooms.map((r) => r.co2).filter(Boolean))]
}
export async function trend(host) {
  const m = host.m,
    v = m?.C.vent,
    now = Date.now()
  if (!v || !v.suggest || !m.S.online || m.S.demo || v.loading) return
  const ids = sources(m).filter((id) => m.num(id) > v.threshold)
  v.trends = {}
  if (!ids.length) return
  v.loading = true
  try {
    const rows = await host.hass.callWS({
      type: 'history/history_during_period',
      entity_ids: ids,
      start_time: new Date(now - 2 * 3600000).toISOString(),
      end_time: new Date(now).toISOString(),
      no_attributes: true,
      significant_changes_only: false,
    })
    for (const id of ids) {
      const samples = (rows[id] || []).map((r) => [1000 * (r.lu ?? r.lc), Number(r.s)])
      v.trends[id] = rising(samples, now)
    }
    host.queue()
  } catch {
  } finally {
    v.loading = false
  }
}
function memory(v, key, value) {
  try {
    const name = 'haus-panel.vent.' + v.voltage + '.' + key
    if (value != null) localStorage.setItem(name, String(value))
    return Number(localStorage.getItem(name)) || 0
  } catch {
    return 0
  }
}
function rawState(m, now) {
  const v = m.C.vent
  const base = stages.findIndex((s) => Math.abs(s[1] - m.num(v.voltage)) < 1)
  const timer = m.state(v.timer),
    active = timer === 'active'
  const end = active ? Date.parse(m.attr(v.timer).finishes_at) : 0
  const locked =
    !m.S.online ||
    m.missing(v.voltage) ||
    base < 0 ||
    !['active', 'idle', 'paused'].includes(timer) ||
    (active && !Number.isFinite(end))
  if (!locked && v.last !== base) {
    v.last = base
    memory(v, 'last', base + 1)
  }
  return {
    base: locked ? (v.last ?? Math.max(0, memory(v, 'last') - 1)) : base,
    end,
    locked,
    minutes: active ? Math.max(0, Math.ceil((end - now) / minute)) : 0,
  }
}
export function ventState(m, now = Date.now()) {
  const v = m.C.vent,
    raw = rawState(m, now)
  const job = raw.locked ? null : v.preview || v.job
  const base = job?.level ?? raw.base
  const minutes = raw.locked ? 0 : (job?.minutes ?? raw.minutes)
  const level = minutes ? 4 : base
  const end = job ? now + minutes * minute : raw.end
  return { base, level, minutes, end, locked: raw.locked }
}
export function staleAir(m, now = Date.now()) {
  return staleAirHint(m, now)?.html || ''
}
export function staleAirHint(m, now = Date.now()) {
  const v = m.C.vent
  if (
    !v?.suggest ||
    now < (v.dismissed ?? memory(v, 'until')) ||
    rawState(m, now).locked ||
    rawState(m, now).minutes ||
    rawState(m, now).base === 4
  )
    return null
  const id = sources(m)
    .filter((id) => m.num(id) >= co2Warning && m.num(id) > v.threshold && v.trends?.[id] >= 20)
    .sort((a, b) => m.num(b) - m.num(a))[0]
  if (!id) return null
  const room = m.C.airSources?.[id] || m.C.rooms.find((r) => r.co2 === id)?.name
  return { room, html: `<div class="vent-hint" data-vent-hint><div data-action="luft" role="link" tabindex="0"><b>Luft verbraucht</b><small>${room ? m.esc(room) + ' · ' : ''}CO₂ ${m.fmt(m.num(id), 0, 'ppm')} · steigt seit ${v.trends[id]} min</small></div>${btn('vent:boost', 'Turbo ' + v.turbo + ' min')}${btn('vent:dismiss', '×', 'Vorschlag ausblenden')}</div>` }
}
export function syncVent(host) {
  const m = host.m,
    v = m.C.vent
  if (!v) return
  const live = rawState(m, Date.now()),
    job = v.job
  if (!job) return
  if (live.locked) return job.finish(false)
  if (
    job.sent &&
    (job.level == null || live.base === job.level) &&
    (job.minutes === 0 ? m.state(v.timer) === 'idle' : Math.abs(live.end - job.end) < 10000)
  )
    job.finish(true)
}
const usable = (m, id) => !!m.S.entities[id] && m.state(id) !== 'unavailable'
export function requestVent(host, change) {
  const m = host.m,
    v = m.C.vent
  const state = rawState(m, Date.now())
  if (state.locked) return
  const level = change.level,
    minutes = change.minutes ?? 0
  if (
    (level != null && (!stages[level] || !usable(m, v.buttons[level]))) ||
    !Number.isInteger(minutes) ||
    minutes < 0 ||
    minutes > v.max
  )
    return
  v.job?.finish(true)
  const job = (v.job = {
    level,
    minutes,
    finish(ok) {
      if (v.job !== job) return
      clearTimeout(job.timer)
      delete v.job
      if (!ok) {
        v.error = true
        host.toast('Lüftung hat nicht reagiert')
        clearTimeout(v.notice)
        v.notice = setTimeout(() => {
          v.error = false
          host.queue()
        }, 3200)
      }
      host.queue()
    },
  })
  host.queue()
  job.timer = setTimeout(async () => {
    if (host.m !== m || !host.isConnected || rawState(m, Date.now()).locked) return job.finish(false)
    job.end = Date.now() + minutes * minute
    job.timer = setTimeout(() => job.finish(false), 5000)
    try {
      if (m.S.demo) {
        m.S.entities[v.timer] = {
          state: minutes ? 'active' : 'idle',
          attributes: { finishes_at: new Date(job.end).toISOString() },
        }
        if (level != null) m.S.entities[v.voltage].state = String(stages[level][1])
      } else {
        if (minutes)
          await host.hass.callService('timer', 'start', { entity_id: v.timer, duration: minutes * 60 })
        else if (m.state(v.timer) !== 'idle')
          await host.hass.callService('timer', 'cancel', { entity_id: v.timer })
        if (
          level != null &&
          v.job === job &&
          host.m === m &&
          !rawState(m, Date.now()).locked &&
          usable(m, v.buttons[level])
        )
          await host.hass.callService('input_button', 'press', { entity_id: v.buttons[level] })
      }
      job.sent = true
      if (host.m === m) syncVent(host)
    } catch {
      job.finish(false)
    }
  }, 600)
}
export function ventAction(host, action) {
  const m = host.m,
    v = m.C.vent
  if (!v) return
  const s = ventState(m)
  if (action === 'dismiss' || action === 'boost') {
    v.dismissed = Date.now() + 7200000
    memory(v, 'until', v.dismissed)
    host.queue()
    if (action === 'dismiss') return
  }
  if (
    action === 'reload' &&
    v.reload &&
    host.hass.user?.is_admin &&
    s.locked &&
    m.S.online &&
    !m.S.demo
  )
    return host.hass
      .callService('homeassistant', 'reload_config_entry', { entity_id: v.voltage })
      .catch(() => host.toast('Verbindung fehlgeschlagen'))
  if (s.locked) return
  if (action === 'boost') return requestVent(host, { minutes: v.turbo })
  if (action === 'stop') return requestVent(host, { minutes: 0 })
  if (action === 'toggle') return requestVent(host, { level: s.level ? 0 : 1 })
  if (/^[0-4]$/.test(action)) return requestVent(host, { level: Number(action) })
}
export function ventilation(host) {
  const m = host.m,
    { S, C, fmt, esc } = m,
    v = C.vent
  const s = ventState(m),
    { level, minutes, base, locked } = s
  const noHistory = locked && v.last == null && !memory(v, 'last')
  const [name, volts, flow, hue] = noHistory ? ['–', 0, 0, '#aaa'] : stages[level]
  const clock = (t) => (Number.isFinite(t) ? localTime(t, host.hass.config?.time_zone).hm : '–')
  const since = clock(Date.parse(m.entity(m.missing(v.timer) ? v.timer : v.voltage).last_changed))
  const unknown = m.state(v.voltage) === 'unknown' || m.state(v.timer) === 'unknown'
  const title = locked
    ? 'Hauslüftung'
    : minutes
      ? 'Stoßlüftung bis ' + clock(s.end)
      : level
        ? 'Läuft seit ' + since
        : 'Aus'
  const text = locked
    ? noHistory
      ? 'kein Messwert'
      : 'zuletzt ' + name
    : minutes
      ? v.preview
        ? minutes + ' min · bis ' + clock(s.end)
        : stages[base][0] + ' in ' + minutes + ' min'
      : 'kein Timer'
  const ratio = Math.min(1, minutes / v.max) || 0
  const chip = (key, id, unit, light) => {
    const n = m.num(id)
    if (!id || !Number.isFinite(n)) return ''
    return btn(
      'info:' + id,
      `<i style="background:${light(n)}"></i>${key} <b>${fmt(n, 0, unit)}</b>`,
      '',
      'vent-chip',
    )
  }
  const co2 = sources(m)
    .filter((id) => Number.isFinite(m.num(id)))
    .sort((a, b) => m.num(b) - m.num(a))[0]
  const room = C.airSources?.[co2] || C.rooms.find((r) => r.co2 === co2)?.name
  const humidity = v.humidity || C.rooms.find((r) => r.co2 === co2)?.humidity
  const plan = m.attr(v.plan),
    next = Date.parse(plan.next_trigger || plan.next_event || plan.start_time)
  const fail = locked
    ? `<div class="vent-alert" role="alert">${icon('noWifi', 25)}<div><b>${unknown ? 'Zustand unbekannt' : 'Keine Verbindung'}</b><small>seit ${since} · Steuerung gesperrt</small></div></div>`
    : staleAir(m)
  return `<section class="vent" style="--vc:${hue};--fill:${level * 25}%;--speed:${[0, 3, 1.9, 1.15, 0.62][level]}s">
 <header><div><h2 id="heading">Lüftung</h2><small>HAUS-OPS · ${title}</small></div>${btn('close', icon('close'), 'Schließen', 'chip')}</header>
 <div class="vent-msg">${fail}</div>
 <div class="vent-controls" ${locked ? 'inert' : ''}>
 <div class="vent-wheel">
 <div role="slider" aria-label="Stoßlüftung" tabindex="0" aria-valuemin="0" aria-valuemax="${v.max}" aria-valuenow="${Math.min(minutes, v.max)}" aria-valuetext="${minutes ? minutes + ' Minuten, bis ' + clock(s.end) : 'kein Timer'}" class="vent-ring">
 <svg viewBox="0 0 240 240" aria-hidden="true"><circle cx="120" cy="120" r="87" stroke="#00132960" stroke-width="16" fill="none" ${locked ? 'stroke-dasharray="3 5"' : ''}/>
 <circle transform="rotate(-90 120 120)" cx="120" cy="120" r="87" fill="none" pathLength="100" stroke="var(--vc)" stroke-width="13" stroke-linecap="round" stroke-dasharray="${ratio * 100} 100" />
 <circle cx="${120 + 87 * Math.sin(2 * Math.PI * ratio)}" cy="${120 - 87 * Math.cos(2 * Math.PI * ratio)}" r="12" fill="white"/>
 ${[...new Set([15, 30, 45, 60, 90, 120, v.max])]
   .filter((t) => t <= v.max)
   .map(
     (t) =>
       `<text x="${120 + 108 * Math.sin((2 * Math.PI * t) / v.max)}" y="${124 - 108 * Math.cos((2 * Math.PI * t) / v.max)}" fill="#fffd" text-anchor="middle" font-size="11">${t % 60 === 0 ? t / 60 + 'h' : t === 90 ? '1½h' : t}</text>`,
   )
   .join('')}</svg></div>
 <button role="switch" aria-label="Hauslüftung" aria-checked="${!!level}" class="vent-core" data-action="vent:toggle">${icon('breeze', 36)}<b>${minutes ? 'Turbo' : name}</b><small>${text}</small></button></div>
 <div class="vent-status">${noHistory ? '–' : volts + ' V · ca. ' + flow + ' m³/h'}${minutes ? ' · ' + btn('vent:stop', 'Timer stoppen') : ''}</div>
 <div><div class="vent-head">STÄRKE <span>${level ? 'Stufe ' + level + ' von 4' : 'Aus'}</span></div>
 <div class="vent-strength" tabindex="0" role="slider" aria-label="Stärke" aria-valuemin="1" aria-valuemax="4" aria-valuenow="${level || 1}" aria-valuetext="${name}"><span>leise</span><span>stark</span></div></div>
 <div><div class="vent-head">MODUS</div><div class="vent-modes" role="radiogroup" aria-label="Lüftungsstufe">
 ${[1, 2, 3, 4, 'boost']
   .map((i) => {
     const [n, , , c, g, sub] = stages[i] || ['Turbo', 0, 0, '#ff9b5a', 'bolt', v.turbo + ' min']
     return `<button role="radio" aria-checked="${minutes ? i === 'boost' : i === level}" data-action="vent:${i}" style="--mode:${c}">${icon(g)}<b>${n}</b><small>${sub}</small></button>`
   })
   .join('')}</div></div>
 </div>
 ${
   locked
     ? `<div class="vent-chips">${v.reload && host.hass.user?.is_admin && S.online ? btn('vent:reload', 'Gerät neu verbinden') : ''}${btn('info:' + v.voltage, 'Details')}</div>`
     : `
 ${v.plan && next > Date.now() && m.state(v.plan) !== 'off' ? btn('info:' + v.plan, clock(next) + ' · ' + esc(m.name(v.plan)) + ' · Plan ›', '', 'vent-plan') : ''}
 <div class="vent-chips">${chip('CO₂', co2, 'ppm', (n) => (n < 1000 ? '#64edaf' : n < co2Warning ? 'orange' : '#ff6262'))}${chip('Feuchte', humidity, '%', (n) => (n >= 40 && n <= 60 ? '#64edaf' : 'orange'))}${chip('Filter', v.filter, esc(m.attr(v.filter).unit_of_measurement || '%'), (n) => (n > 20 ? '#64edaf' : 'orange'))}</div>
 <small class="vent-source">${room ? 'CO₂ · ' + esc(room) : ''}${humidity && Number.isFinite(m.num(humidity)) ? '　Feuchte · ' + esc(v.humidityName || C.airSources?.[humidity] || room) : ''}</small>`
 }
 ${v.error ? '<div role="alert" class="vent-alert vent-fail">Lüftung hat nicht reagiert</div>' : ''}</section>`
}
export function bindVent(host, signal) {
  let drag
  const root = host.shadowRoot
  const angle = (e, b) =>
    ((Math.atan2(e.clientX - b.left - b.width / 2, b.top + b.height / 2 - e.clientY) * 180) / Math.PI +
      360) %
    360
  for (const event of [
    'pointerdown',
    'pointermove',
    'pointerup',
    'pointercancel',
    'lostpointercapture',
    'keydown',
  ])
    root.addEventListener(
      event,
      (e) => {
        const m = host.m,
          v = m?.C.vent
        if (!v) return
        const el = e.target.closest('.vent-ring,.vent-strength,.vent-hint,.vent header')
        if (event === 'keydown') {
          if (
            !el ||
            !el.matches('[role=slider]') ||
            !['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp'].includes(e.key)
          )
            return
          e.preventDefault()
          const s = ventState(m),
            inc = ['ArrowRight', 'ArrowUp'].includes(e.key) ? 1 : -1
          requestVent(
            host,
            el.matches('.vent-ring')
              ? { minutes: Math.max(0, Math.min(v.max, s.minutes + inc * 5)) }
              : { level: Math.max(1, Math.min(4, s.level + inc)) },
          )
          return
        }
        if (event === 'pointerdown') {
          if (!el || !e.isPrimary || e.button !== 0 || e.target.closest('button')) return
          const b = el.getBoundingClientRect(),
            ring = el.matches('.vent-ring'),
            bar = el.matches('.vent-strength')
          if ((ring || bar) && ventState(m).locked) return
          const a = angle(e, b)
          if (
            ring &&
            Math.abs(
              Math.hypot(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2) / b.width -
                0.36,
            ) > 0.09
          )
            return
          drag = {
            el,
            b,
            ring,
            bar,
            id: e.pointerId,
            x: e.clientX,
            y: e.clientY,
            last: a,
            angle:
              a > 350 && ventState(m).minutes === 0
                ? 0
                : a < 10 && ventState(m).minutes === v.max
                  ? 360
                  : a,
          }
          const capture = e.target.closest('[data-action="luft"]') || el
          capture.setPointerCapture(e.pointerId)
        }
        if (!drag || drag.id !== e.pointerId) return
        const g = drag
        if (event === 'pointermove' || event === 'pointerdown' || event === 'pointerup') {
          if (g.ring) {
            const a = angle(e, g.b)
            g.angle = advance(g.angle, g.last, a)
            g.last = a
            const minutes = ringMinutes(g.angle, v.max)
            if (v.preview?.minutes !== minutes) host.haptic('light')
            v.preview = { minutes }
          } else if (g.bar) {
            const level = Math.min(
              4,
              Math.max(1, 1 + Math.floor(((e.clientX - g.b.left) * 4) / g.b.width)),
            )
            if (v.preview?.level !== level) host.haptic('light')
            v.preview = { level, minutes: 0 }
          }
          host.queue()
          if (event !== 'pointerup') return
        }
        const preview = v.preview
        delete v.preview
        drag = null
        if (event === 'pointerup') {
          if (preview) requestVent(host, preview)
          else if (g.el.matches('.vent-hint') && Math.abs(e.clientX - g.x) > 50)
            ventAction(host, 'dismiss')
          else if (g.el.matches('header') && e.clientY - g.y > 55) host.close()
        }
        host.queue()
      },
      { signal },
    )
}
