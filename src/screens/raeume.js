import { icon, btn } from '../ui.js'
export function roomView({
  C,
  S,
  kind,
  devices,
  level,
  attr,
  num,
  state,
  missing,
  fmt,
  esc,
  name,
  clamp,
}) {
  function tile(id) {
    const k = kind(id),
      a = attr(id),
      off = missing(id),
      n = level(id)
    const lamp = k === 'light',
      blind = k === 'cover',
      heat = k === 'climate',
      music = k === 'media_player'
    const dim =
      lamp && (!a.supported_color_modes || a.supported_color_modes.some((mode) => mode !== 'onoff'))
    const slider = dim || blind || heat
    const min = heat ? (a.min_temp ?? 16) : 0,
      max = heat ? (a.max_temp ?? 28) : 100
    const on = !off && (lamp ? n > 0 : ['on', 'playing', 'heat', 'auto', 'cool'].includes(state(id)))
    const rgb = a.rgb_color
    const color = lamp
      ? rgb?.length === 3
        ? 'rgb(' + rgb.map(Number).join(',') + ')'
        : C.colors[id] || C.palette.gold
      : heat
        ? C.palette.heat
        : C.palette.music
    const label = blind
      ? C.names[id]
        ? name(id)
        : 'Rollo offen'
      : heat
        ? 'Soll · ↔'
        : music
          ? 'Sonos'
          : k === 'fan'
            ? 'Lüftung'
            : name(id)
    const text = off
      ? 'Offline'
      : heat
        ? fmt(n, 1, '°C')
        : blind || (dim && on)
          ? fmt(n, 0, '%')
          : on
            ? 'An'
            : 'Aus'
    const role = slider
      ? `role="slider" aria-valuenow="${n}" aria-valuemin="${min}" aria-valuemax="${max}" aria-valuetext="${text}" aria-orientation="${heat ? 'horizontal' : 'vertical'}"`
      : `aria-pressed="${on}"`
    let graphic = icon(music ? 'music' : 'power')
    if (lamp) graphic = (dim ? '<i class="liquid"></i>' : '') + '<i class="dot"></i>'
    if (blind) graphic = '<i class="slats"></i>'
    if (heat)
      graphic = `<svg class="arc" viewBox="0 0 120 68" aria-hidden="true"><path d="M8 60a52 52 0 0 1 104 0"/><path pathLength="100" stroke-dasharray="${clamp(((n - min) * 100) / (max - min))} 100" d="M8 60a52 52 0 0 1 104 0"/></svg>`
    return `<button data-id="${id}" data-key="${id}" class="glass tile ${k} ${off ? 'offline' : on ? 'tint active' : ''}" style="--c:${color};--level:${n / 100}" aria-label="${label}" ${off ? 'disabled' : role}>${off ? '' : graphic}<strong>${text}</strong><span>${label}</span></button>`
  }
  function rooms() {
    const r = S.room
    if (!r) return '<section class="page empty">Keine Bereiche eingerichtet</section>'
    const air = num(r.co2)
    const open = r.contacts.filter((id) => state(id) === 'on')
    return `<section class="page stack"><div class="edges"></div>
      <article class="glass room" data-key="${r.id}">
      <header><div><h2>${esc(r.name)}</h2><small>${fmt(num(r.temp), 1, '°C')} · ${fmt(num(r.humidity), 0, '%')} Feuchte · CO₂ ${!Number.isFinite(air) ? '–' : air < 1000 ? 'gut' : 'hoch'}</small></div>
      <div class="pages">${btn('plan', icon('plan', 20), 'Grundriss')}<div>${C.rooms.map((x) => `<i class="${x === r ? 'here' : ''}"></i>`).join('')}</div></div></header>
      ${open.map((id) => btn('info:' + id, name(id) + ' offen', '', 'contact')).join('')}
      <div class="grid">${devices(r).map(tile).join('') || '<small>Keine Geräte</small>'}</div>
      <footer>${btn('prev', icon('prev', 18), 'Voriger Raum')}<span>Tippen zum Schalten · Halten für Farbe</span>${btn('next', icon('next', 18), 'Nächster Raum')}</footer>
      </article></section>`
  }
  return { tile, rooms }
}
