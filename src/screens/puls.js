import { quietBolt } from '../home-status.js'
import { routineCard } from '../routines.js'
import { btn, icon } from '../ui.js'
export function pulseView({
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
}) {
  function risks() {
    const list = []
    const add = (title, action, sub = '', slider = '') => list.push({ title, action, sub, slider })
    if (state(C.alarm) === 'triggered') add('Alarm ausgelöst', 'security')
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
        )
    }
    for (const id of contacts.filter((k) => state(k) === 'on')) {
      if (quietBolt(C, S, id)) continue
      const r = C.rooms.find((r) => r.contacts.includes(id))
      if (!r || C.watched?.includes(id) || rain())
        add(
          name(id) + ' offen',
          r ? 'room:' + r.id : 'security',
          r && rain() ? 'Regen · ' + esc(r.name) : 'Bitte prüfen',
        )
    }
    if (num(C.water) > C.waterLimit)
      add('Wasserverbrauch ungewöhnlich', 'water', fmt(num(C.water), 1, 'l/min'))
    if (num(C.car) < C.carLimit) add('Tesla-Akku niedrig', 'car', fmt(num(C.car), 0, '%'))
    for (const id of all.filter((id) =>
      C.curated
        ? missing(id) && (contacts.includes(id) || C.locks.includes(id) || id === C.alarm)
        : state(id) === 'unavailable',
    )) {
      const r = C.rooms.find((r) =>
        [...r.extras, ...r.lights, r.climate, r.cover, ...r.contacts].includes(id),
      )
      add(name(id) + ' offline', r ? 'room:' + r.id : 'security', esc(r?.name))
    }
    return list
  }
  function notice({ title, action, sub, slider }) {
    return `<article class="glass notice" data-key="${title}">
  ${btn(action, `<span class="badge">${icon(slider ? 'open' : 'alert')}</span><span><b>${title}</b><small>${sub}</small></span>`, '', 'row')}
  ${slider ? `<div class="slide" role="slider" aria-label="${slider === 'leave' ? 'Haus sichern' : 'Tür verriegeln'}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" tabindex="0" data-slide="${slider}" aria-disabled="${!!S.draft[slider] || !!S.securing}"><span>Zum ${slider === 'leave' ? 'Sichern' : 'Verriegeln'} schieben ›</span><i>${icon('lock')}</i></div>` : ''}</article>`
  }
  function player() {
    for (const r of C.rooms) {
      const id = r.extras.find(
        (k) => kind(k) === 'media_player' && ['playing', 'paused'].includes(state(k)),
      )
      if (!id) continue
      const a = attr(id),
        play = state(id) === 'playing'
      let url
      try {
        if (a.entity_picture) {
          const u = new URL(a.entity_picture, location.origin)
          if (['http:', 'https:'].includes(u.protocol)) url = esc(u.href)
        }
      } catch {}
      return `<div class="glass row player"><span class="album">${url ? `<img alt="" src="${url}" referrerpolicy="no-referrer">` : icon('music')}</span><span><b>${esc(a.media_title || 'Sonos')}</b><small>${esc(a.media_artist)} · ${esc(r.name)}</small></span>${btn('toggle:' + id, icon(play ? 'pause' : 'play'), play ? 'Pause' : 'Abspielen', 'play')}</div>`
    }
    return ''
  }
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
    const temps = [...new Set(C.rooms.filter((r) => !r.outside).map((r) => r.temp))]
      .map(num)
      .filter(Number.isFinite)
    const avg = temps.reduce((a, b) => a + b, 0) / temps.length
    const list = risks(),
      rows = alarms?.list() || [],
      count = list.length + rows.length
    const alarm = state(C.alarm) === 'triggered' || rows.some((row) => row.severity === 'red')
    const yellow = rows.some((row) => row.severity === 'yellow')
    const quiet =
      rows.length &&
      state(C.alarm) !== 'triggered' &&
      !rows.some((row) => row.fresh && (!alarm || row.severity === 'red'))
    const status = alarm
      ? 'Achtung'
      : yellow
        ? S.lang?.startsWith('de')
          ? 'Warnung'
          : 'Warning'
        : count
          ? 'Fast ruhig'
          : 'Alles ruhig'
    const secure =
      contacts.filter((id) => state(id) === 'off').length +
      C.locks.filter((id) => state(id) === 'locked').length
    const orb = (action, symbol, text, label) =>
      btn(action, icon(symbol) + text, label + ' · ' + text, 'glass orb ' + symbol)
    const light = orb(
      'lights',
      'bulb',
      lights.filter((id) => state(id) === 'on').length + ' an',
      'Licht und Rollos',
    )
    const heat = orb('heat', 'temp', fmt(avg, 1, '°C'), 'Heizung')
    return `<section class="page pulse">
    <header><div><small>${hr < 5 ? 'Gute Nacht' : hr < 11 ? 'Guten Morgen' : hr < 18 ? 'Guten Tag' : 'Guten Abend'}${S.first ? ', ' + esc(S.first) : ''}</small><h1>${C.homeStatus ? btn('homeStatus', esc(missing(C.homeStatus) ? 'Status –' : state(C.homeStatus)) + ' <span>⌄</span>', 'Home-Status · ' + esc(state(C.homeStatus)), 'mode-title') : 'Zuhause'}</h1></div>
    ${btn('weather', icon(state(C.weather) === 'sunny' ? 'sun' : 'cloud', 17) + fmt(attr(C.weather).temperature, 1, '°C'), weather(), 'glass pill weather')}
    </header>
    <div class="orbit"><div class="glass core ${alarm ? 'tint alarm' : yellow ? 'tint yellow' : ''} ${quiet ? 'quiet' : ''}" aria-live="polite"><strong>${!S.online && !Object.keys(S.entities).length ? 'Verbinden …' : status}</strong>
    ${count ? `<small>${count} Hinweis${count > 1 ? 'e' : ''} offen</small>` : ''}</div>
    ${evening ? light : heat}${evening ? heat : light}
    ${orb('energie', 'bolt', fmt(watts(C.house), 0, 'W'), 'Energie')}
    ${orb('security', secure === contacts.length + C.locks.length ? 'lock' : 'open', contacts.length + C.locks.length ? secure + '/' + (contacts.length + C.locks.length) : '–', 'Sicherheit')}</div>
    ${count ? '<h3>Braucht dich</h3>' + rows.map(alarms?.card || String).join('') + list.map(notice).join('') : ''}
    ${routineCard(C, S)}${player()}${automation()}
    ${btn('details', 'Weitere Bereiche ' + icon('next', 16), '', 'more')}
  </section>`
  }
  return { puls, risks }
}
