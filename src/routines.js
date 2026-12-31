import { btn, icon } from './ui.js'

export const sharedRoutines = {
  morning: {title:'Guten Morgen', script:'script.huettchen_guten_morgen', stamp:'input_datetime.huettchen_morgenroutine_abschluss'},
  night: {title:'Gute Nacht', script:'script.huettchen_gute_nacht', stamp:'input_datetime.huettchen_abendroutine_abschluss'},
}

export function routineEditor(C, mode, menu=false) {
  if (!C.routine?.shared || !C.routine.admin || C.child || !Object.hasOwn(sharedRoutines,mode)) return ''
  const label=sharedRoutines[mode].title+' bearbeiten'
  return btn('editRoutine:'+mode,icon('gear',21)+(menu?label+icon('next',18):''),label,menu?'ar-menu':'routine-edit')
}

export function editRoutine(host,mode) {
  const {C,S}=host.m
  if (!routineEditor(C,mode) || !host.hass.user?.is_admin || S.demo) return
  host.close()
  history.pushState(null,'','/config/script/edit/'+sharedRoutines[mode].script.slice(7))
  window.dispatchEvent(new CustomEvent('location-changed'))
}

export function routineStatus(S,mode,zone,now=new Date()) {
  const {script,stamp}=sharedRoutines[mode]
  const time=S.entities[stamp]?.attributes?.timestamp
  const state=S.entities[script]?.state
  if (!Number.isFinite(time) || !['off','on'].includes(state) ||
      ['unknown','unavailable'].includes(S.entities[stamp].state)) return 'missing'
  if (windowKey(zone,mode,new Date(time*1000))===windowKey(zone,mode,now)) return 'done'
  return state==='on' ? 'busy' : 'ready'
}

async function startScript(host,m,mode) {
  const {S,C}=m
  const status=()=>routineStatus(S,mode,C.routine.zone)
  if (status()!=='ready') return
  S.runningRoutine=true
  S.routineResult=null
  host.queue()
  let text='Abschluss nicht bestätigt · Skript prüfen'
  try {
    // The script's own service waits for the sequence. Never replay device commands here.
    await host.hass.callService('script',sharedRoutines[mode].script.slice(7),{})
    for(let i=0;i<20 && host.isConnected && host.m===m && S.online && status()!=='done';i++)
      await new Promise(resolve=>setTimeout(resolve,100))
  } catch {
    text='Skript nicht bestätigt · Ausführung prüfen'
  } finally {
    const ok=status()==='done'
    S.runningRoutine=false
    S.routineResult=ok?null:{mode,text}
    if(host.m===m && host.isConnected){
      host.toast(ok?sharedRoutines[mode].title+' abgeschlossen':text)
      host.haptic(ok?'success':'warning')
      host.queue()
    }
  }
}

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
  if (Object.values(sharedRoutines).some(({script,stamp})=>states[script] || states[stamp]))
    return {shared:true,zone,admin:c.routineAdmin,lowButton,voltage,timer:p?.timer}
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
function routineAllowed(C, S, mode) {
  if (!C.homeStatus) return true
  const required = mode === 'morning' ? 'Schlafen' : 'Zuhause'
  return S.entities?.[C.homeStatus]?.state === required
}

export function routineCard(C, S) {
  const cfg = C.routine
  if (!cfg || C.child) return ''
  const mode = period(cfg.zone)
  if (!mode || !routineAllowed(C, S, mode)) return ''
  const status=cfg.shared ? routineStatus(S,mode,cfg.zone) : null
  if (cfg.shared ? status==='done' : marked(S,'completed',windowKey(cfg.zone,mode))) return ''
  const running=S.runningRoutine || status==='busy'
  const disabled=!!running || !S.online || status==='missing'
  const night = mode === 'night',
    title = night ? 'Gute Nacht' : 'Guten Morgen',
    sky = `<svg class="routine-sky" aria-hidden="true" viewBox="0 0 100 90" fill="currentColor">${night ? '<g class="moon"><path d="M58 14A30 30 0 1 0 85 52A29 29 0 0 1 58 14"/><path d="M74 14l2 7 7 2-7 2-2 7-2-7-7-2 7-2zM16 34l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/></g>' : '<g><circle cx="54" cy="43" r="20"/><path d="M54 10v6m0 54v6M21 43h6m54 0h6M31 20l5 5m36 36 5 5M31 66l5-5m36-36 5-5" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></g>'}</svg>`
  const description = night
    ? 'EG &amp; Garten aus · Lüftung Low'
    : S.entities[C.sun]?.state === 'below_horizon'
      ? 'Esstisch · Küchenschrank · Fado Esszimmer · 100 %'
      : 'Licht und Lüftung unverändert'
  const result = S.routineResult?.mode === mode ? S.routineResult.text : ''
  return `<article class="glass notice routine" data-key="routine-${mode}">
 <div class="row"><div><small class="routine-category">ROUTINE</small><b>${title}</b>${cfg.shared ? '<small>'+(status==='missing'?'HA-Skript oder Abschlusszeit nicht verfügbar':'Routine in Home Assistant')+'</small>' : `<small>Küche &amp; Terrasse · Rollos ${night ? 'schließen' : 'öffnen'}</small><small>${description}</small>${!night && cfg.radio ? '<small>RadioEins · Küche</small>' : ''}${C.homeStatus ? '<small>Home-Status → ' + (night ? 'Schlafen' : 'Zuhause') + '</small>' : ''}`}</div></div>${sky}
 <div class="slide" data-slide="routine-${mode}" role="slider" tabindex="0" aria-label="${title} starten" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-disabled="${disabled}"><span>${running ? 'Wird ausgeführt …' : 'Zum Starten schieben　»'}</span><i><svg width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12H20M13 5L20 12L13 19"/></svg></i></div>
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
          { brightness_pct: 100 },
          () => state(id) === 'on' && Math.abs(attr(id).brightness - 255) < 3,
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
    !cfg || C.child || !routineAllowed(C, S, mode) ||
    S.settingMode ||
    S.runningRoutine ||
    S.demo ||
    !S.online ||
    !mode ||
    mode !== period(cfg.zone)
  )
    return
  if (cfg.shared) return startScript(host,m,mode)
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
