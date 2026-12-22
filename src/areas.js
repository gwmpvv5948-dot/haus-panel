import { routineEditor } from './routines.js'
import { securityState } from './security.js'
import { indoorAverage } from './screens/puls.js'
import { stages, ventState } from './ventilation.js'
import { waterData } from './water.js'
import { btn, icon } from './ui.js'
import pkg from '../package.json' with { type: 'json' }

function ventilation(m) {
  const { C, state, attr } = m
  if (C.vent) {
    const v = ventState(m)
    return v.locked ? '–' : v.minutes ? 'Turbo · ' + v.minutes + ' min' : stages[v.level][0]
  }
  if (state(C.fan) === 'off') return 'Aus'
  return state(C.fan) === 'on' ? attr(C.fan).preset_mode || 'An' : '–'
}
export function areaValues(m) {
  const { C, S, state, attr, fmt, num, watts } = m
  const lights = [...new Set(C.lightRooms?.flatMap((r) => r.lights) ?? m.lights)]
  const available = lights.filter((id) => !attr(id).restored && ['on', 'off'].includes(state(id)))
  const n = available.filter((id) => state(id) === 'on').length
  const temp = indoorAverage(C.rooms, num)
  const { liters } = waterData(m, C.securityZone)
  const power = watts(C.house)
  const car = C.fleet?.[0]?.ids.battery ? Number(state(C.fleet[0].ids.battery)) : m.missing(C.car) || attr(C.car).restored ? NaN : num(C.car)
  const saved = C.live?.saved
  const valid = (x) => Number.isFinite(x) && x >= 0 && x <= 100
  const security = securityState(m)
  if (state(C.alarm) === 'triggered') Object.assign(security, { title: 'Alarm ausgelöst', tone: 'red' })
  if (!S.online) security.title = 'Keine Verbindung'
  const cards = [
    [
      'lights',
      'bulb',
      'Licht und Rollos',
      '#ffce68',
      available.length
        ? (n === 1 ? '1 Licht an' : n + ' Lichter an') +
          (available.length < lights.length
            ? ' · ' + (lights.length - available.length) + ' offline'
            : '')
        : '–',
    ],
    ['heat', 'radiator', 'Heizung', '#ff9e74', Number.isFinite(temp) ? 'Ø ' + fmt(temp, 1, '°C') : '–'],
    ['fan', 'breeze', 'Lüftung', '#6ee5cf', ventilation(m)],
    [
      'water',
      'drop',
      'Wasser',
      '#75ccff',
      Number.isFinite(liters) ? fmt(liters, 0, 'l') + ' heute' : '–',
    ],
    ['circuits', 'bolt', 'Stromkreise', '#c0b0ff', fmt(power, 0, 'W')],
    [
      'car',
      'vehicle',
      'Fahrzeug',
      '#9cdbfc',
      valid(car) ? fmt(car, 0, '%') + ' geladen' : valid(saved) ? 'Zuletzt ' + fmt(saved, 0, '%') : '–',
    ],
  ]
  return { security, cards }
}
export function areasView(host) {
  const { esc, S } = host.m
  const { security: s, cards } = areaValues(host.m)
  const next = icon('next', 18)
  const card = ([key, symbol, title, color, value]) =>
    btn(
      'detail:' + key,
      `<i style="color:${color}">${icon(symbol)}</i>${next}<strong>${title}</strong><small>${S.online ? esc(value) : 'Offline'}</small>`,
      '',
      'ar-card',
    )
  const demo = S.demo
    ? '<details><summary>Demo</summary>' +
      ['yellow', 'red', 'both', 'normal']
        .map((level, i) =>
          btn('demoAlert:' + level, ['Gelb', 'Rot', 'Beide', 'Zurücksetzen'][i], '', 'chip'),
        )
        .join('') +
      '</details>'
    : ''
  return `<div class="ar"><header><h2 id="heading" tabindex="-1" autofocus>Weitere Bereiche</h2>${btn('close', icon('close'), 'Schließen', 'ar-close')}</header>
 <div class="ar-body">${btn('detail:security', `<i>${icon('shieldLock', 25)}</i><div><strong>Sicherheit</strong><small>${esc(s.title)}</small></div><b>${s.total ? s.secured + '/' + s.total : '–'}</b>${next}`, '', 'ar-safe ar-' + s.tone)}
 <div class="ar-grid">${cards.map(card).join('')}</div>
 ${host.m.life && host.m.hut.life ? btn('detail:hutLife', icon('house',20) + 'Hüttchens Alltag · ' + esc(host.m.life.mood) + next, '', 'ar-menu') : ''}
 ${btn('hutOptions', icon('house',20) + 'Hüttchen · Puls-Figur' + next, '', 'ar-menu')}
 ${routineEditor(host.m.C,'morning',true)}${routineEditor(host.m.C,'night',true)}
 ${host.narrow ? btn('menu', icon('menu', 20) + 'Home Assistant-Menü' + next, '', 'ar-menu') : ''}
 <footer>Hüttchen · v${esc(pkg.version)}</footer>${demo}</div></div>`
}
