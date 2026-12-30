import { cartoons } from './hut-cartoon.js'
import {completionSensors} from './hut-finished.js'
import { applianceDefaults, choreScene, chores } from './hut-appliances.js'
import { nightContext, dreamSignal } from './hut-night.js'
import { houseSleep } from './hut-sleep.js'
import { partyActive } from './home-status.js'
import { playback, listening } from './hut-media.js'
import { occasion, occasions, birthdayHelper, birthdayValue } from './hut-occasions.js'
import { festiveCircles } from './hut-festive.js'
import { roofWind } from './hut-wind.js'
import { bubble } from './hut-thoughts.js'
import { temper } from './hut-temper.js'
import { syncLife } from './hut-life.js'
import { redOpsAlarm } from './alarms.js'
import { catalogHTML, totalPreviews } from './hut-catalog.js'
import { additions, conditions, contextScenes } from './hut-context.js'
// Same bolt contacts as the HA night rules. 'on' means unlocked.
const sleepLocks = [
  ['binary_sensor.haustuer_riegelkontakt', 'Haustür'],
  ['binary_sensor.esphome_web_f15708_garagen_tuerschloss', 'Garagentür'],
]
const hazards = {
  smoke: 'Rauch',
  gas: 'Gas',
  moisture: 'Wasser',
  carbon_monoxide: 'Kohlenmonoxid',
  safety: 'Sicherheit',
}
const storageKey = 'haus:huettchen'
const extras = {
  ...cartoons,
  ...additions,
  ...occasions, ...listening,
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
  meltScore:2, cartoonStrength:"normal",
  sleepBase:'seite',sleepMin:10,sleepMax:20,moon:'',deliverySignal:'',guestSignal:'',dayDream:true,
  choreMinutes:2,dishesAtNight:false,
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
  const prefs = (m.hut = { ...defaults, ...applianceDefaults(states), ...saved, ...options })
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
  if (!prefs.partyEntity && states['input_boolean.huttchen_party']) prefs.partyEntity = 'input_boolean.huttchen_party'
  if (!Array.isArray(prefs.people)) prefs.people = prefs.personIds
  for (const key of ['coldAt', 'solarAt', 'meltScore'])
    if (!Number.isFinite(prefs[key])) prefs[key] = defaults[key]
  for (const id of [
    ...sleepLocks.map(([id]) => id),
    ...prefs.sensors,
    ...prefs.available,
    ...completionSensors(prefs), prefs.spuelen?.id, prefs.waschen?.id,
    prefs.moon || 'sensor.moon_phase', prefs.deliverySignal, prefs.guestSignal, prefs.mode, prefs.eventWeather, prefs.calendar, prefs.partyEntity, prefs.holidayEntity,
    'zone.home', m.C.homeStatus, ...prefs.personIds, ...prefs.personIds.map(birthdayHelper),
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
  const alarm = !partyActive(m.C, m.S) && sensors.find(
    (id) => m.state(id) === (id.startsWith('alarm_control_panel.') ? 'triggered' : 'on'),
  )
  if (alarm) {
    const name =
      m.attr(alarm).friendly_name || m.C.names?.[alarm] || alarm.split('.')[1].replaceAll('_', ' ')
    return { mood: 'alarm', text: 'Alarm · ' + name, alarm }
  }
  const opsAlarm = redOpsAlarm(m)
  if (opsAlarm) return { mood: 'alarm', text: 'Alarm · HAUS-OPS', alarm: opsAlarm }
  if (m.C.homeStatus && m.state(m.C.homeStatus) === 'Schlafen') {
    const unlocked = sleepLocks.filter(([id]) => m.state(id) === 'on')
    if (unlocked.length) {
      const doors = unlocked.map(([, name]) => name).join(' und ')
      return { mood: 'alarm', text: 'Alarm · ' + doors + ' nicht abgeschlossen', alarm: unlocked[0][0] }
    }
  }
  const sleep = houseSleep(m, now)
  if (sleep && !count && !m.ambience?.critical)
    return { mood: 'nacht', text: 'Gute Nacht', sleepingHome: true }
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
  return (sleep ?? asleep) || active
    ? { mood: 'nacht', text: 'Gute Nacht' }
    : { mood: 'fein', text: 'Alles fein' }
}

export function hutTrigger(m, mood, now) {
  const p = m.hut
  if (
    mood === 'alarm' &&
    (redOpsAlarm(m) ||
      p.sensors.some((id) => id.startsWith('alarm_control_panel.') && m.state(id) === 'triggered'))
  )
    return 'sirene'
  if (mood === 'fein' && !m.ambience?.critical) {
    const media=playback(m)
    if (media==='tanzen' || Object.hasOwn(listening,media)) return media
  }
  return ''
}

export function hutCore(m, count, fallback, now = new Date()) {
  if (!m.hut?.enabled || (!m.S.online && !Object.keys(m.S.entities).length)) return fallback
  let { mood, text, alarm, sleepingHome } = hutState(m, count, now)
  if(count && mood==='hinweis')sleepingHome=houseSleep(m,now)
  const quiet = mood==='nacht' || (mood==='hinweis' && hutState(m,0,now).mood==='nacht')
  const event = sleepingHome && count ? {} : occasion(m, mood, now)
  if (event.special && mood === 'nacht') { mood = 'fein'; text = 'Alles fein' }
  const chore=choreScene(m,mood,event,now)
  if(chore && mood==='nacht'){mood='fein';text='Alles fein'}
  const figureMood = mood === 'hinweis' ? 'fein' : mood
  const weatherNow=conditions(m,now)
  const context = contextScenes(
    m.hut,
    weatherNow,
    figureMood,
    hutTrigger(m, mood, now),
    [],
    now,
  )
  if(mood==='nacht')Object.assign(context,nightContext(m,now,weatherNow,sleepingHome))
  else dreamSignal(m,now)
  Object.assign(context,event)
  if(chore){context.chore=chore;context.trigger=chore}
  if (event.snow && !event.special) context.weather = 'schnee'
  context.notice = mood === 'hinweis' && event.special!=='party'
  context.quiet = quiet
  context.soft = m.hut.cartoonStrength==='soft'
  context.green = !!m.ambience?.yellowAir && !quiet && figureMood==='fein' && !m.ambience?.critical && !m.hut.disabled.includes('gruen')
  if (!chore && figureMood==='fein' && !m.ambience?.critical) {
    context.media=playback(m)
    context.music=context.media==='tanzen'
  }
  context.arrival = mood === 'hinweis' && count === 1 && m.S.arrival === 'welcome' && !!m.C.hall
  const feeling = m.hut.life && m.life && temper(m)
  if (feeling && ['fein','hinweis'].includes(mood)) {
    context.wind = m.C.weather ? roofWind(m.state(m.C.weather),m.attr(m.C.weather) || {}) : null
    context.hairDay = !!context.wind
    context.melt = feeling.score<=m.hut.meltScore
    context.motionScore = feeling.mood === 'Verärgert' ? Math.min(2, feeling.score) : feeling.score
    context.joyful = feeling.score >= 9 && feeling.mood !== 'Verärgert'
    if (m.missedAt && Date.now() - m.missedAt < 15000) context.missedAt = m.missedAt
  }
  if (m.ambience) Object.assign(m.ambience,{mood:feeling?.mood,hairDay:context.hairDay})
  const activity = m.hut.life && figureMood === 'fein' && !context.trigger && !context.media && m.life?.activity
  if (activity && feeling.score > 4 && m.hut.random && !context.weather && !context.coffee &&
      ['pfeifen', 'kraftsport', 'tanzen'].includes(activity)) context.activity = activity
  if (activity) context.life = {energy: m.life.energy, interest: m.life.interest, mood: feeling.mood, score: feeling.score, traits: m.life.traits}
  const { trigger } = context
  const hearing = !context.green && mood === 'fein' && Object.hasOwn(listening, context.media) &&
    !event.special && !m.hut.disabled.includes(context.media) && m.hut.motion === 'full'
  const prefs = m.hut
  const label = m.esc(event.greeting || text.replace('Alarm · ', 'Alarm: '))
  return `<div class="glass core hut" ${sleepingHome && count ? 'data-night-notice' : ''} ${activity ? 'data-life="' + m.esc(activity) + '"' : ''} data-mood="${mood}" aria-live="polite">
    <button data-action="hut" ${feeling && ['fein','hinweis'].includes(mood) ? 'data-touch' : ''} data-source="${alarm || ''}" aria-label="${label}">
    <haus-huettchen ${context.hairDay ? 'bad-hair' : ''} ${prefs.squish ? 'squish' : ''} ${prefs.vibration ? 'vibration' : ''} ${prefs.sound ? 'sound' : ''} strength="${prefs.strength}" context="${m.esc(JSON.stringify(context))}" mood="${figureMood}" scene="${trigger}" idle="${prefs.random ? m.esc(prefs.frequency) : 'off'}" disabled-scenes="${m.esc(prefs.disabled.join(' '))}" motion="${m.hut.motion}" label="${label}"></haus-huettchen>
    <strong>${alarm ? 'Alarm ·<small>' + m.esc(text.slice(8)) + '</small>' : event.greeting ? label : hearing ? 'Hört zu' : mood === 'fein' && feeling ? feeling.mood : text}</strong>${feeling && ['fein','hinweis'].includes(mood) ? `<span class="hut-score">Laune ${feeling.score}/10</span>` : ''}</button>
    ${prefs.life && m.life?.traits ? `<button class="hut-diary" data-action="book:days" aria-label="Tagebuch öffnen">
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true">
        <path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>
        <path d="M16 4v7l1.5-1.4L19 11V4" fill="#ffb29c" stroke="none"/>
      </svg></button>` : ''}${feeling && mood !== 'alarm' && !m.ambience?.critical ? bubble(m.thought) : ''}</div>`
}

export const hutStyle = festiveCircles + `
.orbit .hut{border:2px solid #fff3;container-type:inline-size}
.orbit .hut:before{animation:none;opacity:.3}
.hut[data-mood=hinweis]{border-color:#f0b450;--c:#f0b45088}
.hut[data-mood=alarm]{border-color:#f0645a;background:radial-gradient(#ff716333,#90292e88);--c:#f0645a}
.hut[data-mood=nacht]{border-color:#8c96f0;background:radial-gradient(#344481aa,#111735cc);--c:#8c96f088}
.hut[data-night-notice]{border-color:#f0b450}
.hut>button{position:absolute;inset:0;border-radius:50%;display:flex;flex-direction:column;gap:0}
.hut>button.hut-diary{inset:calc(100% + 1px) auto auto 50%;translate:-50% -50%;width:44px;height:44px;align-items:center;justify-content:center;z-index:2;color:#fff4db}
.hut-diary:before{content:'';position:absolute;inset:5px;border:1px solid #ffe6bc85;background:linear-gradient(145deg,#62483e,#30273d);border-radius:50%;box-shadow:0 3px 9px #19112050;z-index:-1}
.hut>button:is([data-touch],:has(haus-huettchen[squish])){touch-action:none;-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none;user-select:none}
.hut haus-huettchen{display:block;width:62%;aspect-ratio:1;margin-top:-6%}
.hut-score{font-size:min(12px,6.1cqw);font-weight:600;line-height:1.2}
.hut button:has(.hut-score) haus-huettchen{width:66%;margin-top:-6%}
.hut strong{font-size:min(19px,11.7cqw);font-weight:700;line-height:1.08;max-width:83%;margin-top:-3%}
.hut[data-mood=alarm] strong{width:78%;margin-top:-6%;font-size:min(17px,10cqw)}
.hut strong small{display:block;margin:auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:min(14px,8cqw);letter-spacing:0}
.hut-options label{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:44px}
.hut-options input,.hut-options select{color:white;color-scheme:dark;max-width:60%;padding:7px;border-radius:10px;border:1px solid #fff4;background:#201e35}
.hut-options input[type=checkbox]{width:21px;height:21px}
.hut-catalog p{font-size:13px;line-height:1.45}
.hut-demo{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.hut-demo article{min-width:0;align-content:start;overflow-wrap:anywhere}
.hut-demo span{overflow:hidden}
.hut-demo article{display:grid;text-align:center;justify-items:center;font-size:13px}
.hut-demo span{width:88%;max-width:140px;border:2px solid #65dfbf;border-radius:50%;aspect-ratio:1;display:grid;place-items:center;margin-bottom:6px}
.hut-demo [data-mood=hinweis] span{border-color:#ffbd52}
.hut-demo [data-mood=alarm] span{border-color:#ff7066}
.hut-demo [data-mood=nacht] span{border-color:#979fff}
.hut-demo haus-huettchen{display:block;width:88%;aspect-ratio:1}
@media (max-width: 440px) {
  .pulse .orbit:has(>.hut){display:block;flex:none;margin-inline:-7px;padding:0;aspect-ratio:1/.72;container-type:inline-size}
  .pulse .orbit>.core.hut{width:59%;top:50%}
  .pulse .hut haus-huettchen{width:72%;margin-top:-4%}
  .pulse .hut strong{margin-top:-5%}
  .pulse .orbit:has(>.hut)>.orb{position:absolute;translate:-50% -50%;width:17.5%;margin:0;padding:0;gap:2px;line-height:1.1;font-size:clamp(11px,3.35cqw,13px);left:16%;top:18%}
  .pulse .orbit:has(>.hut)>.orb svg{width:min(5.5cqw,21px);height:min(5.5cqw,21px)}
  .pulse .orbit:has(>.hut)>.orb :is(small,.aq-badge){font-size:min(3cqw,10px);padding:0 2px}
  .pulse .orbit:has(>.hut)>.orb:nth-of-type(even){left:84%}
  .pulse .orbit:has(>.hut)>.orb:nth-of-type(n+3){top:82%}
  .pulse .orbit:has(>.hut)>.orb.aq-orb{left:19%;top:13%}
  .pulse .orbit:has(>.hut)>.aq-orb+.orb:nth-of-type(2){left:9%;top:50%}
  .pulse .orbit:has(>.hut)>.aq-orb~.orb:nth-of-type(4){left:19%;top:87%}
  .pulse .orbit:has(>.hut)>.aq-orb~.orb:nth-of-type(3){left:84%;top:18%}
  .pulse .orbit:has(>.hut)>.aq-orb~.orb:nth-of-type(5){left:84%;top:82%}
  .pulse .child-orbit:has(>.hut)>.aq-orb+.orb:nth-of-type(2){left:19%;top:87%}
  .pulse .child-orbit:has(>.hut)>.aq-orb~.orb:nth-of-type(3){left:81%;top:13%}
  .pulse .child-orbit:has(>.hut)>.aq-orb~.orb:nth-of-type(4){left:81%;top:87%}
  .pulse .child-orbit:has(>.hut)>.orb.temp:nth-last-of-type(2){left:9%;top:50%}
  .pulse .child-orbit>.orb.temp svg{color:#ffb477}
  .pulse .child-orbit:has(>.hut)>.orb.drop:last-child{left:91%;top:50%}
  .pulse .child-orbit>.orb.drop svg{color:#8edfff}
  .pulse .orbit:has(>.hut):has(.car-orb)>.orb:nth-last-of-type(4){left:81%;top:13%}
  .pulse .orbit:has(>.hut):has(.car-orb)>.orb:nth-last-of-type(2){left:81%;top:87%}
  .pulse .orbit:has(>.hut)>.orb.car-orb:last-child{left:91%;top:50%}
}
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
  const source = (key,label,domain) => {
    const current = host.m.life.sources[key] || ''
    const choices = Object.entries(host.hass.states).filter(([id,e]) =>
      id.startsWith(domain+'.') && (key!=='solar' || ['kWh','Wh'].includes(e.attributes?.unit_of_measurement)))
      .map(([id,e])=>[id,e.attributes?.friendly_name || id])
    if (current && !choices.some(([id])=>id===current)) choices.push([current,current])
    return `<label>${label}<select name="book-${key}">${options([['','Aus'],...choices],current)}</select></label>`
  }
  const group = (key, label, ids) =>
    `<details><summary>${label}</summary>${ids.map((id, i) => check(key + i, esc(host.hass.states[id]?.attributes?.friendly_name || host.m.attr(id)?.friendly_name || id), p[key].includes(id))).join('') || 'Keine passenden Entitäten'}</details>`
  return `<div class="ar"><header><h2 id="heading">Hüttchen</h2><button class="ar-close" data-action="close" aria-label="Schließen">×</button></header>
  <div class="ar-body hut-options"><small>Auf diesem Gerät</small>
  <details class="hut-catalog"><summary>Alle Animationen · ${totalPreviews} Vorschauen</summary>${catalogHTML()}</details>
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
  <details><summary>Anlässe</summary>
  ${Object.entries(occasions).map(([k,v])=>check(k,v,!p.disabled.includes(k))).join('')}
  <small>Weihnachten vom 24. bis 26.12. · Silvester vom 31.12. um 15 Uhr bis 1.1. um 5 Uhr.</small>
  ${select('eventWeather','Schnee',/^weather\./,'Hauswetter')}
  ${select('partyEntity','Zusätzlicher Party-Auslöser',/^(scene|switch|input_boolean|binary_sensor)\./,'Hüttchen Party (Standard)')}
  <small>Der Home-Status „Party“ und der separate Schalter wirken unabhängig, auch nachts. Eine ausgewählte HA-Szene gilt vier Stunden.</small>
  ${select('holidayEntity','Zusätzlicher Urlaubsschalter',/^(input_boolean|switch|binary_sensor)\./,'Nur Hausstatus „Urlaub“')}
  ${check('autoHoliday','Nach 24 Stunden ohne Bewohner',p.autoHoliday)}
  ${check('advent','Lichterkette im Advent',p.advent!==false)}
  ${select('calendar','Geburtstagskalender',/^calendar\./,'Keiner')}
  ${check('birthdayNames','Geburtstagsnamen anzeigen',p.birthdayNames!==false)}
  <small>Geburtstage in Home Assistant · für alle Bewohner · TT.MM.</small>
  ${p.personIds.map((id,i)=>{
    const state = host.hass.states[birthdayHelper(id)]?.state
    const saved = birthdayValue(state)
    const legacy = p.birthdays?.[id]?.split('-').reverse().join('.')
    const hint = saved === '' && legacy ? 'Bisher lokal '+esc(legacy)+' · zum Übernehmen eintragen' : ''
    return `<label>${esc(host.hass.states[id]?.attributes?.friendly_name || id)}<input name="birthday${i}" type="text" style="width:7em;max-width:45%;font-size:16px" placeholder="TT.MM." maxlength="6" value="${saved || ''}" ${state==null || state==='unavailable'?'disabled':''}></label>
    <small>${state==null || state==='unavailable'?'HA-Helfer nicht verfügbar':hint}</small>`
  }).join('')}
  </details>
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
  <details><summary>Cartoon-Gesten</summary>
  <label>Cartoon-Stärke<select name="cartoonStrength">${options([['normal','Normal'],['soft','Dezent']],p.cartoonStrength)}</select></label>
  ${Object.entries(cartoons).map(([k,v])=>check(k,v,!p.disabled.includes(k))).join('')}
  <label>Zerfließen bis Laune<input name="meltScore" type="number" min="1" max="10" value="${Number(p.meltScore)}"></label>
  <small>„Grün im Gesicht“ erscheint nur bei einer gelben Luftwarnung. Ein Lüftungstipp allein löst die Animation nicht aus.</small>
  </details>
  <details><summary>Szenen auswählen</summary>${Object.entries(extras).filter(([k])=>!Object.hasOwn(occasions,k) && !Object.hasOwn(cartoons,k))
    .map(([k, v]) => check(k, v, !p.disabled.includes(k)))
    .join('')}</details>
  <details><summary>Media Player für Tanzen und Zuhören</summary>${p.available.map((id, i) => check('player' + i, esc(host.m.attr(id)?.friendly_name || id), !p.players || p.players.includes(id))).join('') || 'Keine Media Player gefunden'}</details>
  <details><summary>Wetter und Kaffee</summary>
  ${select('outdoor', 'Außentemperatur', /^sensor\./, 'Wetter-Entität')}
  <label>Kalt unter (°C)<input type="number" step="0.5" name="coldAt" value="${p.coldAt}"></label>
  ${select('solar', 'Licht oder PV', /^sensor\./, 'Wetter und Sonnenstand')}
  <label>Hell ab (Sensorwert)<input type="number" step="any" name="solarAt" value="${p.solarAt}"></label>
  ${select('rainSensor', 'Regensensor', /^binary_sensor\./, 'Nur Wetter')}
  ${select('machine', 'Kaffeemaschine', /^(switch|binary_sensor|input_boolean)\./, '6 bis 10 Uhr')}</details>
  ${group('people', 'Heimkommen', p.personIds)}
  ${check('showName', 'Vornamen zur Begrüßung anzeigen', p.showName)}
  ${host.m.life?.sources ? `<h3>Tagebuch · für alle Geräte</h3>
  <small>Alle fünf Minuten. Gespeichert werden Tageswerte ohne Liedtitel oder Namen.</small>
  ${source('weather','Wetter','weather')}
  ${source('solar','PV-Tagesertrag','sensor')}
  ${source('music','Musik','media_player')}` : ''}
  <details><summary>Haushalt · Spülen und Waschen</summary>
  <small>Kurze Auftritte während des Programms. Bei zwei aktiven Geräten wechseln sie sich ab. Szenen einzeln unter „Szenen auswählen“ aktivieren.</small>
  ${Object.entries(chores).map(([k,label])=>{
    const a=p[k]
    const ids=Object.entries(host.hass.states).filter(([id])=>/^(sensor|binary_sensor|input_boolean)\./.test(id))
      .map(([id,e])=>[id,e.attributes?.friendly_name||id])
    if(a.id&&!ids.some(([id])=>id===a.id))ids.push([a.id,a.id])
    return `<h3>${label}</h3>
    <label>Entität<select name="${k}Id">${options([['','Aus'],...ids],a.id)}</select></label>
    <label>Signal<select name="${k}Type">${options([['status','Status'],['power','Leistung']],a.power?'power':'status')}</select></label>
    <small>Nur für Leistungssensoren</small>
    ${Object.entries({start:'Start über (W)',delay:'Start nach (Sek.)',end:'Ende unter (W)',stop:'Ende nach (Sek.)'}).map(([key,title])=>
      `<label>${title}<input type="number" min="0" name="${k}-${key}" value="${a[key]}"></label>`).join('')}`
  }).join('')}
  <label>Abstand (Min.)<input type="number" min="1" max="120" name="choreMinutes" value="${p.choreMinutes}"></label>
  ${check('dishesAtNight','Spülen auch nachts',p.dishesAtNight)}</details>
  <h3>Nachtruhe</h3>
  <label>Schlafposition<select name="sleepBase">${options([['seite','Seitenlage'],['muetze','Schlafmütze']],p.sleepBase)}</select></label>
  <label>Wechsel frühestens (Min.)<input type="number" min="1" max="720" name="sleepMin" value="${p.sleepMin}"></label>
  <label>Wechsel spätestens (Min.)<input type="number" min="1" max="720" name="sleepMax" value="${p.sleepMax}"></label>
  ${select('moon','Mondphase',/^sensor\./,'Automatisch')}
  ${check('dayDream','Tagesereignisse im Traum',p.dayDream)}
  ${select('deliverySignal','Paket erhalten',/^(binary_sensor|input_boolean|input_button)\./,'Kein Signal')}
  ${select('guestSignal','Besuch',/^(binary_sensor|input_boolean|input_button)\./,'Kein Signal')}
  <small>Schlafszenen einzeln unter „Szenen auswählen“ aktivieren. Bei weniger als 5 °C ersetzt die Kuscheldecke die Schlafmütze.</small>
  ${host.m.C.homeStatus ? '<small>Bei „Schlafen“ bleibt Hüttchen bis zum Wechsel des Home-Status im Nachtmodus. „Guten Morgen“ setzt ihn auf „Zuhause“.</small>' : ''}
  ${host.m.life?.plan ? `<small>Für alle Geräte · Zeiten in der Zeitzone von Home Assistant. Die Raumtemperatur beeinflusst das Wohlbefinden.</small>
  <label>Schlafbeginn<input type="time" name="lifeStart" value="${host.m.life.plan.start}"></label>
  <label>Aufwachen<input type="time" name="lifeEnd" value="${host.m.life.plan.end}"></label>
  ${select('temperature', 'Raumtemperatur (°C/°F)', /^sensor\./, 'Neutral')}` : ''}
  ${host.m.life && !host.m.S.demo ? '<small>Auf diesem Gerät · Die folgenden Uhrzeiten gelten bei deaktivierter oder nicht verfügbarer Simulation.</small>' : ''}
  <label>Von<input type="time" name="start" value="${p.start}"></label>
  <label>Bis<input type="time" name="end" value="${p.end}"></label>
  <label>Nachtmodus<select name="mode">${options([['', host.m.C.homeStatus ? 'Uhrzeit und Home-Status' : 'Nur Uhrzeit'], ...modes.map(([id, e]) => [id, e.attributes.friendly_name || id])], p.mode)}</select></label>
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
  const updates = []
  if(!field('meltScore').checkValidity() || !Number.isFinite(field('meltScore').valueAsNumber))
    return host.toast('Bitte die Laune-Schwelle prüfen')
  const legacy = {...p.birthdays}
  for (const [i,id] of p.personIds.entries()) {
    const input = field('birthday'+i)
    if (input.disabled) continue
    const value = birthdayValue(input.value.trim())
    if (value === null) return host.toast('Geburtstag bitte als TT.MM. eingeben')
    if (value || input.defaultValue) delete legacy[id]
    if (value === input.defaultValue) continue
    const entity_id = birthdayHelper(id)
    const current = birthdayValue(host.hass.states[entity_id]?.state)
    if (current === value) continue
    if (current !== input.defaultValue)
      return host.toast('Geburtstag wurde geändert. Bitte Einstellungen neu öffnen.')
    updates.push({entity_id,value})
  }
  const machines={}
  for(const k of Object.keys(chores)){
    const a=machines[k]={id:field(k+'Id').value,power:field(k+'Type').value==='power'}
    for(const key of ['start','delay','end','stop']){
      const v=a[key]=field(k+'-'+key).valueAsNumber
      if(!Number.isFinite(v)||v<0||v>86400)return host.toast('Bitte die Haushaltswerte prüfen')
    }
    if(a.power && a.end>=a.start)return host.toast('Endleistung muss unter der Startleistung liegen')
  }
  const choreMinutes=field('choreMinutes').valueAsNumber
  if(!(choreMinutes>=1&&choreMinutes<=120))return host.toast('Abstand von 1 bis 120 Minuten wählen')
  const opts = {
    ...machines,choreMinutes,dishesAtNight:field('dishesAtNight').checked,
    ...(Object.keys(legacy).length ? {birthdays:legacy} : {}),
    advent:field('advent').checked, birthdayNames:field('birthdayNames').checked,
    autoHoliday:field('autoHoliday').checked,
    people: p.personIds.every((_, i) => field('people' + i).checked)
      ? null
      : p.personIds.filter((_, i) => field('people' + i).checked),
    showName: field('showName').checked,
    coldAt: field('coldAt').valueAsNumber,
    solarAt: field('solarAt').valueAsNumber,
    ...Object.fromEntries(
      ['outdoor', 'solar', 'rainSensor', 'machine','eventWeather','calendar','partyEntity','holidayEntity'].map((k) => [k, field(k).value]),
    ),
    sleepBase:field('sleepBase').value,sleepMin:field('sleepMin').valueAsNumber,sleepMax:field('sleepMax').valueAsNumber,
    deliverySignal:field('deliverySignal').value,guestSignal:field('guestSignal').value,
    moon:field('moon').value,dayDream:field('dayDream').checked,
    squish: field('squish').checked,
    vibration: field('vibration').checked,
    sound: field('sound').checked,
    strength: field('strength').value,
    random: field('random').checked,
    frequency: field('frequency').value,
    meltScore:field('meltScore').valueAsNumber,
    cartoonStrength:field('cartoonStrength').value,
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
  if(![opts.sleepMin,opts.sleepMax].every(v=>Number.isInteger(v)&&v>=1&&v<=720)||opts.sleepMax<opts.sleepMin)
    return host.toast('Bitte ein aufsteigendes Intervall von 1 bis 720 Minuten angeben')
  if (!Number.isFinite(opts.coldAt) || !Number.isFinite(opts.solarAt))
    return host.toast('Bitte Grenzwerte angeben')
  if (!opts.start || !opts.end) return host.toast('Bitte beide Uhrzeiten angeben')
  if (field('temperature')) {
    const plan = { start: field('lifeStart').value, end: field('lifeEnd').value, temperature: field('temperature').value }
    if (!plan.start || !plan.end) return host.toast('Bitte beide Schlafzeiten angeben')
    const sources = field('book-weather') ? Object.fromEntries(['weather','solar','music'].map(k=>[k,field('book-'+k).value])) : null
    if (!await syncLife(host, { plan, ...(sources ? {sources} : {}) })) return
  }
  try {
    for (const data of updates) await host.hass.callService('input_text','set_value',data)
  } catch {
    return host.toast('Geburtstage konnten nicht vollständig in HA gespeichert werden.')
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
  if (core.dataset.mood === 'hinweis' || core.hasAttribute('data-night-notice')) {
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
