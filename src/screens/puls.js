import { hutCore } from '../huettchen.js'
import {carCard} from '../fleet-view.js'
import {carNotices} from '../fleet.js'
import {securityState,securePeriod,sensorInfo} from '../security.js'
import { mini } from '../media-view.js'
import { airNow, labels } from '../air.js'
import { badge } from '../air-view.js'
import { staleAir } from '../ventilation.js'
import { extraNotices } from '../attention.js'
import { modes, quietBolt } from '../home-status.js'
import { garageCard, gateView } from '../garage.js'
import { routineCard } from '../routines.js'
import { btn, icon } from '../ui.js'
export function indoorAverage(rooms, num) {
  // HA areas can lack the outside flag, and several rooms can share a sensor.
  const inside = new Set()
  const outside = new Set()
  for (const { id, name, temp, outside: outdoor } of rooms) {
    if (!temp) continue
    const garden = /^(?:ops_)?(?:garten|garden)$/i.test(id) || /^(garten|garden)$/i.test(name?.trim())
    if (outdoor || garden) outside.add(temp)
    else inside.add(temp)
  }
  const values = [...inside].filter(id => !outside.has(id)).map(num).filter(Number.isFinite)
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : NaN
}

export function pulseView(m) {
  const {
    alarms,
    S,
    C,
    lights,
    all,
    contacts,
    attr,
    state,
    num,
    watts,
    fmt,
    esc,
    name,
    missing,
    kind,
    rain,
    weather,
  } = m
  function risks(now=Date.now()) {
    const list = []
    m.hutWindows = []
    const noteWindow = (id) => {
      if (C.windows?.includes(id) || ['window', 'opening'].includes(attr(id)?.device_class))
        m.hutWindows.push(id)
    }
    const add = (title, action, sub = '', slider = '', severity = '') =>
      list.push({ title, action, sub, slider, severity })
    const mode = state(C.homeStatus),
      known = modes.includes(mode),
      home = mode === 'Zuhause',
      away = mode === 'Unterwegs' || mode === 'Urlaub'
    const priority = known ? (home ? 'yellow' : 'red') : ''
    const openWindows = [],
      otherDoors = []

    if (state(C.alarm) === 'triggered') add('Alarm ausgelöst', 'security', '', '', 'red')
    if (S.arrival === 'welcome' && C.hall)
      add('Willkommen – Flur an?', 'welcome', 'Zum Einschalten tippen')
    if (S.arrival === 'leave' && (C.locks.length || lights.length))
      add('Haus sichern', 'security', 'Türen verriegeln · Licht aus', 'leave')
    for (const id of C.locks) {
      if (
        ['unlocked', 'jammed'].includes(S.entities[id]?.state) &&
        state(C.door) !== 'on' &&
        S.arrival !== 'leave'
      )
        add(
          name(id) + ' nicht verriegelt',
          'security',
          contacts.every((k) => state(k) === 'off') ? 'Alle Kontakte geschlossen' : 'Kontakte prüfen',
          id,
          priority,
        )
    }
    for (const id of contacts.filter((k) => state(k) === 'on')) {
      if (id === C.gate?.contact) continue
      if(C.security_options?.hidden?.includes(id))continue
      if(quietBolt(C,S,id)||sensorInfo(m,id).kind==='bolt'){
        if(securePeriod(m,now).critical) add(name(id)+' offen','security','Bitte von Hand abschließen','','red')
        else if(!known) add(name(id)+' offen','security','Bitte von Hand abschließen')
        continue
      }
      const r = m.roomOrder.find((r) => r.contacts.includes(id))
      if (
        known &&
        C.windows?.includes(id) &&
        !/^(türschloss|haustür|garagentor|garagentür)$/i.test(C.names[id])
      ) {
        if (!home || rain()) {
          openWindows.push(id)
          noteWindow(id)
        }
        continue
      }
      if (known && !/^türschloss$/i.test(C.names[id])) {
        noteWindow(id)
        otherDoors.push(id)
        continue
      }
      if (known || !r || C.watched?.includes(id) || rain()) {
        noteWindow(id)
        add(
          name(id) + ' offen',
          r ? 'room:' + r.id : 'security',
          r && rain() ? 'Regen · ' + esc(r.name) : 'Bitte prüfen',
          '',
          priority,
        )
      }
    }
    if (otherDoors.length)
      add(
        otherDoors.length === 1 ? name(otherDoors[0]) + ' offen' : otherDoors.length + ' Zugänge offen',
        'security',
        otherDoors.length > 1 ? otherDoors.map(name).join(' · ') : 'Bitte prüfen',
        '',
        priority,
      )
    if (openWindows.length)
      add(
        openWindows.length === 1
          ? name(openWindows[0]) + ' offen'
          : openWindows.length + ' Fenster offen',
        'security',
        (rain() ? 'Regen · ' : '') +
          (openWindows.length > 1 ? openWindows.map(name).join(' · ') : 'Bitte prüfen'),
        '',
        away ? 'red' : 'yellow',
      )
    list.push(...extraNotices(m))
    carNotices(m,add)
    if (!C.fleet?.length && num(C.car) < C.carLimit) add('Tesla-Akku niedrig', 'car', fmt(num(C.car), 0, '%'))
    for (const id of all.filter((id) =>
      C.curated
        ? missing(id) && (contacts.includes(id) || C.locks.includes(id) || id === C.alarm)
        : state(id) === 'unavailable',
    )) {
      if (id === C.gate?.contact) continue
      const r = m.roomOrder.find((r) =>
        [...r.extras, ...r.lights, r.climate, r.cover, ...r.contacts].includes(id),
      )
      add(name(id) + ' offline', r ? 'room:' + r.id : 'security', esc(r?.name))
    }
    return list
  }
  function notice({ title, action, sub, slider, severity, key, label }) {
    return `<article class="glass notice ${severity || ''}" data-key="${key || title}">
  ${btn(action, `<span class="badge">${icon(slider ? 'open' : 'alert')}</span><span><b>${title}</b><small>${sub}</small></span>`, '', 'row')}
  ${label ? `<button class="resolve" data-action="resolve:${key}" ${!S.online || S.resolving || S.runningRoutine ? 'disabled' : ''}>${S.resolving === key ? 'Wird ausgeführt …' : label}</button>` : ''}
  ${slider ? `<div class="slide" role="slider" aria-label="${slider === 'leave' ? 'Haus sichern' : 'Tür verriegeln'}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" tabindex="0" data-slide="${slider}" aria-disabled="${!!S.draft[slider] || !!S.securing}"><span>Zum ${slider === 'leave' ? 'Sichern' : 'Verriegeln'} schieben ›</span><i>${icon('lock')}</i></div>` : ''}</article>`
  }
  const player = () => mini(m)
  function automation() {
    if (!S.demo && (!C.next || missing(C.next))) return ''
    const time = state(C.next)?.match(/(\d\d:\d\d)(?::\d\d)?$/)?.[1] || C.automation.time
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return ''
    const [hh, mm] = time.split(':').map(Number),
      now = new Date(),
      m = (hh * 60 + mm - now.getHours() * 60 - now.getMinutes() + 1440) % 1440
    const date = new Date(now)
    date.setHours(hh, mm, 0, 0)
    const clock = date.toLocaleTimeString(S.dateLocale || 'de-DE', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: S.timeFormat === 'am_pm' ? true : S.timeFormat === '24' ? false : undefined,
    })
    return `<div class="glass row auto">${icon('moon')}<span><b>${clock} ${esc(C.automation.title)}</b><small>${esc(C.automation.description)}</small></span><small>in ${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}</small></div>`
  }
  function puls() {
    const hr = new Date().getHours(),
      evening = state(C.sun) === 'below_horizon'
    const avg = indoorAverage(C.rooms, num)
    const gate = gateView(m),
      garage = garageCard(m, false, gate)
    const card = gate?.notice || gate?.state === 'stopped' ? garage : ''
    const hint = staleAir(m)
    const q = C.air && airNow(m)
    const level = q && C.air.stage(q.index)
    const airOrb = q ? btn('luft', Number.isFinite(q.index)
      ? 'Luft ' + Math.round(q.index) + badge(level)
      : icon('breeze') + 'Luft', 'Luftqualität' + (Number.isFinite(q.index) ? ' · ' + Math.round(q.index) + ' · ' + labels[level] : ''), 'glass orb aq-orb') : ''
    const list = risks(), rows = alarms?.list() || []
    // HAUS-OPS can warn about individual windows even in dry weather at home.
    const windowAlerts = rows.filter((row) =>
      row.severity === 'yellow' &&
      /fenster|window/i.test([row.id, row.title, ...row.causes].join(' ')),
    )
    if (windowAlerts.length) m.hutWindows = windowAlerts.map((row) => row.id)
    if (S.online && q?.advice === 'open' && level >= 3 && C.air.notify && !hint && !rows.some(x=>x.id==='air'))
      list.push({title:'Lüften lohnt sich',sub:esc(q.rooms[0]?.name) + ' · ' + labels[level],action:'luft'})
    const count = list.length + rows.length + Number(!!card) + Number(!!hint)
    const combined = [...rows, ...list, ...(card ? [gate] : [])]
    const alarm = combined.some((row) => row.severity === 'red')
    const yellow = combined.some((row) => row.severity === 'yellow')
    const quiet =
      rows.length &&
      !list.some((x) => x.severity) &&
      !rows.some((row) => row.fresh && (!alarm || row.severity === 'red'))
    const status = alarm
      ? 'Achtung'
      : yellow
        ? S.lang?.startsWith('de')
          ? 'Warnung'
          : 'Warning'
        : count
          ? 'Fast ruhig'
          : 'Alles fein'
    const {total,secured:secure}=securityState(m,gate)
    const orb = (action, symbol, text, label) =>
      btn(action, icon(symbol) + text, label + ' · ' + text, 'glass orb ' + symbol)
    const light = orb(
      'lights',
      'bulb',
      (C.lightRooms?.flatMap((r) => r.lights) || lights).filter((id) => state(id) === 'on').length + ' an',
      'Licht und Rollos',
    )
    const heat = orb('heat', 'temp', fmt(avg, 1, '°C'), 'Heizung')
    return `<section class="page pulse">
    <header><div><small>${hr < 5 ? 'Gute Nacht' : hr < 11 ? 'Guten Morgen' : hr < 18 ? 'Guten Tag' : 'Guten Abend'}${S.first ? ', ' + esc(S.first) : ''}</small><h1>${C.homeStatus ? btn('homeStatus', esc(missing(C.homeStatus) ? 'Status –' : state(C.homeStatus)) + ' <span>⌄</span>', 'Home-Status · ' + esc(state(C.homeStatus)), 'mode-title') : 'Zuhause'}</h1></div>
    ${C.vent ? btn('ventSheet', icon('breeze',21), 'Lüftung', 'glass vent-entry') : ''}
    ${Object.keys(C.ac || {}).length ? btn('ac', icon('snow',21), 'Klimaanlage', 'glass ac-pill') : ''}
    ${btn('weather', icon(state(C.weather) === 'sunny' ? 'sun' : 'cloud', 17) + fmt(attr(C.weather).temperature, 1, '°C'), weather(), 'glass pill weather')}
    </header>
    <div class="orbit">${hutCore(m, count, `<div class="glass core ${alarm ? 'tint alarm' : yellow ? 'tint yellow' : ''} ${quiet ? 'quiet' : ''}" aria-live="polite"><strong>${!S.online && !Object.keys(S.entities).length ? 'Verbinden …' : status}</strong>
    ${count ? `<small>${count} Hinweis${count > 1 ? 'e' : ''}${gate?.warning ? ' · Garage offen' : ' offen'}</small>` : ''}</div>`)}
    ${airOrb}${evening ? light : heat}${evening ? heat : light}
    ${orb('energie', 'bolt', fmt(watts(C.house), 0, 'W'), 'Energie')}
    ${orb('security', secure === total ? 'lock' : 'open', total ? secure + '/' + total : '–', 'Sicherheit')}
    ${carCard(m)}</div>
    ${card ? '' : garage}
    <div class="attention-list">${
      count
        ? '<h3>Braucht dich</h3>' +
          ['red', 'yellow', 'other']
            .map((level) => {
              const match = (x) =>
                (['red', 'yellow'].includes(x.severity) ? x.severity : 'other') === level
              return (
                (card && match(gate) ? card : '') +
                rows
                  .filter(match)
                  .map(alarms?.card || String)
                  .join('') +
                list.filter(match).map(notice).join('')
              )
            })
            .join('') + hint
        : ''
    }</div>
    ${routineCard(C, S)}${player()}${automation()}
    ${btn('details', 'Weitere Bereiche ' + icon('next', 16), '', 'more')}
  </section>`
  }
  return { puls, risks }
}
