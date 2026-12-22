import { listeningFace } from './hut-emotions.js'
import { washArt } from './hut-wash.js'
import { sleepArt } from './hut-dreams.js'
import { sleepNames } from './hut-night.js'
import { listeningProps } from './hut-listening.js'
import { festive, garland } from './hut-festive.js'
import { occasions } from './hut-occasions.js'
import { props, roofTiles, solarPanel } from './hut-props.js'
export const standard = {
  fein: 'huepfen',
  hinweis: 'umschauen',
  alarm: 'angst',
  nacht: 'schnarchen',
}
export const scenes = {
  fein: [...Object.keys(washArt),
    'sonne',
    'kalt',
    'regen',
    'paket',
    'kaffee',
    'willkommen',
    'pfeifen',
    'rauchringe',
    'kraftsport',
    'tanzen', ...Object.keys(listeningProps),
  ],
  hinweis: ['fenster', 'klopfen', 'zeigen', 'lupe'],
  alarm: ['lampe', 'eis', 'sirene', 'verstecken'],
  nacht: [...Object.keys(sleepNames), 'decke', 'muetze', 'stern', 'saegen', 'traeumen', 'wegnicken', 'sabbern'],
}

const line = (d, w = 3.3, color = '#24203A') =>
  `<path d="${d}" stroke="${color}" stroke-width="${w}" fill="none"/>`
const pair = (fn) => [47, 73].map(fn).join('')
const drop = '<path class="drop" d="M90 64Q84 74 90 74Q96 74 90 64" fill="#8FD3FF"/>'
function arms() {
  const plates = [-1, 1]
    .map(
      (side) => `<g>
    <rect x="${side === 1 ? 10 : -15}" y="-8" width="5" height="16" rx="2" fill="#34384F" stroke="#191C32" stroke-width="1.2"/>
    <rect x="${side === 1 ? 5 : -11.5}" y="-11" width="6.5" height="22" rx="2.4" fill="#444C68" stroke="#191C32" stroke-width="1.4"/>
    ${line(`M${7 * side} -7v10M${13 * side} -5v5`, 1.5, '#929BB6')}
    <path d="M${6 * side} 6h${4 * side}v2H${6 * side}z" fill="#252A42"/>
  </g>`,
    )
    .join('')
  const arm = (right) => `<g class="curl ${right ? 'right' : 'left'}">
      ${line(right ? 'M94 80Q103 84 106 100' : 'M26 80Q17 84 14 100', 8, '#2F9E86')}
      <g class="biceps">
        <path d="${right ? 'M94 82C97 70 110 75 108 89Q106 94 101 93Q99 86 94 82' : 'M26 82C23 70 10 75 12 89Q14 94 19 93Q21 86 26 82'}" fill="#43B99C"/>
        ${line(right ? 'M105 83q-1-5-5-5' : 'M15 83q1-5 5-5', 1.9, '#85F0CA')}
      </g>
      <g transform="translate(${right ? 106 : 14} 100) rotate(${right ? -25 : 25})">
        <rect x="-16" y="-2.5" width="32" height="5" rx="1.5" fill="#ABB4C8"/>
        <circle r="5.2" fill="#42B798" stroke="#207962" stroke-width="1.2"/>
        ${plates}
      </g>
  </g>`
  return `<g class="arms">${arm(false)}${arm(true)}</g>`
}

function face(s, happy, warning, night) {
  const r =
    { paket: 6.4, klopfen: 6.6, kalt: 5.6, eis: 5.6, lampe: 5, sirene: 3.8, wegnicken: 5.2 }[s] ??
    (warning ? 4.8 : happy ? 6.1 : 5.4)
  const listening = Object.hasOwn(listeningProps, s)
  const gaze = listening ? 'data-plane="hearGaze" class="hearGaze"' : 'class="pupils"'
  let eyes = `<g class="eyes">${pair((x) => `<circle cx="${x}" cy="74" r="11" fill="white"/>`)}
 <g ${gaze}>${pair((x) => `<circle cx="${x}" cy="74" r="${r}"/><circle cx="${x + r * 0.4}" cy="${74 - r * 0.4}" r="${r * 0.34}" fill="white"/>`)}</g></g>`
  let lids = '',
    brows = '',
    mouth = ''
  if (listening) return listeningFace(eyes)
  if (s === 'pfeifen') {
    brows = line('M39 60q8-6 16 0M65 60q8-6 16 0', 2.5)
    mouth =
      line('M62 83C55 80 54 88 61 86', 1.9) +
      '<g class="lips">' +
      line('M60 92C56 92 55 88 51 89C46 90 47 103 52 103C55 103 57 100 60 100', 2.1) +
      '<ellipse cx="52.5" cy="96" rx="2.1" ry="4.3"/></g>'
  } else if (s === 'kraftsport') {
    eyes = line('M40 68l13 6-13 6M80 68l-13 6 13 6', 3.6)
    mouth =
      '<rect x="49" y="88" width="22" height="10" rx="4" fill="white" stroke="#24203A" stroke-width="2.6"/>' +
      line('M50 93h20M56 89v8M64 89v8', 1.5)
  } else if (night) {
    if (s === 'wegnicken') lids = pair((x) => `<circle cx="${x}" cy="74" r="12" fill="#3D8874"/>`)
    else eyes = line('M39 74Q47 81 55 74M65 74Q73 81 81 74')
    mouth =
      s === 'traeumen'
        ? line('M50 90q10 8 20 0')
        : s === 'sabbern'
          ? '<path d="M49 89q10 7 19 2q-6 13-19-2"/>'
          : '<ellipse cx="60" cy="91" rx="3" ry="2.4" opacity=".7"/>'
    if (s === 'saegen')
      mouth =
        '<ellipse cx="60" cy="91" rx="10" ry="10.5" fill="#191830"/><path d="M53 98q7-8 14 0q-7 6-14 0" fill="#CC718B"/>'
  } else if (happy) {
    if (!['huepfen', 'paket', 'kalt'].includes(s)) eyes = line('M39 76q8-11 16 0M65 76q8-11 16 0')
    mouth = ['rauchringe', 'sonne', 'kaffee', 'regen'].includes(s)
      ? line('M50 90q10 8 20 0')
      : '<path d="M47 89Q60 109 73 89Z"/><ellipse cx="60" cy="96" rx="5" ry="2.6" fill="#FF7A8A"/>'
  } else if (warning || s === 'sirene') {
    brows = line(
      s === 'lupe' || s === 'zeigen'
        ? 'M38 60Q47 58 55 60M64 57Q72 51 82 56'
        : 'M38 58q9-6 18 0M64 58q9-6 18 0',
    )
    mouth =
      s === 'lupe'
        ? line('M54 92h12')
        : s === 'sirene'
          ? '<ellipse cx="60" cy="93" rx="6" ry="7"/><ellipse cx="60" cy="97" rx="4" ry="2.5" fill="#FF7A8A"/>'
          : '<ellipse cx="62.75" cy="91" rx="3.6" ry="4.4"/>'
  } else {
    brows = line('M37 60L55 53M83 60L65 53')
    mouth = line('M48 94Q52 87 56 92Q60 87 64 92Q68 87 72 94')
  }
  if (s === 'lampe') mouth = line('M53 92H67', 3)
  if (s === 'eis' || s === 'kalt') {
    brows = line('M37 60L55 53M83 60L65 53')
    mouth =
      '<rect x="49" y="88" width="22" height="10" rx="4" fill="white" stroke="#24203A" stroke-width="2.6"/>' +
      line('M50 93h20M56 89v8M64 89v8', 1.5)
  }
  const subdued = happy && s!=='tanzen' && s!=='kalt'
    ? '<g class="subdued">'+line('M38 61L54 57M66 57L82 61',2.4)+
      (s==='pfeifen' ? '' : line('M49 98Q60 87 71 98',3))+'</g>' : ''
  return `${subdued}${happy && !['kraftsport', 'kalt'].includes(s) ? '<g fill="#FF8FA8" opacity=".8"><circle cx="34" cy="88" r="5"/><circle cx="86" cy="88" r="5"/></g>' : ''}
 ${eyes}<g class="lids">${lids}</g><g class="brows">${brows}</g><g class="mouth">${mouth}</g>`
}

function front(s) {
  switch (s) {
    case 'pfeifen':
    case 'tanzen':
      return (
        s === 'tanzen'
          ? [
              [10, 31],
              [108, 39],
              [9, 68],
              [112, 71],
            ]
          : [
              [37, 97],
              [37, 97],
              [37, 97],
            ]
      )
        .map(
          ([x, y], i) =>
            `<text class="note" x="${x}" y="${y}" fill="#FFE08A" font-size="15" style="animation-delay:${i * (s === 'tanzen' ? 0.25 : 0.8)}s">${i % 2 ? '♫' : '♪'}</text>`,
        )
        .join('')
    case 'lupe':
      return (
        '<g class="glass">' +
        line('M69 84l12 12', 6, '#B27A4A') +
        '<circle cx="60" cy="75" r="13" fill="#ffffff38" stroke="#E8E2D0" stroke-width="3"/></g>'
      )
    case 'angst':
      return drop + '<g transform="translate(-60 0)">' + drop + '</g>'
    case 'kraftsport':
      return drop
    case 'verstecken':
      return (
        drop +
        '<g class="rays">' +
        line('M15 52l-7-6M13 62H4M105 52l7-6M107 62h9', 2.6, '#FFB0A8') +
        '</g>'
      )
    case 'saegen':
      return `<g class="rumble" fill="none" stroke="#B7C7FF" stroke-width="3">
        <path d="M17 77q-8 8 0 16M103 77q8 8 0 16"/>
        <path d="M10 71q-14 14 0 28M110 71q14 14 0 28" opacity=".65"/></g>
        <g fill="none" stroke="#D7DDFF" stroke-width="3">
        ${[0, 1, 2].map((i) => `<path class="snoreZ" style="animation-delay:${i * 0.48}s" d="M23 39h10L23 50h10"/>`).join('')}</g>`
    case 'schnarchen':
      return '<circle class="bubble" cx="70" cy="90" r="7" fill="#BFE6FF" stroke="white" stroke-width=".8"/><g fill="none" stroke="#C3CBFF" stroke-width="2"><path class="zzz" d="M88 33h5l-5 6h5"/><path class="zzz" d="M96 25h4l-4 4h4"/></g>'
    case 'sabbern':
      return '<path class="drool" d="M66 93q-4 6 0 6t0-6" fill="#CFEFFF"/>'
    case 'traeumen':
      return `<g fill="#E6E9FF"><circle class="thought" cx="85" cy="50" r="2.5"/><circle class="thought" cx="91" cy="40" r="3.5"/>
 <g class="thought"><rect x="81" y="18" width="39" height="16" rx="8"/><circle cx="95" cy="20" r="8"/><circle cx="106" cy="20" r="7"/>
 <g class="sheep">${line('M97 29v4M104 29v4', 1.4)}<ellipse cx="100" cy="27" rx="7" ry="5" fill="white" stroke="#99A2D8"/><circle cx="107" cy="24" r="3" fill="#474F77"/></g></g></g>`
    default:
      return ''
  }
}
export function figure(mood, s, rain = false, context = {}) {
  if(mood==="nacht" && Object.hasOwn(sleepNames,s))return sleepArt(s,context)
  const occasion = washArt[s] || (Object.hasOwn(occasions,s) ? festive(s,context.snow,context.midnight) : null)
  const extra = washArt[s] ? {defs:washArt[s].defs,roof:washArt[s].roof} : props[s] || {}
  const night = mood === 'nacht',
    warning = mood === 'hinweis',
    roof = night ? '#1D6253' : '#2F9E86'
  const hat =
    s === 'sirene'
      ? `<path fill="#8C3A30" d="M51 18h18v4H51z"/><g class="lamp"><path fill="#E4473A" d="M54 18v-6a6 6 0 0 1 12 0v6z"/>${line('M58 10l-1 3', 2, 'white')}</g><g class="beams">${line('M44 9h8M68 9h8M52-5l4 7M68-5l-4 7M52 23l4-7M68 23l-4-7', 2, '#FF705F')}</g>`
      : s === 'kraftsport'
        ? '<path fill="#FF5C6C" d="M24 60H96V67H24z"/><path class="band" fill="#E8455A" d="M96 63l12-5-3 6-9 1 10 5-6 1-4-6z"/>'
        : ''
  return `<svg class="${mood} ${s}" viewBox="-10 -10 140 140" role="img" fill="#24203A" stroke-linecap="round" stroke-linejoin="round">
 <defs>${extra.defs || ''}<linearGradient id="body-${mood}" x2="0" y2="1"><stop stop-color="${night ? '#3F8D78' : '#66E4C2'}"/><stop offset=".72" stop-color="${night ? '#3A8370' : '#5ED3B4'}"/><stop offset="1" stop-color="${night ? '#2D6657' : '#49A58C'}"/></linearGradient></defs>
 ${occasion?.behind || ''}${extra.behind || ''}${extra.chim || ''}
 ${s === 'rauchringe' ? '<circle class="ring" cx="82" cy="21" r="5" stroke="white" stroke-width="2.2" fill="none"/>'.repeat(3) : s === 'huepfen' ? '<circle class="puff" cx="82" cy="20" r="4.5" fill="white"/>'.repeat(2) : ''}
 <g data-plane="sq"><ellipse cx="60" cy="112" rx="40" ry="4" fill="#060510" opacity=".24"/>
 <g ${Object.hasOwn(listeningProps,s) ? 'data-plane="hearBody"' : ''} class="outer ${extra.outer || ''}"><g class="body">
 <rect x="76" y="24" width="12" height="24" rx="3" fill="${roof}"/>
 <g fill="${night ? '#234F43' : '#387F6C'}"><ellipse cx="45" cy="108" rx="9" ry="5"/><ellipse cx="75" cy="108" rx="9" ry="5"/></g>
 <path d="M24 58H96V98Q96 106 88 106H32Q24 106 24 98Z" fill="url(#body-${mood})"/>
 <g class="roof"><path d="M14 60L60 22L106 60" fill="${roof}" stroke="${roof}" stroke-width="13"/>
 ${roofTiles}${solarPanel}${hat}${extra.roof || ''}${occasion?.hat || ''}${context.advent ? garland : ''}</g>
 <g data-plane="restFace">${occasion?.expression || face(s, mood === 'fein', warning, night)}${s === 'stern' ? extra.face : ''}</g>${s === 'kraftsport' ? arms() : ''}${listeningProps[s] || ''}
 ${occasion?.lights || ''}<g class="front">${s === 'lupe' ? front(s) : ''}${s === 'stern' ? '' : extra.face || ''}</g></g></g></g>
 <g class="front">${s === 'lupe' ? '' : front(s)}</g>
 <g class="front">${occasion?.front || ''}${extra.front || ''}${rain ? extra.rain || '' : ''}${warning ? '<g class="badge"><circle cx="104" cy="22" r="11" fill="#F5B544"/><path d="M104 16v6" stroke="white" stroke-width="3.5"/><circle cx="104" cy="28" r="2" fill="white"/></g>' : ''}
 ${night && !extra.front ? '<path transform="translate(17 -12)" d="M98 14a9 9 0 1 0 8 12A9 9 0 0 1 98 14" fill="#FFE08A"/>' : ''}</g></svg>`
}
