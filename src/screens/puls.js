import { yellowAirWarning } from '../alarms.js'
import { waterToday } from '../water.js'
import { roomValves } from '../heating.js'
import { cardSnapshot } from '../hut-attention.js'
import { hutCore } from '../huettchen.js'
import {carCard} from '../fleet-view.js'
import {carNotices,lowCarBattery} from '../fleet.js'
import {securityState,securePeriod,sensorInfo} from '../security.js'
import { mini } from '../media-view.js'
import { airNow, airRoomScope, labels } from '../air.js'
import { badge } from '../air-view.js'
import { staleAirHint } from '../ventilation.js'
import { extraNotices } from '../attention.js'
import { modes, quietBolt, partyActive } from '../home-status.js'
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
    const add = (title, action, sub = '', slider = '', severity = '', attentionId = '', reminder = '') =>
      list.push({ title, action, sub, slider, severity, attentionId, reminder })
    const mode = state(C.homeStatus),
      known = modes.includes(mode),
      home = mode === 'Zuhause',
      away = mode === 'Unterwegs' || mode === 'Urlaub'
    const priority = known ? (home ? 'yellow' : 'red') : ''
    const openWindows = [],
      otherDoors = []

    if (state(C.alarm) === 'triggered') add('Alarm ausgelöst', 'security', '', '', 'red', 'central')
    if (S.arrival === 'welcome' && C.hall)
      add('Willkommen – Flur an?', 'welcome', 'Zum Einschalten tippen')
    if (S.arrival === 'leave' && (C.locks.length || lights.length))
      add('Haus sichern', 'security', 'Türen verriegeln · Licht aus', 'leave')
    const lockTopic = id => /haustür/i.test(sensorInfo(m,id).name) ? 'front' : 'lock'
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
          priority, '', state(id)==='jammed' ? 'jammed' : lockTopic(id),
        )
    }
    for (const id of contacts.filter((k) => state(k) === 'on')) {
      if (id === C.gate?.contact) continue
      if(C.security_options?.hidden?.includes(id))continue
      if(quietBolt(C,S,id)||sensorInfo(m,id).kind==='bolt'){
        if (securePeriod(m,now).critical) {
          list.push({title:name(id)+' offen', action:'security', sub:'Bitte von Hand abschließen',
            severity:'red', manualLockReminder:true, reminder:lockTopic(id)})
        }
        else if(!known) add(name(id)+' offen','security','Bitte von Hand abschließen','','','',lockTopic(id))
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
        priority, 'doors',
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
        away ? 'red' : 'yellow', 'windows',
      )
    list.push(...extraNotices(m))
    carNotices(m,add)
    if (!C.fleet?.length && lowCarBattery(state(C.car))) add('Tesla-Akku niedrig', 'car', fmt(num(C.car), 0, '%'))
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
    return partyActive(C, S) ? list.filter(row => !['yellow', 'red'].includes(row.severity)) : list
  }
  function notice({ title, action, sub, slider, severity, key, label }) {
    if (C.child) return `<article class="glass notice ${severity || ''}">
      <div class="row"><span class="badge">${icon('alert')}</span><span><b>${title}</b><small>${sub || ''}</small></span></div></article>`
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
  function roomTemperature(r) {
    return r?.temp && Number.isFinite(num(r.temp)) ? num(r.temp) : attr(r?.climate).current_temperature
  }
  function roomShortcut(r) {
    const own = r.id === C.child.own
    const symbol = own ? 'bedroom' : ({
      wohnzimmer: 'couch', garten: 'garden', esszimmer: 'dining', kuche: 'cooking',
      gastebad: 'drop', licht_eg: 'bulb',
    })[r.id] || 'rooms'
    const on = r.lights.filter(id => state(id) === 'on').length
    const actual = roomTemperature(r)
    const temperature = Number.isFinite(actual) ? fmt(actual, 1, '°C') : ''
    const lighting = on ? (on === 1 ? '1 Licht an' : on + ' Lichter an')
      : r.lights.length && r.lights.every(id => state(id) === 'off') ? 'Licht aus' : ''
    const status = [temperature, lighting].filter(Boolean).join(' · ')
    const link = btn('room:' + r.id, `
      <span class="room-symbol">${icon(symbol, 21)}</span>
      <span class="room-copy"><b>${esc(r.name)}</b>${status ? '<small>' + status + '</small>' : ''}</span>
      ${icon('next',16)}`, '', 'glass room-link' + (own ? ' personal' : '') + (on ? ' lit' : ''))
    if (!own || !r.climate || missing(r.climate) || !Number.isFinite(attr(r.climate).temperature)) return link
    const target = fmt(attr(r.climate).temperature, 1, '°C')
    return `<div class="glass personal-room">${link}
      <div class="room-heat">${icon('radiator',19)}<span class="heat-label">Heizung</span>${roomValves(S.entities, r.climate)}
      ${btn('minus:' + r.climate,'−','Temperatur senken')}
      ${btn('dial:' + r.climate,target,'Solltemperatur ' + target)}
      ${btn('plus:' + r.climate,'+','Temperatur erhöhen')}</div></div>`
  }
  function puls() {
    const hr = new Date().getHours(),
      evening = state(C.sun) === 'below_horizon'
    const avg = indoorAverage(C.rooms, num)
    const party = partyActive(C, S)
    const rawGate = gateView(m)
    const gate = party && rawGate ? { ...rawGate, severity: '', notice: false } : rawGate,
      garage = garageCard(m, false, gate)
    const card = gate?.notice || gate?.state === 'stopped' ? garage : ''
    const ventHint = !party && staleAirHint(m)
    const hint = ventHint?.html || ''
    const q = C.air && airNow(m)
    const level = q?.level
    const scope = airRoomScope(C)
    const house = C.child && !scope
    const display = q && scope ? airNow(m, scope) : q
    const hasIndex = Number.isFinite(display?.index)
    const airOrb = display ? btn('luft', hasIndex
      ? (house ? 'Haus ' : 'Luft ') + Math.round(display.index) + badge(display.level)
      : house ? 'Haus –' : C.child ? 'Luft –' : icon('breeze') + 'Luft',
      'Luftqualität' + (house ? ' · Gesamtes Haus' : C.child ? ' · Mein Zimmer' : '') +
      (hasIndex ? ' · ' + Math.round(display.index) + ' · ' + labels[display.level] : ''), 'glass orb aq-orb') : ''
    const list = risks(), rows = alarms?.list() || []
    // HAUS-OPS can warn about individual windows even in dry weather at home.
    const windowAlerts = rows.filter((row) =>
      row.severity === 'yellow' &&
      /fenster|window/i.test([row.id, row.title, ...row.causes].join(' ')),
    )
    if (windowAlerts.length) m.hutWindows = windowAlerts.map((row) => row.id)
    if (!party && S.online && q?.advice === 'open' && level >= 3 && C.air.notify && !hint && !rows.some(x=>x.id==='air'))
      list.push({title:'Lüften lohnt sich',sub:esc(q.rooms[0]?.name) + ' · ' + labels[level],action:'luft'})
    if (!C.child) m.reportCards?.(cardSnapshot(list, rows, card && gate, hint))
    const count = list.length + rows.length + Number(!!card) + Number(!!hint)
    const combined = [...rows, ...list, ...(card ? [gate] : [])]
    m.ambience = {yellowAir: rows.some(yellowAirWarning), air: !hint && Number.isFinite(q?.index) ? level : null,
      alarms: combined.filter(row => row.severity === 'red' || row.severity === 'yellow').length}
    const alarm = combined.some((row) => row.severity === 'red')
    // A manual bolt reminder stays red, but is not an active alarm.
    const critical = combined.some(row => row.severity === 'red' && !row.manualLockReminder)
    const reminders = new Set()
    for (const row of list) {
      if (row.reminder) reminders.add(row.reminder)
      else if (['doors','windows'].includes(row.attentionId)) reminders.add(row.attentionId)
      else if (['water','luft'].includes(row.action)) reminders.add(row.action)
      else if (['eg','garden','music','tv'].includes(row.key) && row.ids?.length) reminders.add(row.key)
    }
    // The rising CO₂ warning may refer to a different room than the overall air index.
    const airRoom = ventHint ? ventHint.room :
      level >= 3 && q?.lead && C.air.stage(q.lead.index) >= 3 ? q.rooms[0]?.name : ''
    if (ventHint || (airRoom && C.air.notify)) reminders.add('luft')
    Object.assign(m.ambience, {critical,count,reminders:[...reminders],
      airRoom, personalRoom: Object.hasOwn(C.childRooms || {}, airRoom?.toLowerCase()) ||
        (S.demo && C.rooms.some(r => r.name === airRoom && r.id === 'ben')), canVent: q?.advice === 'open'})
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
    const netWatts = Math.round(watts(C.grid) * C.gridSign) + 0
    const netLabel = netWatts < 0 ? 'Einspeisung' : 'Netzbezug'
    const [symbol, title, caption, value] = [
      ['sun', 'PV-Erzeugung', 'Solar', fmt(watts(C.solar), 0, 'W')],
      ['energyCell', 'Akkuladestand', 'Akku', fmt(num(C.battery), 0, '%')],
      ['house', 'Hausverbrauch', 'Haus', fmt(watts(C.house), 0, 'W')],
      ['pylon', netLabel, netLabel, fmt(netWatts, 0, 'W')],
    ][S.energyStep ?? 0]
    const energyOrb = btn('energie', icon(symbol, 23) + '<small>' + caption + '</small>' + value,
      title + ' · ' + value + ' · Energie', 'glass orb energy-orb meter-' + symbol)
    const light = orb(
      'lights',
      'bulb',
      (C.lightRooms?.flatMap((r) => r.lights) || lights).filter((id) => state(id) === 'on').length + ' an',
      'Licht und Rollos',
    )
    const heat = orb('heat', 'temp', fmt(avg, 1, '°C'), 'Heizung')
    const start = `<section class="page pulse">
    <header><div><small>${hr < 5 ? 'Gute Nacht' : hr < 11 ? 'Guten Morgen' : hr < 18 ? 'Guten Tag' : 'Guten Abend'}${S.first ? ', ' + esc(S.first) : ''}</small><h1>${C.homeStatus && !C.child ? btn('homeStatus', esc(missing(C.homeStatus) ? 'Status –' : state(C.homeStatus)) + ' <span>⌄</span>', 'Home-Status · ' + esc(state(C.homeStatus)), 'mode-title') : 'Zuhause'}</h1></div>
    ${C.vent ? btn('ventSheet', icon('breeze',21), 'Lüftung', 'glass vent-entry') : ''}
    ${Object.keys(C.ac || {}).length ? btn('ac', icon('snow',21), 'Klimaanlage', 'glass ac-pill') : ''}
    ${btn('weather', icon(state(C.weather) === 'sunny' ? 'sun' : 'cloud', 17) + fmt(attr(C.weather).temperature, 1, '°C'), weather(), 'glass pill weather')}
    </header>
    <div class="orbit${C.child ? ' child-orbit' : ''}">${hutCore(m, count, `<div class="glass core ${alarm ? 'tint alarm' : yellow ? 'tint yellow' : ''} ${quiet ? 'quiet' : ''}" aria-live="polite"><strong>${!S.online && !Object.keys(S.entities).length ? 'Verbinden …' : status}</strong>
    ${count ? `<small>${count} Hinweis${count > 1 ? 'e' : ''}${gate?.warning ? ' · Garage offen' : ' offen'}</small>` : ''}</div>`)}
    `
    if (C.child) return start + `${airOrb}
      ${orb('raeume','bulb',lights.filter(id => state(id) === 'on').length + ' an','Räume')}
      ${energyOrb}
      ${orb('security', secure === total ? 'lock' : 'open', total ? secure + '/' + total : '–', 'Sicherheit')}
      ${orb('heat','temp',fmt(roomTemperature(C.rooms.find(r => r.id === C.child.own)),1,'°C'),'Heizung · Mein Zimmer')}
      ${orb('water','drop',fmt(waterToday(m),0,'L'),'Wasser heute')}</div>
      <div class="attention-list">${count ? '<h3>Braucht dich</h3>' +
        ['red','yellow','other'].map(level => {
          const match = row => (['red','yellow'].includes(row.severity) ? row.severity : 'other') === level
          return rows.filter(match).map(alarms?.card || String).join('') + list.filter(match).map(notice).join('')
        }).join('') : ''}</div>
      ${C.child.speakers?.length ? player() : ''}<div class="pulse-rooms"><h3>Räume</h3>${m.roomOrder.map(roomShortcut).join('')}</div></section>`
    return start + `${airOrb}${evening ? light : heat}${evening ? heat : light}
    ${energyOrb}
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
    ${routineCard(C, S)}${player()}${party ? '' : automation()}
    ${btn('details', 'Weitere Bereiche ' + icon('next', 16), '', 'more')}
  </section>`
  }
  return { puls, risks }
}
