import { energySheet } from './energy-history.js'
import { journalSheet } from './hut-journal.js'
import { outcome } from './hut-test.js'
import { testSheet } from './hut-test.js'
import { lifeSheet } from './hut-life.js'
import { hutOptions } from './huettchen.js'
import { carView } from './fleet-view.js'
import { lightView } from './light-sheet.js'
import { mediaView } from './media-view.js'
import { airView } from './air-view.js'
import { heatingHTML } from './heating.js'
import { ventilation } from './ventilation.js'
import { acSheet } from './ac-sheet.js'
import { waterHTML } from './water.js'
import { forecastView } from './forecast.js'
import { extraNotices } from './attention.js'
import {securityView} from './security.js'
import { gateView } from './garage.js'
import { modes } from './home-status.js'
import { areasView } from './areas.js'
import { btn, icon } from './ui.js'
export function details(host, key, id) {
  return '<div class="sheet-grip" aria-hidden="true"></div>' + detailContent(host,key,id)
}
function detailContent(host, key, id) {
  if (key === 'hutWindows') return `<div class="ar"><header><h2 id="heading">Offene Fenster</h2><button class="ar-close" data-action="close" aria-label="Schließen">×</button></header><div class="ar-body">${host.m.hutWindows.map(id=>btn('info:'+id,host.m.name(id),'','ar-menu')).join('')||'Alle Fenster geschlossen'}</div></div>`
  if (key === 'energyDays') return energySheet(host.m,id)
  if (key === 'journal') return journalSheet(host.m, id, host.hass?.user?.is_admin === true)
  if (key === 'hutStudio') {
    const {energy,interest,mood} = id ? {...id,...outcome(id)} : host.m.life
    const life = host.m.esc(JSON.stringify({energy,interest,mood,traits:host.m.life.traits}))
    return `<div class="ar" data-key="studio"><header><button class="ar-close" data-action="studioBack" aria-label="Zurück">‹</button><h2 id="heading">Animationsstudio</h2><button class="ar-close" data-action="close" aria-label="Schließen">×</button></header><hut-studio life="${life}"></hut-studio></div>`
  }
  if (key === 'hutTest') return testSheet(id)
  if (key === 'hutLife') return lifeSheet(host.m)
  if (key === 'hutOptions') return hutOptions(host)
  if (key === 'auto') return carView(host.m)
  if (key === 'details') return areasView(host)
  if(key==='security') return securityView(host)
  if (key === 'lights') return lightView(host)
  if (key === 'media') return mediaView(host, id)
  if (key === 'luft') return airView(host.m)
  const { C, S, state, attr, fmt, num, watts, name, esc, kind, devices, weather } = host.m
  if (key === 'fan' && C.vent && !id) return ventilation(host)
  if (key === 'ac') return acSheet(host,id)
  const titles = {
    attentionDetails: 'Braucht dich',
    homeStatus: 'Home-Status',
    dial: 'Solltemperatur',
    security: 'Sicherheit',
    gateConfirm: host.pendingGate?.command === 'pulse' ? 'Torimpuls senden?' : host.pendingGate?.command === 'close' ? 'Garage schließen?' : 'Garage öffnen?',
    details: 'Weitere Bereiche',
    water: 'Wasser',
    circuits: 'Stromkreise',
    car: 'Fahrzeug',
    fan: key === 'fan' && id && C.vent ? esc(name(id)) : 'Lüftung',
    lights: 'Licht und Rollos',
    heat: 'Heizung',
    weather: 'Wetter',
    years: 'Jahreswerte',
    color: name(id),
    info: name(id),
  }
  const entry = (k) =>
    btn(
      'info:' + k,
      name(k) +
        ' · ' +
        ({
          on: 'Offen',
          off: 'Zu',
          locked: 'Verriegelt',
          unlocked: 'Nicht verriegelt',
          unavailable: 'Offline',
        }[state(k)] || esc(state(k) || '–')),
      '',
      'chip',
    )
  let body = ''
  switch (key) {
    case 'homeStatus':
      body = modes.filter(mode => mode !== 'Party' || S.entities[C.homeStatus]?.attributes?.options?.includes(mode))
        .map(
          (mode) =>
            `<button class="chip mode-choice" data-action="setMode:${mode}" aria-pressed="${state(C.homeStatus) === mode}" ${S.settingMode || S.runningRoutine || !S.online ? 'disabled' : ''}>${mode}${state(C.homeStatus) === mode ? ' ✓' : ''}</button>`,
        )
        .join('')
      break
    case 'years':
      body = host.years()
      break
    case 'info':
      body = esc(state(id)) + ' · Demo'
      break
    case 'gateConfirm': {
      const closing = host.pendingGate?.command === 'close'
      const pulse = host.pendingGate?.command === 'pulse'
      const view = gateView(host.m)
      const valid = S.online && (view?.impulse
        ? !view.impulse.disabled && !view.impulse.stop && view.impulse.command === host.pendingGate?.command
        : !pulse && [closing ? 'open' : 'closed', 'stopped'].includes(view?.state))
      body = valid
        ? '<div class="gate-question">' + (pulse ? '<p>Fahrtrichtung unbekannt. Nur bei freier Sicht und freiem Torbereich bestätigen.</p>' : closing
            ? '<p>Nur bei freier Sicht bestätigen. Der Kontakt erkennt keine Torbewegung.</p><p><b>Tor vollständig offen, still und Bereich frei?</b></p>'
            : '<p>Ist der Torbereich frei und einsehbar?</p>') +
          btn('gateConfirmAction', pulse ? 'Impuls senden' : closing ? 'Ja, Garage schließen' : 'Öffnen bestätigen', '', 'chip') +
          btn('close', 'Abbrechen', '', 'chip') + '</div>'
        : 'Torstatus geändert · Bitte erneut prüfen'
      break
    }
    case 'water':
      body = waterHTML(host)
      break
    case 'attentionDetails':
      {
        const row = extraNotices(host.m).find((x) => x.key === id)
        body = row ? row.ids.map(entry).join('') : 'Hinweis erledigt'
      }

      break
    case 'car':
      body = 'Tesla · ' + fmt(num(C.car), 0, '%') + ' · ' + fmt(watts(C.ev), 0, 'W')
      break
    case 'weather':
      body =
        weather() +
        ' · ' +
        fmt(attr(C.weather).temperature, 1, '°C') +
        ' · ' +
        fmt(attr(C.weather).humidity, 0, '%') +
        forecastView(host.m)
      break
    case 'circuits':
      body = '<p>Haus gesamt · '+fmt(watts(C.house),0,'W')+'</p>' + C.circuits
        .map((k) => btn('info:' + k, name(k) + ' · ' + fmt(watts(k), 0, 'W'), '', 'chip'))
        .join('')
      break
    case 'fan': {
      const fan = id || C.fan
      if (!fan) break
      body =
        '<p>' +
        esc(state(fan) === 'off' ? 'AUS' : attr(fan).preset_mode || state(fan)) +
        '</p>' +
        ['AUS', ...(attr(fan).preset_modes || C.stages)]
          .map((s, i) => btn('fan:' + i, esc(s), '', 'chip'))
          .join('') +
        (!C.vent && C.timer
          ? '<p>Timer · ' +
            esc(state(C.timer)) +
            '</p>' +
            [15, 30, 60, 0].map((n) => btn('timer:' + n, n ? n + ' min' : 'Stopp', '', 'chip')).join('')
          : '') +
        btn('info:' + fan, 'Details', '', 'chip')
      break
    }
    case 'heat':
      body = heatingHTML(host)
      if (body) break
      // Fall back to the configured thermostats without Heizungsmanager.
      body = C.rooms
        .map((r) => {
          const list = devices(r).filter((k) =>
            kind(k) === 'climate' && !C.ac?.[k],
          )
          return list.length
            ? '<h3>' + esc(r.name) + '</h3><div class="grid">' + list.map(host.tile).join('') + '</div>'
            : ''
        })
        .join('')
      break
    case 'dial': {
      const a = attr(id),
        min = a.min_temp ?? 16,
        max = a.max_temp ?? 28,
        n = host.m.level(id)
      body = `<p>${name(id)}</p><div tabindex="0" role="slider" aria-label="Solltemperatur" aria-valuenow="${n}" aria-valuemin="${min}" aria-valuemax="${max}" data-dial="${id}" class="dial" style="--angle:${(270 * (n - min)) / (max - min) - 135}deg"><strong>${fmt(n, 1, '°C')}</strong></div>`
      break
    }
    case 'color': {
      const a = attr(id),
        modes = a.supported_color_modes || []
      if (modes.some((x) => ['hs', 'rgb', 'rgbw', 'rgbww', 'xy'].includes(x)))
        body += `<button class="wheel" aria-label="Farbkreis"></button><label>Farbton<input type="range" min="0" max="359" value="${Number(a.hs_color?.[0] || 0)}" data-hue></label>`
      if (modes.includes('color_temp'))
        body += `<label>Weißtemperatur<input type="range" min="${Number(a.min_color_temp_kelvin || 2000)}" max="${Number(a.max_color_temp_kelvin || 6500)}" step="50" value="${Number(a.color_temp_kelvin || 3000)}" data-kelvin></label>`
      if (!C.child) body += btn('info:' + id, 'Details', '', 'chip')
      break
    }
  }
  return (
    (key === 'heat' ? '<header class="heat-header">' : '<header>') +
    '<h2 id="heading">' +
    (titles[key] || 'Hüttchen') +
    '</h2>' +
    btn('close', icon('close'), 'Schließen', 'chip') +
    '</header><div class="detail-body">' +
    (body || 'Keine Geräte') +
    '</div>'
  )
}
