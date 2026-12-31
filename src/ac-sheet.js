import { modes, hues, label, settings, adjustable, bounds, target, sendAC, changeMode } from './ac.js'
import { acHistory } from './ac-history.js'
import { icon, btn } from './ui.js'
import { localTime } from './gate-history.js'
const symbols = {
  cool: 'snow',
  dry: 'drop',
  fan_only: 'breeze',
  heat: 'flame',
  off: 'power',
  heat_cool: 'sun',
  auto: 'sun',
}
const swings = { off: '⫪', vertical: icon('swingVertical',20), horizontal: icon('swingHorizontal',20), both: '✥' }
const fanLevels = new Map([
  ['auto', 0], ['silent', 1], ['quiet', 1], ['low', 2], ['medium', 3],
  ['middle', 3], ['high', 4], ['full', 5], ['turbo', 5],
])
const fanLevel = (v) => fanLevels.get(v?.toLowerCase()) ?? 6
function fanGlyph(v) {
  const level = fanLevel(v)
  if (level === 0)
    return '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 9a9.5 9.5 0 1 0 0 6M21 4v5h-5M8.5 16l3.5-9 3.5 9M10 13h4"/></svg>'
  if (level > 5) return icon('breeze', 20)
  return `<em aria-hidden="true">${[1, 2, 3, 4, 5].map((j) => `<i style="height:${4 * j}px;opacity:${j <= level ? 1 : 0.28}"></i>`).join('')}</em>`
}
const presetDefault = (a, d) =>
  a.preset_modes?.find((x) => ['none', 'normal', 'default'].includes(x.toLowerCase())) ??
  d.previousPreset ??
  a.preset_modes?.[0]
const degree = (n) => (Number.isFinite(n) ? n.toFixed(1).replace('.', ',') + '°' : '–')
const clock = (stamp, zone) =>
  Number.isFinite(Date.parse(stamp)) ? localTime(Date.parse(stamp), zone).hm : '–'
function machine(a) {
  const lines = [-2, -1, 0, 1, 2]
    .map((n) => `<path d="M${130 + n * 31} 0 q${n * 2} 12 0 24 t${n * 2} 27"/>`)
    .join('')
  return `<div class="ac-machine" aria-hidden="true"><div></div>${a.mode === 'off' ? '' : `<svg viewBox="0 0 260 55" preserveAspectRatio="none" class="${['vertical', 'horizontal', 'both'].includes(a.swing_mode) ? a.swing_mode : ''}" style="--speed:${[1.1, 2.4, 1.65, 1.1, 0.65, 0.5, 1.1][fanLevel(a.fan_mode)]}s"><g>${lines}</g></svg>`}</div>`
}
function group(m, a, key, title, options) {
  if (!options?.length) return ''
  const mode = key === 'mode'
  return `<div>${mode ? '' : '<div class="ac-cap">' + title + '</div>'}<div class="ac-strip ${key}" role="radiogroup" aria-label="${title}">${options
    .map((v) => {
      const glyph = mode
        ? icon(symbols[v], 20)
        : key === 'swing_mode'
          ? '<em>' + (swings[v.toLowerCase()] || swings.vertical) + '</em>'
          : fanGlyph(v)
      return `<button role="radio" aria-checked="${v === a[key]}" data-action="acSet:${key}:${encodeURIComponent(v)}">${glyph}${m.esc(label(v, key))}</button>`
    })
    .join('')}</div></div>`
}
function ruler(a, n, actual) {
  const { min, max } = bounds(a)
  const enabled = adjustable(a.mode) && Number.isFinite(a.temperature) && !a.locked
  const ticks = []
  for (let i = Math.ceil(min * 2); i <= max * 2; i++) {
    const v = i / 2
    ticks.push(
      `<i style="left:${(v - min) * 38}px" class="${i % 2 ? 'half' : ''}">${i % 4 ? '' : '<span>' + v + '°</span>'}</i>`,
    )
  }
  const dot = Number.isFinite(actual)
    ? `<b style="left:${Math.max(-143, Math.min(143, 38 * (actual - n)))}px">Raum</b>`
    : ''
  return `<div class="ac-ruler ${a.preview ? 'moving' : ''}" role="slider" aria-label="Solltemperatur" tabindex="${enabled ? 0 : -1}" aria-disabled="${!enabled}" aria-valuemin="${min}" aria-valuemax="${max}" aria-valuenow="${n}" aria-valuetext="${degree(n).replace('°', ' Grad')}, Raum ${degree(actual).replace('°', ' Grad')}"><div style="transform:translateX(${(min - n) * 38}px)">${ticks.join('')}</div>${dot}</div>`
}
function nextPlan(m, d, zone) {
  if (m.S.demo)
    return '<div class="ac-next">Morgen 06:30 · Heizen 22°<small>Werktag früh · Demo</small></div>'
  const id = d.plan
  if (!id || m.missing(id) || (id.startsWith('automation.') && m.state(id) !== 'on')) return ''
  const a = m.attr(id),
    date = Date.parse(a.next_trigger || a.next_event || a.start_time)
  if (
    !(date > Date.now()) ||
    a.schedule_enabled === false ||
    (id.startsWith('schedule.') && m.state(id) === 'on')
  )
    return ''
  const time = new Intl.DateTimeFormat('de-DE', {
    timeZone: zone,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
  return btn('info:' + id, time + ' · ' + m.name(id) + ' · Plan ›', '', 'ac-next')
}
function outdoorTemperature(m,d) {
  const valid = t => Number.isFinite(t) && t >= -50 && t <= 60
  const t = m.num(d.outdoor)
  if (valid(t) && (!m.attr(d.outdoor).unit_of_measurement || m.attr(d.outdoor).unit_of_measurement === '°C')) return t
  const id = d.outdoorWeather
  if (!id || m.missing(id)) return
  const { temperature, temperature_unit } = m.attr(id)
  if ((!temperature_unit || temperature_unit === '°C') && valid(temperature)) return temperature
}
export function acSheet(host, id) {
  const { m } = host,
    d = m.C.ac[id],
    a = settings(m, d),
    mode = a.mode || 'off',
    off = mode === 'off'
  const zone = host.hass.config?.time_zone,
    actual = a.current_temperature ?? m.num(d.temp),
    outdoor = outdoorTemperature(m,d)
  const n = d.preview ?? a.temperature ?? 22,
    delta = n - actual
  const hue = hues[mode] || hues.off
  const run = d.run
  const since = clock(m.entity(id).last_changed, zone)
  const presets =
    a.preset_modes?.filter((v) => !['none', 'normal', 'default'].includes(v.toLowerCase())) || []
  const preset = presets.includes(a.preset_mode) ? ' · ' + m.esc(label(a.preset_mode)) : ''
  const title = m.esc(d.room) + ' · ' + m.esc(label(mode)) + preset
  const tabs = Object.values(m.C.ac)
  const supported = modes.filter(
    (v) =>
      a.hvac_modes?.includes(v) &&
      !(v === 'auto' && a.hvac_modes.includes('heat_cool') && mode !== 'auto') &&
      !(v === 'heat_cool' && mode === 'auto'),
  )
  const disabled = !adjustable(mode) || !Number.isFinite(a.temperature)
  const diff = Math.abs(delta)
  let line = 'Raum ' + degree(actual)
  if (Number.isFinite(outdoor)) line += ' · außen ' + degree(outdoor)
  if (off) line += since === '–' ? '' : ' · seit ' + since + ' aus'
  else if (mode === 'fan_only') line += ' · nur Umluft'
  else if (mode === 'dry') {
    const h = m.num(d.humidity)
    if (Number.isFinite(h)) line += ' · Feuchte ' + m.fmt(h, 0, '%')
  } else if (!disabled && Number.isFinite(delta)) {
    const rate = d.rates?.[mode]
    if (diff <= 0.30001) line += ' · Ziel erreicht, hält'
    else if ((mode === 'heat' && delta > 0) || (mode === 'cool' && delta < 0)) {
      line += ' · ' + (delta > 0 ? 'heizt noch +' : 'kühlt noch −') + degree(diff)
      if (rate && m.C.ac_eta !== false) line += ' · ca. ' + Math.round(diff / rate) + ' min'
    } else line += ' · ' + (mode === 'heat' || mode === 'cool' ? 'Ziel erreicht, hält' : 'Auto')
  }
  const watts = m.num(d.power) * (m.attr(d.power).unit_of_measurement === 'kW' ? 1000 : 1)
  const energy = d.energy || d.power || d.daily
  const usage = d.usage
  const daily = m.num(d.daily)
  const today = Number.isFinite(daily) ? daily : usage?.today
  const kwh = (v) => m.fmt(v, 1, 'kWh')
  const resume =
    run && supported.includes(run.mode)
      ? `<button class="ac-resume" style="--resume:${hues[run.mode]}" data-action="acResume">${icon(symbols[run.mode])}<span>Wie zuletzt starten<small>${m.esc(label(run.mode))}${adjustable(run.mode) && Number.isFinite(run.temperature) ? ' auf ' + degree(run.temperature) : ''}${run.fan_mode ? ' · Lüfter ' + m.esc(label(run.fan_mode)) : ''}</small></span>›</button>`
      : ''
  const temp = `<div class="ac-set ${disabled ? 'dim' : ''}"><button data-action="acStep:-1" aria-label="Temperatur senken" ${disabled ? 'disabled' : ''}>−</button><strong>${Number.isFinite(a.temperature) ? degree(n) : '–'}</strong><button data-action="acStep:1" aria-label="Temperatur erhöhen" ${disabled ? 'disabled' : ''}>+</button></div>`
  return `<div class="ac-sheet" style="--tint:${hue}" data-mode="${m.esc(mode)}" data-key="${id}">
 <header><div><h2 id="heading">Klimaanlage</h2><small>${title}</small></div>${btn('close', icon('close'), 'Schließen', 'chip')}</header>
 ${tabs.length > 1 ? `<div class="ac-tabs">${tabs.map((t) => `<button data-action="ac:${t.id}" aria-pressed="${t === d}">${m.esc(t.room)}</button>`).join('')}</div>` : ''}
 ${a.locked ? `<div class="ac-error" role="alert">Keine Verbindung · seit ${since} · Steuerung gesperrt<div>${host.hass.user?.is_admin && m.S.online ? btn('acReload', 'Gerät neu verbinden') : ''}${btn('info:' + id, 'Details')}</div></div>` : ''}
 <section class="ac-controls" ${a.locked ? 'inert' : ''}>
 ${machine({ ...a, mode })}
 <div>${off ? '<strong class="ac-off">Aus</strong>' : temp}<div class="ac-line">${line}</div></div>
 ${off ? resume : ruler({ ...a, preview: d.preview != null }, n, actual)}
 ${group(m, a, 'mode', 'Modus', supported)}
 ${
   off
     ? `<div class="ac-plans">${nextPlan(m, d, zone)}${Number.isFinite(usage?.week) ? btn('info:' + energy, 'Diese Woche ' + kwh(usage.week) + ' · Ø ' + kwh(usage.week / usage.count) + '/Tag' + (d.most ? ' · meist ' + label(d.most) : '') + ' ›', '', 'ac-next') : ''}</div>`
     : group(
         m,
         a,
         'fan_mode',
         'Lüfter',
         [...(a.fan_modes || [])].sort((a, b) => fanLevel(a) - fanLevel(b)),
       ) +
       group(
         m,
         a,
         'swing_mode',
         'Lamellen',
         [...(a.swing_modes || [])].sort(
           (a, b) =>
             Object.keys(swings).indexOf(a.toLowerCase()) -
             Object.keys(swings).indexOf(b.toLowerCase()),
         ),
       )
 }
 <div class="ac-foot">${presets.map((v) => `<button data-action="acSet:preset_mode:${encodeURIComponent(v)}" aria-pressed="${v === a.preset_mode}" ${off ? 'disabled' : ''}>${m.esc(label(v))}</button>`).join('')}
 ${energy ? btn('info:' + energy, (Number.isFinite(watts) ? m.fmt(watts, 0, 'W') + ' · ' : '') + kwh(today) + ' heute', '', 'ac-energy') : ''}</div>
 </section>${d.error ? '<div class="ac-error ac-failed" role="alert">' + d.error + '</div>' : ''}</div>`
}
export function acAction(host, value) {
  const [action, k, v] = value.split(':'),
    m = host.m
  const d = m.C.ac[action === 'ac' ? k || Object.keys(m.C.ac)[0] : host.detail?.[1]]
  if (!d) return
  if (action === 'ac') {
    host.show('ac', d.id)
    acHistory(host, d)
    return
  }
  const a = settings(m, d)
  if (action === 'acReload') {
    if (a.locked && m.S.online && host.hass.user?.is_admin && !m.S.demo)
      host.hass
        .callService('homeassistant', 'reload_config_entry', { entity_id: d.id })
        .catch(() => host.toast('Verbindung fehlgeschlagen'))
    return
  }
  if (a.locked) return
  if (action === 'acResume' && a.mode === 'off' && d.run) return changeMode(host, d, d.run.mode, true)
  if (action === 'acStep' && Number.isFinite(a.temperature))
    return sendAC(
      host,
      d,
      'temperature',
      target(a, a.temperature + Number(k) * bounds(a).step),
      m.C.ac_delay ?? 800,
    )
  if (action === 'acSet') {
    const n = decodeURIComponent(v)
    if (k === 'mode') return changeMode(host, d, n)
    if (a.mode === 'off') return
    if (k === 'preset_mode' && a[k] !== n && a.preset_modes?.includes(a[k])) d.previousPreset = a[k]
    return sendAC(host, d, k, k === 'preset_mode' && a[k] === n ? presetDefault(a, d) : n)
  }
}
export function bindAC(host, signal) {
  let drag
  const dialog = host.$('dialog')
  dialog.addEventListener(
    'close',
    () => {
      if (drag) {
        delete drag.d.preview
        drag = null
      }
    },
    { signal },
  )
  for (const event of [
    'pointerdown',
    'pointermove',
    'pointerup',
    'pointercancel',
    'lostpointercapture',
    'keydown',
  ])
    dialog.addEventListener(
      event,
      (e) => {
        const ruler = e.target.closest('.ac-ruler')
        if (!ruler) return
        if (
          event === 'keydown' &&
          ['ArrowRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft'].includes(e.key)
        ) {
          e.preventDefault()
          acAction(host, 'acStep:' + (['ArrowRight', 'ArrowUp'].includes(e.key) ? 1 : -1))
          return
        }
        if (event === 'pointerdown') {
          if (!e.isPrimary || e.button !== 0 || ruler.getAttribute('aria-disabled') === 'true') return
          const d = host.m.C.ac[host.detail[1]],
            a = settings(host.m, d)
          ruler.setPointerCapture(e.pointerId)
          drag = { d, a, x: e.clientX, id: e.pointerId }
          ruler.classList.add('moving')
          return
        }
        if (!drag || drag.id !== e.pointerId) return
        const { d, a, x } = drag
        if (host.detail?.[1] !== d.id) {
          delete d.preview
          drag = null
          return
        }
        if (event === 'pointermove') {
          d.preview = target(a, a.temperature, e.clientX - x, false)
          host.queue()
          return
        }
        delete d.preview
        drag = null
        const n = target(a, a.temperature, e.clientX - x)
        if (event === 'pointerup' && n !== a.temperature && settings(host.m, d).mode === a.mode)
          sendAC(host, d, 'temperature', n, host.m.C.ac_delay ?? 800)
        host.queue()
      },
      { signal },
    )
}
