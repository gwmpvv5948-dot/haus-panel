import { cartoons } from './hut-cartoon.js'
import { listening } from './hut-media.js'
import { examples, exampleContext } from './hut-occasions.js'
import { roofWind } from './hut-wind.js'
import { bubble } from './hut-thoughts.js'
import { scenes, standard } from './hut-scenes.js'
import { additions } from './hut-context.js'

const labels = {
  ...cartoons,
  ...listening, ...examples, ...additions, huepfen: 'Hüpfen', pfeifen: 'Pfeifen', rauchringe: 'Rauchringe',
  kraftsport: 'Sport', tanzen: 'Tanzen', umschauen: 'Umschauen', zeigen: 'Zeigen',
  lupe: 'Lupe', angst: 'Erschrecken', sirene: 'Sirene', verstecken: 'Verstecken',
  schnarchen: 'Schnarchen', saegen: 'Laut schnarchen', traeumen: 'Träumen',
  wegnicken: 'Wegnicken', sabbern: 'Sabbern', ruhen: 'Ausruhen', kuscheln: 'Kuscheln',
}
const groups = { fein: 'Alltag', hinweis: 'Hinweis', alarm: 'Alarm', nacht: 'Nacht' }
const fields = { energy: 'Energie', comfort: 'Wohlbefinden', affection: 'Zuneigung', interest: 'Beschäftigung' }
const presets = {
  Entspannt: {}, Fröhlich: { energy: 95, affection: 90 },
  Glücklich: { pet: 90 }, Müde: { energy: 20 }, Unbehaglich: { comfort: 35 },
  Neugierig: { interest: 25 }, Verspielt: { play: 1200 }, Geborgen: { hour: 23 },
}

// Independent sandbox. Only copy displayed values, never the shared HA plan.
export function trial(life) {
  return { ...Object.fromEntries(Object.keys(fields).map(k => [k, life[k]])),
    wind:0, gust:0, bearing:270,
    hour: life.activity === 'traeumen' ? 23 : 12, scene: '', motionScore:null,
    pet: life.activity === 'kuscheln' ? 90 : 0, play: life.mood === 'Verspielt' ? 1200 : 0 }
}
const asleep = hour => hour >= 22.5 || hour < 6
function rounded(x) {
  return x % 1 === .5 ? 2 * Math.round(x / 2) : Math.round(x)
}
export function outcome(t) {
  const values = Object.keys(fields).map(k => rounded(t[k]))
  const joy = rounded(values.reduce((sum, n) => sum + n, 0) / values.length)
  const [mood, activity] = asleep(t.hour) ? ['Geborgen', 'traeumen']
    : t.pet ? ['Glücklich', 'kuscheln']
    : values[1] < 50 ? ['Unbehaglich', 'ruhen']
    : values[0] < 30 ? ['Müde', 'ruhen']
    : t.play ? ['Verspielt', 'tanzen']
    : values[3] < 35 ? ['Neugierig', 'pfeifen']
    : [joy >= 75 ? 'Fröhlich' : 'Entspannt', ['pfeifen', 'kraftsport', 'ruhen', 'tanzen'][Math.floor(t.hour * 2) % 4]]
  return { mood, activity, joy }
}

export function changeTrial(t, key, value) {
  if (['wind','gust','bearing'].includes(key)) return void (t[key]=Number(value))
  if (key === 'motionScore') return void (t.motionScore = Number(value))
  if (key === 'scene') return void (t.scene = value)
  t.motionScore = null
  t.scene = ''
  if (key === 'preset' && Object.hasOwn(presets, value)) {
    t.presetMood=value
    t.index=-1
    Object.assign(t, trial({ energy: 70, comfort: 80, affection: 60, interest: 65 }), presets[value])
  } else if (Object.hasOwn(fields, key)) {
    t[key] = Number(value)
    t.pet = t.play = 0
  } else if (key === 'pet') {
    t.pet = 90
    t.affection = Math.min(100, t.affection + 4)
    t.interest = Math.min(100, t.interest + 8)
  } else if (key === 'skip') {
    for (let i = 0; i < Number(value) * 12; i++) {
      const night = asleep(t.hour)
      t.hour = (Math.round(t.hour * 12) + 1) % 288 / 12
      t.pet = Math.max(0, t.pet - 300)
      t.play = Math.max(0, t.play - 300)
      t.energy = Math.min(100, Math.max(10, t.energy + (night ? 12 : -5) / 12))
      t.affection = Math.max(50, t.affection - 1 / 48)
      t.comfort += (80 - t.comfort) * (1 - 0.25 ** (1 / 12))
      t.interest = Math.min(100, Math.max(15, t.interest + (night ? 10 : -6) / 12))
      if (!night && t.interest <= 20) {
        t.interest += 35
        t.play = 1200
      }
    }
  }
}

export function testSheet(t) {
  const { mood, activity, joy } = outcome(t)
  const score = t.motionScore ?? Math.max(1,Math.round(joy/10))
  const wind=roofWind('cloudy',{wind_speed_unit:'km/h',wind_speed:t.wind,wind_gust_speed:t.gust,wind_bearing:t.bearing})
  const direction=['N ↓','NO ↙','O ←','SO ↖','S ↑','SW ↗','W →','NW ↘'][t.bearing/45]
  const expression = score<=2?'Verärgert':score<=4?'Mürrisch':score<=6?'Gelassen':score<=8?'Fröhlich':'Glücklich'
  const scene = t.scene || activity
  const demo = exampleContext(scene)
  const group = Object.keys(groups).find(k => scenes[k].includes(scene) || standard[k] === scene) || 'fein'
  const time = ({silvester:'23:59',neujahr:'00:00'})[scene] || new Date(t.hour * 3600000).toISOString().slice(11, 16)
  const option = key => `<option value="${key}" ${key === t.scene ? 'selected' : ''}>${labels[key]}</option>`
  return `<div class="ar" data-key="hut-test"><header><h2 id="heading">Testmodus</h2>
    <button class="ar-close" data-action="close" aria-label="Schließen">×</button></header>
    <div class="ar-body hut-life hut-test">
    <section data-life="${scene}" data-key="${scene}">
      <haus-huettchen preview mood="${demo.notice ? 'hinweis' : group}" scene="${demo.notice ? 'fenster' : scene}"  motion="full" idle="off"
        ${wind ? 'bad-hair' : ''} context='${JSON.stringify({...demo,wind,hairDay:!!wind,motionScore:score,rain:scene==='regen'})}' label="${labels[scene]}"></haus-huettchen>
      <div aria-live="polite"><small>${time} Uhr · Zufriedenheit ${joy} %</small>
      <h3>${t.motionScore && group==='fein' ? expression : mood}</h3>${t.scene ? 'Vorschau · ' : ''}${demo.greeting || labels[scene]}</div>${bubble(t.thought)}</section>
    <small>Nur auf diesem Gerät · Änderungen werden verworfen.</small>
    <button class="ar-menu" data-action="thought:test">Gedanken auslösen</button>
    <button class="ar-menu" data-action="studio">Animationsstudio</button>
    <div class="trial-row"><select aria-label="Stimmung ausprobieren" data-trial="preset">
      <option value="">Stimmung …</option>${Object.keys(presets).map(k => `<option>${k}</option>`).join('')}</select>
    <select aria-label="Animation ausprobieren" data-trial="scene"><option value="">Automatisch</option>
      <optgroup label="Zuhören und Tanzen">${['tanzen',...Object.keys(listening)].map(option).join('')}</optgroup>
      <optgroup label="Cartoon-Gesten">${Object.keys(cartoons).map(option).join('')}</optgroup>
      <optgroup label="Anlässe">${Object.keys(examples).map(option).join('')}</optgroup>
      ${Object.entries(groups).map(([k, title]) => `<optgroup label="${title}">${[standard[k], ...scenes[k], ...(k === 'fein' ? ['ruhen','kuscheln'] : [])].filter(s=>s!=='tanzen' && !Object.hasOwn(listening,s)).map(option).join('')}</optgroup>`).join('')}</select></div>
    <label>Laune<input type="range" min="1" max="10" data-trial="motionScore" value="${score}"><span>${score}/10</span></label>
    <small>${wind?'Bad Hair Day · Wind aus '+direction:'Locken wehen ab 40 km/h Wind oder 60 km/h in Böen.'}</small>
    <label>Wind (km/h)<input type="range" min="0" max="120" data-trial="wind" value="${t.wind}"><span>${t.wind}</span></label>
    <label>Böen (km/h)<input type="range" min="0" max="150" data-trial="gust" value="${t.gust}"><span>${t.gust}</span></label>
    <label>Wind aus<input type="range" min="0" max="315" step="45" data-trial="bearing" value="${t.bearing}"><span>${direction}</span></label>
    ${Object.entries(fields).map(([k, name]) => `<label>${name}<input type="range" min="0" max="100" data-trial="${k}" value="${rounded(t[k])}"><span>${rounded(t[k])} %</span></label>`).join('')}
    <div class="trial-row"><button data-action="trial:pet">♥ Streicheln</button>
    ${[1, 6, 12].map(h => `<button data-action="trial:${h}">+${h} h</button>`).join('')}</div>
    <small>Testnacht 22:30 – 06:00 · Neutrales Raumklima</small>
    <div class="trial-row"><button data-action="trial:reset">Zurücksetzen</button>
    <button data-action="detail:hutLife">Test beenden</button></div></div></div>`
}

export function updateTrial(host, key, value) {
  if (host.detail?.[0] !== 'hutTest') return
  const t = host.detail[1]
  if (key === 'scene' && value === 'silvester') {
    // Accelerated New Year's Eve in the sandbox only.
    setTimeout(() => {
      if (host.detail?.[1] === t && t.scene === 'silvester') updateTrial(host,'scene','neujahr')
    }, 5000)
  }
  t.thought?.clear?.()
  t.thought=null
  if (key === 'reset') Object.assign(t, trial(host.m.life), {presetMood:null,index:-1})
  else changeTrial(t, key, value)
  host.show('hutTest', t)
  // Reconciliation preserves dirty form values after manual slider changes.
  for (const el of host.$('dialog').querySelectorAll('[data-trial]')) {
    const field = el.dataset.trial
    el.value = field === 'preset' ? '' : field === 'scene' ? t.scene : field === 'motionScore' && !t.motionScore ? Math.max(1,Math.round(outcome(t).joy/10)) : rounded(t[field])
  }
}
