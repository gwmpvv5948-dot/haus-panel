import { ventilation } from './ventilation.js'
import { acSheet } from './ac-sheet.js'
import { waterHTML } from './water.js'
import { climateHTML } from './room-climate.js'
import { forecastView } from './forecast.js'
import { extraNotices } from './attention.js'
import { garageCard, gateView } from './garage.js'
import { modes } from './home-status.js'
import pkg from '../package.json' with { type: 'json' }
import { btn, icon } from './ui.js'
export function details(host, key, id) {
  const { C, S, state, attr, fmt, num, watts, name, esc, kind, contacts, devices, weather } = host.m
  if (key === 'fan' && C.vent && !id) return ventilation(host)
  if (key === 'ac') return acSheet(host,id)
  const titles = {
    roomClimate: '<small>' + esc(host.climateView?.room.name) + '</small>Raumklima',
    attentionDetails: 'Braucht dich',
    media: C.radioGroup?.includes(id) ? 'Küche + Esszimmer' : name(id),
    homeStatus: 'Home-Status',
    dial: 'Solltemperatur',
    security: 'Sicherheit',
    gateConfirm: host.pendingGate?.command === 'close' ? 'Garage schließen?' : 'Garage öffnen?',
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
  const chips = (items) => items.map((item) => btn('detail:' + item, titles[item], '', 'chip')).join('')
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
    case 'roomClimate':
      body = climateHTML(host)
      break
    case 'media': {
      const volume = host.volumeDrag?.id === id ? host.volumeDrag.value : host.m.level(id)
      const a = attr(id),
        playing = state(id) === 'playing',
        group = C.radioGroup?.includes(id),
        flags = a.supported_features
      body = `<section class="mini">${icon('music', 40)}<b>${esc(a.media_title || a.source || 'Musik')}</b><small>${esc(a.media_artist || a.media_album_name || (playing ? 'Wiedergabe' : 'Pausiert'))}</small>
${group && playing ? btn('radioStart', icon('music', 16) + ' Radioeins', 'Radioeins in Küche und Esszimmer starten', 'station') : ''}
<div class="row">${flags & 16 ? btn('prevTrack:' + id, icon('trackBack', 24), 'Vorheriger Titel', 'chip') : ''}${btn(group ? 'radio' : 'toggle:' + id, icon(playing ? 'pause' : 'play'), playing ? 'Pause' : 'Abspielen', 'play')}${flags & 32 ? btn('nextTrack:' + id, icon('trackNext', 24), 'Nächster Titel', 'chip') : ''}</div>
${Number.isFinite(a.volume_level) ? `<label class="volume"><span>Lautstärke</span><output>${volume} %</output><input aria-label="Lautstärke" type="range" min="0" max="100" data-volume="${id}" value="${volume}"></label>` : ''}</section>`
      break
    }
    case 'homeStatus':
      body = modes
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
      const valid =
        [closing ? 'open' : 'closed', 'stopped'].includes(gateView(host.m)?.state) && S.online
      body = valid
        ? (closing
            ? '<p>Nur bei freier Sicht bestätigen. Der Kontakt erkennt keine Torbewegung.</p><p><b>Tor vollständig offen, still und Bereich frei?</b></p>'
            : '<p>Ist der Torbereich frei und einsehbar?</p>') +
          btn('gateConfirmAction', closing ? 'Ja, Garage schließen' : 'Öffnen bestätigen', '', 'chip') +
          btn('close', 'Abbrechen', '', 'chip')
        : 'Torstatus geändert · Bitte erneut prüfen'
      break
    }
    case 'security':
      body =
        garageCard(host.m, true) +
        [...C.locks, ...contacts.filter((k) => k !== C.gate?.contact), C.alarm]
          .filter(Boolean)
          .map(entry)
          .join('')
      break
    case 'details':
      body =
        chips(['water', 'car', 'fan', 'circuits', 'security', 'lights', 'heat']) +
        '<p>HAUS-OPS</p>' +
        btn(
          'alarmTone',
          (host.localize ? 'Panel sounds' : 'Panel-Töne') + ' · ' + (host.tones ? 'An' : 'Aus'),
          '',
          'chip',
        ) +
        (S.demo
          ? '<p>Demo</p>' +
            ['yellow', 'red', 'both', 'normal']
              .map((level, i) =>
                btn(
                  'demoAlert:' + level,
                  (host.localize
                    ? ['Yellow', 'Red', 'Both', 'Reset']
                    : ['Gelb', 'Rot', 'Beide', 'Zurücksetzen'])[i],
                  '',
                  'chip',
                ),
              )
              .join('')
          : '') +
        (host.narrow
          ? btn('menu', host.localize ? 'Home Assistant menu' : 'Home Assistant-Menü', '', 'chip')
          : '') +
        '<p>ⓘ Haus Panel · v' +
        esc(pkg.version) +
        (S.demo ? ' · Demo' : '') +
        '</p>'
      break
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
      body = C.circuits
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
    case 'lights':
      body = C.rooms
        .map((r) => {
          const list = devices(r).filter((k) =>
            key === 'heat' ? kind(k) === 'climate' && !C.ac?.[k] : kind(k) === 'cover' || r.lights.includes(k),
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
      body += btn('info:' + id, 'Details', '', 'chip')
      break
    }
  }
  return (
    '<header><h2 id="heading">' +
    (titles[key] || 'Haus') +
    '</h2>' +
    btn('close', icon('close'), 'Schließen', 'chip') +
    '</header><div class="detail-body">' +
    (body || 'Keine Geräte') +
    '</div>'
  )
}
