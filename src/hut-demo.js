import { additions, conditions, contextScenes, eventScene } from './hut-context.js'

// Isolated fixtures use the same condition and priority rules as the live orb.
export const demos = [
  ['Sonne · 24 °C', 'fein', { weather: 'sunny', temp: 24 }],
  ['Kälte · 3 °C', 'fein', { temp: 3 }],
  ['Regen · 3 °C', 'fein', { weather: 'rainy', temp: 3 }],
  ['Paket geliefert', 'fein', { event: 'binary_sensor.box' }],
  ['Morgens · 7:15 Uhr', 'fein', { hour: 7 }],
  ['Alex kommt heim', 'fein', { event: 'person.alex' }],
  ['Fenster Bad · 2 min offen', 'hinweis', { minutes: 2, weather: 'rainy' }],
  ['Fenster Bad · 12 min offen', 'hinweis', { minutes: 12 }],
  ['Wassermelder · abends', 'alarm', { hour: 20 }],
  ['Alarm · −2 °C', 'alarm', { temp: -2, hour: 20 }],
  ['Nacht · 1 °C', 'nacht', { temp: 1 }],
  ['Nacht · 12 °C', 'nacht', {}],
  ['Klare Nacht', 'nacht', { weather: 'clear-night' }],
]
export function demoScene([
  label,
  mood,
  { weather = 'cloudy', temp = 12, hour = 12, event, minutes },
]) {
  const now = new Date(2026, 1, 1, hour, 15)
  const p = {
    start: '22:30',
    end: '06:00',
    coldAt: 5,
    disabled: [],
    people: ['person.alex'],
    packages: ['binary_sensor.box'],
    showName: true,
  }
  const c = conditions(
    {
      hut: p,
      C: { weather: 'weather.home' },
      state: (id) =>
        id === 'sun.sun' ? (hour >= 18 ? 'below_horizon' : 'above_horizon') : weather,
      attr: () => ({ temperature: temp }),
    },
    now,
  )
  const ctx = contextScenes(
    p,
    c,
    mood,
    '',
    minutes ? [{ last_changed: new Date(+now - minutes * 60000).toISOString() }] : [],
    now,
  )
  const action =
    event &&
    eventScene(
      p,
      event,
      { state: 'off' },
      { state: event === 'person.alex' ? 'home' : 'on', attributes: { friendly_name: 'Alex' } },
    )
  const scene =
    action?.scene ||
    ctx.trigger ||
    ctx.weather ||
    (ctx.coffee ? 'kaffee' : ctx.overdue ? 'klopfen' : ctx.clear ? 'stern' : ctx.base)
  return {
    label,
    mood,
    scene,
    caption: action?.name ? 'Willkommen, ' + action.name : additions[scene],
    rain: ctx.rain,
  }
}
export function demoCards(moodFilter) {
  return demos
    .filter(([, mood]) => !moodFilter || mood === moodFilter)
    .map((demo) => {
      const { label, mood, scene, caption, rain } = demoScene(demo)
      return `<article data-mood="${mood}"><span><haus-huettchen preview mood="${mood}" scene="${scene}" context='{"rain":${rain}}' label="${caption}"></haus-huettchen></span><b>${caption}</b><small>${label}</small></article>`
    })
    .join('')
}
