const paths = {
  energyCell: 'M4 6h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2ZM22 10v4M6 9v6m4-6v6m4-6v6',
  pylon: 'M6 22 12 2l6 20M5 8h14M3 13h18M5 8v2m14-2v2M3 13v2m18-2v2M8.7 13 17 20M15.3 13 7 20',
  gear: 'M9.6 3.8 10.1 2h3.8l.5 1.8 2.1 1 1.8-.9L21 6.6l-.9 1.8 1 2.1 1.4.4v3l-1.6.5-1 2.1.9 1.8-2.7 2.7-1.8-.9-2.1 1-.4 1.4h-3.6l-.5-1.7-2.1-1-1.8.9-2.7-2.7.9-1.8-1-2.1-1.5-.5v-3.2l1.7-.5 1-2.1-.9-1.8L6 3.6l1.8.9z M15.7 12a3.7 3.7 0 1 1-7.4 0 3.7 3.7 0 1 1 7.4 0',
  couch: 'M5 11V8a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v3M6 14v-2a2 2 0 1 0-4 0v5a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-5a2 2 0 0 0-4 0v2H6M5 19v2m14-2v2',
  garden: 'M4 20 15 9M6 18C-2 4 13 7 21 3c0 11-4 19-15 15Z',
  dining: 'M4 3v6q0 3 3 3t3-3V3M7 3v18M19 3q-5 3-5 11h5m0-11v18',
  cooking: 'M5 9h14v8q0 3-3 3H8q-3 0-3-3ZM2 12h3m14 0h3M4 6h16M10 3h4',
  bedroom: 'M3 5v15m0-4h18v4m0-4v-4a3 3 0 0 0-3-3h-6v7M3 9h4a2 2 0 0 1 2 2v2H3',
  radiator: 'M3 8H1m22 8h-2M6 4v16M10 4v16M14 4v16M18 4v16M4 6h16v12H4z',
  vehicle: 'M3 18v2m18-2v2M2 17v-6l3-7h14l3 7v6zM3 10h18M6 14h2m8 0h2',
  shieldLock: 'M12 2 3 6v6q0 7 9 10 9-3 9-10V6ZM9 11h6v5H9zM10 11V9a2 2 0 0 1 4 0v2',
  speaker:'M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6 M19 6q6 6 0 12',
  muted:'M3 9h4l5-4v14l-5-4H3z M16 9l6 6m0-6-6 6',
  tv:'M2 4h20v14H2z M8 21h8',
  shuffle:'M3 6h3c6 0 6 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-3-3 3 3-3 3',
  repeat:'M3 11V8q0-3 3-3h14m-3-3 3 3-3 3M21 13v3q0 3-3 3H4m3-3-3 3 3 3',
  swingVertical: 'M12 3v18M7 8l5-5 5 5M7 16l5 5 5-5',
  swingHorizontal: 'M3 12h18M8 7l-5 5 5 5M16 7l5 5-5 5',
  snow:'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M4 10l4-1-1-4M17 19l-1-4 4-1M4 14l4 1-1 4M17 5l-1 4 4 1',
  flame:'M12 2C15 9 20 10 19 16a7 7 0 1 1-14 0q0-4 3-6 0 4 4 4Q15 10 12 2Z',
  drop:'M12 2C9 7 5 11 5 15a7 7 0 0 0 14 0c0-4-4-8-7-13ZM9 15q0 3 3 3',
  noWifi:'M3 3l18 18M2 9l4-2M10 5q6-1 12 4M5 13l4-2M15 11l4 2M9 17q3-3 6 0M12 20h.1',
  breeze:'M12 12C3 9 10 0 13 4q2 2-1 8C15 3 24 10 20 13q-2 2-8-1C21 15 14 24 11 20q-2-2 1-8C9 21 0 14 4 11q2-2 8 1',
  menu: 'M3 6h18M3 12h18M3 18h18',
  house: 'M3 11 12 3l9 8v10h-6v-7H9v7H3z',
  rooms: 'M6 4h8q2 0 2 2v12q0 2-2 2H6q-2 0-2-2V6q0-2 2-2 M20 6v12',
  bolt: 'M14 2 4 14h7l-1 8 10-13h-7z',
  bulb: 'M9 17c0-3-4-4-4-9a7 7 0 0 1 14 0c0 5-4 6-4 9z M9 20h6m-5 3h4',
  temp: 'M10 14V5a2 2 0 1 1 4 0v9a4 4 0 1 1-4 0 M12 11v6',
  lock: 'M6 10h12q2 0 2 2v8H4v-8q0-2 2-2 M8 10V7a4 4 0 0 1 8 0v3',
  open: 'M6 10h12q2 0 2 2v8H4v-8q0-2 2-2 M8 10V7a4 4 0 0 1 8 0',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0 M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
  cloud: 'M6 18a4 4 0 0 1-1-8 7 7 0 0 1 14 0 4 4 0 0 1-1 8z',
  layers: 'M12 2 2 7l10 5 10-5zM2 12l10 5 10-5M2 17l10 5 10-5',
  confetti: 'M3 21 8 7l9 9zM6 13l5 5M12 7q3-2 2-5M17 12q2-3 5-2M16 8l3-3M8 3v1M21 15v1M21 3h.1',
  spark: 'M10 3q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9zM19 2v6m-3-3h6m-2 11v5m-2.5-2.5h5',
  moon: 'M19 16A10 10 0 0 1 8 3a9.5 9.5 0 1 0 11 13z',
  blinds: 'M3 3h18v3H3zM4 10h13M4 14h13M4 18h13M20 6v11m0 0a1.5 1.5 0 1 0 .01 0',
  trackBack: 'M5 5v14M19 5v14L8 12z',
  trackNext: 'M19 5v14M5 5v14l11-7z',
  plan: 'M3 3h18v18H3zM12 3v10H3m9-4h9m-6 4v8',
  tune: 'M3 7h6m4 0h8M3 17h10m4 0h4M9 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0m4 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  play: 'M7 4v16l13-8z',
  pause: 'M7 5h2v14H7zM15 5h2v14h-2z',
  alert: 'M12 8v5m0 3v.2M12 2a10 10 0 1 0 .01 0',
  power: 'M12 2v10M6 6a9 9 0 1 0 12 0',
  thumbUp: 'M7 10H3v11h4zm0 0 4-5V2h1a3 3 0 0 1 3 3v4h4a2 2 0 0 1 2 2.5l-2 8A2 2 0 0 1 17 21H7',
  thumbDown: 'M17 14h4V3h-4zm0 0-4 5v3h-1a3 3 0 0 1-3-3v-4H5a2 2 0 0 1-2-2.5l2-8A2 2 0 0 1 7 3h10',
  heart: 'M12 21 3.8 13A5.7 5.7 0 0 1 12 5.1 5.7 5.7 0 0 1 20.2 13Z',
  magnify: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  mic: 'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 10v2a7 7 0 0 0 14 0v-2M12 19v3M9 22h6',
  music: 'M9 18V6l11-3v13M9 18a3 3 0 1 1-3-3h3m11 1a3 3 0 1 1-3-3h3',
  next: 'm9 6 6 6-6 6',
  prev: 'm15 6-6 6 6 6',
  close: 'M6 6l12 12M6 18 18 6',
}
export const icon = (key, size = 22) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${['heart', 'moon', 'pause', 'play', 'trackNext', 'trackBack', 'cloud'].includes(key) ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key]}"/></svg>`
export const btn = (action, text, label = '', cls = '') =>
  `<button class="${cls}" data-action="${action}" ${label ? 'aria-label="' + label + '"' : ''}>${text}</button>`

export function sceneIcon(label) {
  if (/nacht|night|sleep/i.test(label)) return '🌙'
  if (/kino|film|movie/i.test(label)) return '🎬'
  if (/essen|dinner|dining/i.test(label)) return '🍽️'
  if (/gehe|leave|away/i.test(label)) return '🚪'
  if (/abend|evening/i.test(label)) return '🌇'
  if (/hell|bright|morgen/i.test(label)) return '☀️'
  return '🎛️'
}
