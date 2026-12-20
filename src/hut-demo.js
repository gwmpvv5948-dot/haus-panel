import { additions, conditions, contextScenes, eventScene } from './hut-context.js'

// Isolated fixtures use the same condition and priority rules as the live orb.
export const demos = [
  ['Sonne · 24 °C', 'fein', { weather: 'sunny', temp: 24 }],
  ['Kälte · 3 °C', 'fein', { temp: 3 }],
  ['Regen bei jeder Temperatur', 'fein', { weather: 'rainy', temp: 3 }],
  ['Zufällig bei „Alles fein“', 'fein', { idle: 'paket' }],
  ['Morgens · 7:15 Uhr', 'fein', { hour: 7 }],
  ['Zufällig oder bei Heimkehr', 'fein', { event: 'person.robin' }],
  ['Gelber Alarm für ein Fenster', 'hinweis', { minutes: 2, weather: 'rainy' }],
  ['Fensterwarnung · Erinnerung', 'hinweis', { minutes: 12 }],
  ['Alarm nach Sonnenuntergang', 'alarm', { hour: 20 }],
  ['Alarm tagsüber · −2 °C', 'alarm', { temp: -2, hour: 12 }],
  ['Nacht · 1 °C', 'nacht', { temp: 1 }],
  ['Nacht · 12 °C', 'nacht', {}],
  ['Klare Nacht', 'nacht', { weather: 'clear-night' }],
]
export function demoScene([
  label,
  mood,
  { weather = 'cloudy', temp = 12, hour = 12, event, minutes, idle },
]) {
  const now = new Date(2026, 1, 1, hour, 15)
  const p = {
    start: '22:30',
    end: '06:00',
    coldAt: 5,
    disabled: [],
    people: ['person.robin'],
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
      { state: 'home', attributes: { friendly_name: 'Robin' } },
    )
  const scene =
    idle ||
    action?.scene ||
    ctx.trigger ||
    ctx.weather ||
    (ctx.coffee ? 'kaffee' : ctx.overdue ? 'klopfen' : ctx.clear ? 'stern' : ctx.base)
  return {
    label,
    mood,
    scene,
    caption: additions[scene],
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
