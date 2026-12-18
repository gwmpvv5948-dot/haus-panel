import { syncLife } from './hut-life.js'
import { redOpsAlarm } from './alarms.js'
import { demoCards } from './hut-demo.js'
import { additions, conditions, contextScenes } from './hut-context.js'
const hazards = {
  smoke: 'Rauch',
  gas: 'Gas',
  moisture: 'Wasser',
  carbon_monoxide: 'Kohlenmonoxid',
  safety: 'Sicherheit',
}
const storageKey = 'haus:huettchen'
const extras = {
  ...additions,
  paket: 'Paket · nur zufällig',
  willkommen: 'Willkommen · zufällig oder bei Heimkehr',
  regen: 'Regenschirm · bei Regen, unabhängig von der Temperatur',
  fenster: 'Zeigt aufs Fenster · bei gelber Fensterwarnung',
  lampe: 'Taschenlampe · Alarm nach Sonnenuntergang',
  pfeifen: 'Pfeifen',
  rauchringe: 'Rauchringe',
  kraftsport: 'Kraftsport',
  tanzen: 'Tanzen',
  zeigen: 'Auf das ! zeigen',
  lupe: 'Lupe',
  sirene: 'Sirene · tagsüber bei rotem Alarm oder ausgelöster Alarmanlage',
  verstecken: 'Verstecken',
  saegen: 'Starkes Schnarchen',
  traeumen: 'Träumen',
  wegnicken: 'Wegnicken',
  sabbern: 'Sabbern',
}
const defaults = {
  outdoor: '',
  solar: '',
  rainSensor: '',
  machine: '',
  people: null,
  showName: true,
  coldAt: 5,
  solarAt: 10000,
  squish: true,
  vibration: true,
  sound: false,
  strength: 'normal',
  random: true,
  frequency: 'normal',
  disabled: [],
  players: null,
  life: true,
  enabled: true,
  motion: 'full',
  start: '22:30',
  end: '06:00',
  mode: '',
  classes: Object.keys(hazards),
}

export function initHut(m, states, options) {
  let saved
  try {
    saved = JSON.parse(localStorage.getItem(storageKey))
  } catch {}
  const prefs = (m.hut = { ...defaults, ...saved, ...options })
  if (!['gentle', 'normal', 'strong'].includes(prefs.strength)) prefs.strength = 'normal'
  if (!Array.isArray(prefs.classes)) prefs.classes = defaults.classes
  if (!['full', 'blink', 'off'].includes(prefs.motion)) prefs.motion = defaults.motion
  for (const key of ['start', 'end'])
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(prefs[key])) prefs[key] = defaults[key]
  if (typeof prefs.mode !== 'string') prefs.mode = ''
  prefs.sensors = Object.keys(states).filter(
    (id) =>
      id.startsWith('alarm_control_panel.') ||
      (id.startsWith('binary_sensor.') &&
        prefs.classes.includes(states[id].attributes?.device_class)),
  )
  prefs.available = Object.keys(states).filter((id) => id.startsWith('media_player.'))
  if (!Array.isArray(prefs.disabled)) prefs.disabled = []
  if (!Array.isArray(prefs.players)) prefs.players = null
  prefs.personIds = Object.keys(states).filter((id) => id.startsWith('person.'))
  if (!Array.isArray(prefs.people)) prefs.people = prefs.personIds
  for (const key of ['coldAt', 'solarAt'])
    if (!Number.isFinite(prefs[key])) prefs[key] = defaults[key]
  for (const id of [
    ...prefs.sensors,
    ...prefs.available,
    prefs.mode,
    m.C.weather,
    'sun.sun',
    prefs.outdoor,
    prefs.solar,
    prefs.rainSensor,
    prefs.machine,
    ...prefs.people,
  ].filter(Boolean))
    m.monitored.add(id)
}

export function hutState(m, count, now = new Date()) {
  const { sensors, mode, start, end } = m.hut
  const alarm = sensors.find(
    (id) => m.state(id) === (id.startsWith('alarm_control_panel.') ? 'triggered' : 'on'),
  )
  if (alarm) {
    const name =
      m.attr(alarm).friendly_name || m.C.names?.[alarm] || alarm.split('.')[1].replaceAll('_', ' ')
    return { mood: 'alarm', text: 'Alarm · ' + name, alarm }
  }
  const opsAlarm = redOpsAlarm(m)
  if (opsAlarm) return { mood: 'alarm', text: 'Alarm · HAUS-OPS', alarm: opsAlarm }
  if (count) return { mood: 'hinweis', text: count + ' Hinweis' + (count === 1 ? '' : 'e') }
  const time =
    String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0')
  const night =
    start < end ? time >= start && time < end : start !== end && (time >= start || time < end)
  // HA scenes expose their last activation, not an on/off state.
  const cutoff = new Date(now)
  const [hours, minutes] = end.split(':').map(Number)
  cutoff.setHours(hours, minutes, 0, 0)
  if (now < cutoff) cutoff.setDate(cutoff.getDate() - 1)
  const active =
    mode &&
    (mode.startsWith('scene.') ? Date.parse(m.state(mode)) > cutoff : m.state(mode) === 'on')
  const asleep = m.hut.life && m.life && !m.S.demo ? m.life.activity === 'traeumen' : night
  return asleep || active
    ? { mood: 'nacht', text: 'Gute Nacht' }
    : { mood: 'fein', text: 'Alles fein' }
}

export function hutTrigger(m, mood, now) {
  const p = m.hut
  const time = now.getHours() * 60 + now.getMinutes()
  const [h, min] = p.start.split(':').map(Number)
  const elapsed = (time - h * 60 - min + 1440) % 1440
  const scheduled =
    p.start !== p.end &&
    elapsed < (Number(p.end.slice(0, 2)) * 60 + Number(p.end.slice(3)) - h * 60 - min + 1440) % 1440
  const active =
    p.mode &&
    (p.mode.startsWith('scene.') ? Date.parse(m.state(p.mode)) > 0 : m.state(p.mode) === 'on')
  if (active && p.mode.startsWith('scene.')) m.hutSince = Date.parse(m.state(p.mode))
  else if (active && !m.hutActive)
    m.hutSince = Date.parse(m.S.entities[p.mode]?.last_changed) || +now
  m.hutActive = active
  if (mood === 'nacht' && (scheduled ? elapsed < 5 : active && now - m.hutSince < 300000))
    return 'wegnicken'
  if (
    mood === 'alarm' &&
    (redOpsAlarm(m) ||
      p.sensors.some((id) => id.startsWith('alarm_control_panel.') && m.state(id) === 'triggered'))
  )
    return 'sirene'
  if (mood === 'fein' && (p.players ?? p.available).some((id) => m.state(id) === 'playing'))
    return 'tanzen'
  return ''
}

export function hutCore(m, count, fallback, now = new Date()) {
  if (!m.hut?.enabled || (!m.S.online && !Object.keys(m.S.entities).length)) return fallback
  const { mood, text, alarm } = hutState(m, count, now)
  const ids = mood === 'hinweis' ? m.hutWindows || [] : []
  const context = contextScenes(
    m.hut,
    conditions(m, now),
    mood,
    hutTrigger(m, mood, now),
    ids.map((id) => m.S.entities[id]),
    now,
  )
  context.arrival = mood === 'hinweis' && count === 1 && m.S.arrival === 'welcome' && !!m.C.hall
  const activity = m.hut.life && mood === 'fein' && !context.trigger && m.life?.activity
  if (activity && m.hut.random && !context.weather && !context.coffee &&
      ['pfeifen', 'kraftsport', 'tanzen'].includes(activity)) context.activity = activity
  const { trigger } = context
  const prefs = m.hut
  const label = m.esc(text.replace('Alarm · ', 'Alarm: '))
  return `<div class="glass core hut" ${activity ? 'data-life="' + m.esc(activity) + '"' : ''} data-mood="${mood}" aria-live="polite">
    <button data-action="hut" data-source="${alarm || ''}" aria-label="${label}">
    <haus-huettchen ${prefs.squish ? 'squish' : ''} ${prefs.vibration ? 'vibration' : ''} ${prefs.sound ? 'sound' : ''} strength="${prefs.strength}" context="${m.esc(JSON.stringify(context))}" mood="${mood}" scene="${trigger}" idle="${prefs.random ? m.esc(prefs.frequency) : 'off'}" disabled-scenes="${m.esc(prefs.disabled.join(' '))}" motion="${m.hut.motion}" label="${label}"></haus-huettchen>
    <strong>${alarm ? 'Alarm ·<small>' + m.esc(text.slice(8)) + '</small>' : text}</strong></button></div>`
}

export const hutStyle = `
.orbit .hut{border:2px solid #fff3;container-type:inline-size}
.orbit .hut:before{animation:none;opacity:.3}
.hut[data-mood=hinweis]{border-color:#f0b450;--c:#f0b45088}
.hut[data-mood=alarm]{border-color:#f0645a;background:radial-gradient(#ff716333,#90292e88);--c:#f0645a}
.hut[data-mood=nacht]{border-color:#8c96f0;background:radial-gradient(#344481aa,#111735cc);--c:#8c96f088}
.hut>button{position:absolute;inset:0;border-radius:50%;display:flex;flex-direction:column;gap:0}
.hut>button:has(haus-huettchen[squish]){touch-action:none;-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none;user-select:none}
.hut haus-huettchen{display:block;width:62%;aspect-ratio:1;margin-top:-6%}
.hut strong{font-size:min(19px,11.7cqw);font-weight:700;line-height:1.08;max-width:83%;margin-top:-3%}
.hut[data-mood=alarm] strong{width:78%;margin-top:-6%;font-size:min(17px,10cqw)}
.hut strong small{display:block;margin:auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:min(14px,8cqw);letter-spacing:0}
.hut-options label{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:44px}
.hut-options input,.hut-options select{color:white;color-scheme:dark;max-width:60%;padding:7px;border-radius:10px;border:1px solid #fff4;background:#201e35}
.hut-options input[type=checkbox]{width:21px;height:21px}
.hut-demo{display:grid;grid-template-columns:repeat(2,1fr);gap:14px}
.hut-demo article{display:grid;text-align:center;justify-items:center;font-size:13px}
.hut-demo span{width:88%;max-width:140px;border:2px solid #65dfbf;border-radius:50%;aspect-ratio:1;display:grid;place-items:center;margin-bottom:6px}
.hut-demo [data-mood=hinweis] span{border-color:#ffbd52}
.hut-demo [data-mood=alarm] span{border-color:#ff7066}
.hut-demo [data-mood=nacht] span{border-color:#979fff}
.hut-demo haus-huettchen{width:80%}
.hut-options summary{padding:12px 0;cursor:pointer}
.hut-options h3{margin:18px 0 6px}
.hut-options .ar-menu{justify-content:center;margin-top:14px}
`

export function hutOptions(host) {
  const p = host.m.hut,
    esc = host.m.esc
  const modes = Object.entries(host.hass.states).filter(([id]) =>
    /^(input_boolean|scene)\./.test(id),
  )
  const options = (values, current) =>
    values
      .map(
        ([k, v]) =>
          `<option value="${esc(k)}" ${k === current ? 'selected' : ''}>${esc(v)}</option>`,
      )
      .join('')
  const check = (key, title, on) =>
    `<label>${title}<input type="checkbox" name="${key}" ${on ? 'checked' : ''}></label>`
  const select = (key, label, pattern, fallback) =>
    `<label>${label}<select name="${key}">${options(
      [
        ['', fallback],
        ...Object.entries(host.hass.states)
          .filter(([id]) => pattern.test(id))
          .map(([id, e]) => [id, e.attributes?.friendly_name || id]),
      ],
      key === "temperature" ? host.m.life.plan.temperature : p[key],
    )}</select></label>`
  const group = (key, label, ids) =>
    `<details><summary>${label}</summary>${ids.map((id, i) => check(key + i, esc(host.hass.states[id]?.attributes?.friendly_name || host.m.attr(id)?.friendly_name || id), p[key].includes(id))).join('') || 'Keine passenden Entitäten'}</details>`
  return `<div class="ar"><header><h2 id="heading">Hüttchen</h2><button class="ar-close" data-action="close" aria-label="Schließen">×</button></header>
  <div class="ar-body hut-options"><small>Auf diesem Gerät</small>
  <details><summary>Szenenübersicht · Zufall, Wetter und Ereignisse</summary><div class="hut-demo">${demoCards()}</div></details>
  ${check('enabled', 'Figur anzeigen', p.enabled)}
  ${check('life', 'Lebendiges Hüttchen', p.life)}
  <small>Stimmung und Bedürfnisse findest du unter „Weitere Bereiche“ → „Hüttchens Alltag“.</small>
  <label>Animation<select name="motion">${options(
    [
      ['full', 'Voll'],
      ['blink', 'Nur Blinzeln'],
      ['off', 'Aus'],
    ],
    p.motion,
  )}</select></label>
  <details><summary>Hüttchen zerdrücken</summary>
  ${check('squish', 'Hüttchen zerdrücken', p.squish)}
  <label>Stärke<select name="strength">${options([['gentle', 'Sanft'], ['normal', 'Normal'], ['strong', 'Kräftig']], p.strength)}</select></label>
  ${check('vibration', 'Haptik', p.vibration)}
  ${check('sound', 'Ton (außer nachts)', p.sound)}
  </details>
  ${check('random', 'Zufalls-Szenen', p.random)}
  <label>Häufigkeit<select name="frequency">${options(
    [
      ['rare', 'Selten'],
      ['normal', 'Normal'],
      ['often', 'Oft'],
    ],
    p.frequency,
  )}</select></label>
  <details><summary>Szenen auswählen</summary>${Object.entries(extras)
    .map(([k, v]) => check(k, v, !p.disabled.includes(k)))
    .join('')}</details>
  <details><summary>Media Player für Tanzen</summary>${p.available.map((id, i) => check('player' + i, esc(host.m.attr(id)?.friendly_name || id), !p.players || p.players.includes(id))).join('') || 'Keine Media Player gefunden'}</details>
  <details><summary>Wetter und Kaffee</summary>
  ${select('outdoor', 'Außentemperatur', /^sensor\./, 'Wetter-Entität')}
  <label>Kalt unter (°C)<input type="number" step="0.5" name="coldAt" value="${p.coldAt}"></label>
  ${select('solar', 'Licht oder PV', /^sensor\./, 'Wetter und Sonnenstand')}
  <label>Hell ab (Sensorwert)<input type="number" step="any" name="solarAt" value="${p.solarAt}"></label>
  ${select('rainSensor', 'Regensensor', /^binary_sensor\./, 'Nur Wetter')}
  ${select('machine', 'Kaffeemaschine', /^(switch|binary_sensor|input_boolean)\./, '6 bis 10 Uhr')}</details>
  ${group('people', 'Heimkommen', p.personIds)}
  ${check('showName', 'Vornamen zur Begrüßung anzeigen', p.showName)}
  <h3>Nachtruhe</h3>
  ${host.m.life?.plan ? `<small>Für alle Geräte · Zeiten in der Zeitzone von Home Assistant. Die Raumtemperatur beeinflusst das Wohlbefinden.</small>
  <label>Schlafbeginn<input type="time" name="lifeStart" value="${host.m.life.plan.start}"></label>
  <label>Aufwachen<input type="time" name="lifeEnd" value="${host.m.life.plan.end}"></label>
  ${select('temperature', 'Raumtemperatur (°C/°F)', /^sensor\./, 'Neutral')}` : ''}
  ${host.m.life && !host.m.S.demo ? '<small>Auf diesem Gerät · Die folgenden Uhrzeiten gelten bei deaktivierter oder nicht verfügbarer Simulation.</small>' : ''}
  <label>Von<input type="time" name="start" value="${p.start}"></label>
  <label>Bis<input type="time" name="end" value="${p.end}"></label>
  <label>Nachtmodus<select name="mode">${options([['', 'Nur Uhrzeit'], ...modes.map(([id, e]) => [id, e.attributes.friendly_name || id])], p.mode)}</select></label>
  <small>Gleiche Zeiten deaktivieren den Zeitplan. Eine Szene gilt bis zur nächsten Endzeit.</small>
  <h3>Alarm anzeigen bei</h3><small>Die Alarmanlage zählt immer. Diese Auswahl betrifft nur die Figur.</small>
  ${Object.entries(hazards)
    .map(([k, v]) => check(k, v, p.classes.includes(k)))
    .join('')}
  <button class="ar-menu" data-action="hutSave">Speichern</button></div></div>`
}

export async function saveHut(host) {
  const field = (key) => host.$('.hut-options [name="' + key + '"]')
  const p = host.m.hut
  const opts = {
    people: p.personIds.every((_, i) => field('people' + i).checked)
      ? null
      : p.personIds.filter((_, i) => field('people' + i).checked),
    showName: field('showName').checked,
    coldAt: field('coldAt').valueAsNumber,
    solarAt: field('solarAt').valueAsNumber,
    ...Object.fromEntries(
      ['outdoor', 'solar', 'rainSensor', 'machine'].map((k) => [k, field(k).value]),
    ),
    squish: field('squish').checked,
    vibration: field('vibration').checked,
    sound: field('sound').checked,
    strength: field('strength').value,
    random: field('random').checked,
    frequency: field('frequency').value,
    disabled: Object.keys(extras).filter((k) => !field(k).checked),
    players: host.m.hut.available.every((_, i) => field('player' + i).checked)
      ? null
      : host.m.hut.available.filter((_, i) => field('player' + i).checked),
    life: field('life').checked,
    enabled: field('enabled').checked,
    motion: field('motion').value,
    start: field('start').value,
    end: field('end').value,
    mode: field('mode').value,
    classes: Object.keys(hazards).filter((k) => field(k).checked),
  }
  if (!Number.isFinite(opts.coldAt) || !Number.isFinite(opts.solarAt))
    return host.toast('Bitte Grenzwerte angeben')
  if (!opts.start || !opts.end) return host.toast('Bitte beide Uhrzeiten angeben')
  if (field('temperature')) {
    const plan = { start: field('lifeStart').value, end: field('lifeEnd').value, temperature: field('temperature').value }
    if (!plan.start || !plan.end) return host.toast('Bitte beide Schlafzeiten angeben')
    if (!await syncLife(host, { plan })) return
  }
  try {
    localStorage.setItem(storageKey, JSON.stringify(opts))
  } catch {
    host.toast('Nur für diese Sitzung gespeichert')
  }
  initHut(host.m, host.m.S.demo ? host.m.S.entities : host.hass.states, opts)
  host.close()
  host.sync(true)
}

export function tapHut(host) {
  const core = host.$('.hut')
  if (!core) return
  const button = core.querySelector('button')
  if (!host.m.hut.squish) core.querySelector('haus-huettchen').jump()
  if (button.dataset.source) return host.action('info:' + button.dataset.source)
  if (core.dataset.mood === 'hinweis') {
    if (host.m.hutWindows?.length) return host.show('hutWindows')
    const first = host.$('.attention-list h3 + *')
    const action = first?.dataset.hutAction || first?.querySelector('[data-action]')?.dataset.action
    if (action === 'welcome') return host.action('info:' + host.m.C.hall)
    if (action && /^(security|luft|ventSheet|room|info|water|car|fc|detail|heat)(:|$)/.test(action))
      return host.action(action)
    if (first) {
      first.tabIndex = -1
      first.focus({ preventScroll: true })
      first.scrollIntoView({ block: 'center' })
      return
    }
  }
  const show = () => {
    if (core.isConnected && !host.detail && core.dataset.mood === initial) host.show('details')
  }
  const initial = core.dataset.mood
  if (core.querySelector('haus-huettchen').full) setTimeout(show, 240)
  else show()
}
