import { limit } from '../media.js'
import { label as acLabel, hues } from '../ac.js'
import { labels } from '../air.js'
import { icon, btn } from '../ui.js'
export function roomView({
  C,
  S,
  roomOrder,
  kind,
  devices,
  level,
  attr,
  num,
  state,
  missing,
  fmt,
  formatLevel,
  esc,
  name,
}) {
  function tile(id) {
    const k = kind(id),
      a = attr(id),
      off = missing(id),
      n = level(id)
    if (C.ac?.[id]) {
      const mode = state(id)
      const power = num(C.ac[id].power)
      return `<button class="glass ac-tile" data-key="${id}" data-action="ac:${id}" style="--tint:${hues[mode] || hues.off}">${icon('snow', 24)}<strong>Klimaanlage</strong><small>${off ? 'Keine Verbindung' : esc(acLabel(mode))}${!off && mode !== 'off' && Number.isFinite(a.temperature) ? ' · ' + fmt(a.temperature, 1, '°C') : ''}</small>${Number.isFinite(power) ? '<small>' + fmt(power, 0, 'W') + '</small>' : ''}</button>`
    }
    if (k === 'climate' && !off) {
      const actual =
        C.roomTemperatureOverrides?.includes(S.room?.id) && Number.isFinite(num(S.room?.temp))
          ? num(S.room.temp)
          : (a.current_temperature ?? num(S.room?.temp))
      return `<div class="glass tile climate" data-key="${id}" aria-label="${name(id)}">
 <small>Ist ${fmt(actual, 1, '°C')}</small>
 ${btn('dial:' + id, 'Soll <b>' + fmt(n, 1, '°C') + '</b>', name(id) + ' · Soll ' + fmt(n, 1, '°C'))}
 <div>${btn('minus:' + id, '−', 'Temperatur senken')}${btn('plus:' + id, '+', 'Temperatur erhöhen')}</div></div>`
    }
    const lamp = k === 'light',
      blind = k === 'cover',
      music = k === 'media_player',
      fan = k === 'fan'
    const dim =
      lamp &&
      (!a.supported_color_modes ||
        a.supported_color_modes.some((mode) => !['onoff', 'unknown'].includes(mode)))
    const slider =
      dim ||
      blind ||
      (music && Number.isFinite(a.volume_level)) ||
      (fan && (Number.isFinite(a.percentage) || a.supported_features & 1))
    const on = !off && ['on', 'playing', 'open'].includes(state(id))
    const color = lamp
      ? a.rgb_color?.length === 3
        ? 'rgb(' + a.rgb_color.map(Number).join(',') + ')'
        : C.colors[id] || C.palette.gold
      : C.palette.music
    const label = name(id)
    const text = off
      ? 'Offline'
      : slider && (on || music || blind)
        ? formatLevel(id, n)
        : on
          ? 'An'
          : 'Aus'
    const sonos = music && slider && C.players?.[id]?.sonos
    const role = slider
      ? `role="slider" aria-valuenow="${n}" aria-valuemin="0" aria-valuemax="${sonos ? limit({C},id) : 100}" aria-valuetext="${text}" aria-orientation="vertical"`
      : `aria-pressed="${on}"`
    let graphic = icon(music ? 'music' : 'power')
    if (lamp) graphic = '<i class="dot"></i>'
    if (slider) graphic = '<i class="liquid"></i>' + graphic
    if (blind) graphic = '<i class="slats"></i>' + icon('blinds', 28)
    const extra =
      !off && music
        ? btn('roomPlayer:' + id, icon('play', 16), label + ' · Player öffnen', 'tile-more')
        : !off && (lamp || fan)
        ? btn((lamp ? 'color:' : 'fanSheet:') + id, '•••', label + ' Details', 'tile-more')
        : ''
    return `<div class="cell" data-key="${id}"><button data-id="${id}" class="glass tile ${k}${sonos ? ' sonos-volume' : ''} ${off ? 'offline' : on ? 'tint active' : ''}" style="--c:${color};--level:${n / 100}" aria-label="${label}" ${off ? 'disabled' : role}>${off && !blind ? '' : graphic}<strong>${text}</strong><span>${label}</span></button>${extra}</div>`
  }
  function rooms() {
    const r = S.room
    if (!r) return '<section class="page empty">Keine Bereiche eingerichtet</section>'
    const air = num(r.co2)
    const summary = [Number.isFinite(num(r.temp)) && fmt(num(r.temp),1,'°C'),
      Number.isFinite(num(r.humidity)) && fmt(num(r.humidity),0,'%')+' Feuchte',
      C.air && Number.isFinite(air) && 'CO₂ '+labels[C.air.stage(C.air.score('co2',air))]].filter(Boolean).join(' · ')
    const open = r.contacts.filter((id) => state(id) === 'on')
    return `<section class="page stack">
 <article class="glass room" data-key="${r.id}">
 <header>${roomOrder.length > 1 ? btn('prevRoom', '‹', 'Vorheriger Raum') : ''}<div><h2>${esc(r.name)}</h2><button class="open-air" data-action="roomClimate"><small>${summary || 'Luftqualität'} ›</small></button></div>${roomOrder.length > 1 ? btn('nextRoom', '›', 'Nächster Raum') : ''}${C.child ? '' : btn('plan', icon('plan', 20), 'Grundriss')}</header>
 <div class="grid">${devices(r).map(tile).join('') || '<small>Keine Geräte</small>'}</div>
 ${btn('expandRoom', '', '', 'expand-room')}
 ${open.length ? '<div class="contacts">' + open.map((id) => C.child ? '<span>' + name(id) + ' offen</span>' : btn('info:' + id, name(id) + ' offen', '', 'contact')).join('') + '</div>' : ''}
 </article></section>`
  }
  return { tile, rooms }
}

// Measure the space actually left after the header, safe areas and contacts.
export function fitRoom(host) {
  const grid = host.$('.room .grid')
  if (!grid) return
  const more = host.$('.expand-room'),
    items = [...grid.children],
    expanded = host.m.S.expandedRoom === host.m.S.room.id
  const cols = getComputedStyle(grid).gridTemplateColumns.split(' ').length
  const gap = parseFloat(getComputedStyle(grid.parentElement).rowGap)
  const buttonHeight = parseFloat(getComputedStyle(more).minHeight)
  const available = grid.clientHeight - 12 + (more.hidden ? 0 : more.offsetHeight + gap)
  const rows = Math.ceil(items.length / cols)
  const fit = (h) => Math.max(1, Math.floor((h + 10) / 124))
  const capacity = rows <= fit(available) ? rows : fit(available - buttonHeight - gap)
  const count = Math.max(0, items.length - capacity * cols)
  more.hidden = !count
  more.textContent = expanded
    ? host.localize
      ? 'Less'
      : 'Weniger'
    : '+ ' + count + (host.localize ? ' more' : ' weitere')
  more.setAttribute('aria-expanded', String(expanded))
  // Keep the radiator and independent AC together on compact room cards.
  const visible = new Set(items.slice(0, capacity * cols))
  const climate = items.filter((item) => item.matches('.climate, .ac-tile'))
  if (climate.some((item) => item.matches('.ac-tile'))) {
    for (const tile of climate) {
      if (visible.has(tile)) continue
      const replace = [...visible].reverse().find((item) => !climate.includes(item))
      if (replace) {
        visible.delete(replace)
        visible.add(tile)
      }
    }
  }
  items.forEach((item) => (item.hidden = !expanded && !visible.has(item)))
  grid.style.setProperty(
    '--size',
    Math.max(
      114,
      Math.min(170, Math.floor((available - (count ? buttonHeight + gap : 0) + 10) / capacity) - 10),
    ) + 'px',
  )
}
