const Z =
  '<text class="zz" x="92" y="30" font-size="14" font-weight="800" fill="#C3CBFF">z</text><text class="zz" style="animation-delay:1.5s" x="100" y="20" font-size="10" font-weight="800" fill="#C3CBFF">z</text>'
const MOON = '<path d="M100 0a9 9 0 1 0 8 12a7 7 0 1 1-8-12z" fill="#FFE08A"/>'
const ARM = function (x1, y1, x2, y2, cls, inner, st) {
  return (
    '<g class="' +
    (cls || '') +
    '" style="transform-box:view-box;transform-origin:' +
    x1 +
    'px ' +
    y1 +
    'px;' +
    (st || '') +
    '"><path d="M' +
    x1 +
    ' ' +
    y1 +
    'Q' +
    ((x1 + x2) / 2 + (x2 > x1 ? 3 : -3)) +
    ' ' +
    (Math.max(y1, y2) + 2) +
    ' ' +
    x2 +
    ' ' +
    y2 +
    '" stroke="#2F9E86" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="' +
    x2 +
    '" cy="' +
    y2 +
    '" r="3.8" fill="#2F9E86"/>' +
    (inner || '') +
    '</g>'
  )
}
const CLIP = function (id) {
  return '<clipPath id="' + id + '"><circle cx="60" cy="60" r="72"/></clipPath>'
}
const GLASSES =
  '<rect x="33" y="66" width="26" height="15" rx="6" fill="#1E1B2E"/><rect x="61" y="66" width="26" height="15" rx="6" fill="#1E1B2E"/><path d="M59 71h2M33 70L25 66M87 70L95 66" stroke="#1E1B2E" stroke-width="2.4" stroke-linecap="round"/><path class="shine" d="M39 78L46 69M67 78L74 69" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>'
// Each row follows the roof projection independently of its bounce.
export function tileTransform(row,profile) {
  const side=Math.abs(profile)
  const width=9*(row+1)
  const scale=1+side*((19+3*row)/width-1)
  return `matrix(${scale} 0 0 ${1-.25*side} ${60-3*profile} ${23+8*row+side*(3-2*row)})`
}
// Wrap the texture around the roof. Each quarter turn carries the visible
// curls halfway across their row. Taper the cells at the silhouette.
export function curlProjection(row,index,yaw) {
  const count=row+1
  const offset=index-row/2+yaw*count/2
  const cycle=2*count
  const x=offset-cycle*Math.floor(offset/cycle+.5)
  const width=Math.max(0,Math.min(1,(count+1)/2-Math.abs(x)))
  const center=Math.sign(x)*Math.min(Math.abs(x),(count-width)/2)
  return [18*center,width]
}
const lockPath='M-9 2 C-9 10 1 13 6 8 C11 3 6 -1 2 1 C-1 2 -1 6 2 5'
export const roofTiles = `<g class="roof-tiles" opacity=".42" fill="none">${[0,1,2,3].map(row=>{
  const locks=Array.from({length:row+1},(_,i)=>{
    const x=18*i-9*row
    const direction=(i+row)%2 ? 1 : -1
    return `<g style="transform-box:view-box;transform-origin:0 0" transform="translate(${x} 0)">
      <g class="roof-lock" style="transform-box:fill-box;transform-origin:center;transform:var(--curl-${direction>0?'right':'left'},none)">
        <g class="wind-lock" style="--lag:-${row*107+i*83}ms">
        <path d="${lockPath}" stroke="#8AF1CA" stroke-width="1.25" transform="translate(0 1.4)"/>
        <path d="${lockPath}" stroke="#105F52" stroke-width="1.55"/>
        </g></g></g>`
  })
  return `<g style="transform-box:view-box;transform-origin:0 0" transform="${tileTransform(row,0)}">
    <g class="curl-row" style="transform-box:view-box;transform-origin:0 0">${locks.join('')}</g>
  </g>`
}).reverse().join('')}</g>`

// Keep the panel inside the roof group so it inherits every roof motion.
// The long axis always points from eave to ridge, straight up in profile.
// Keep the offset of the side roof separate from its slope.
export function solarTransform(facing, profile) {
  const near=Math.max(0,profile)
  const far=Math.max(0,-profile)
  const visible=Math.max(0,1-3*far)
  if(!visible) return 'scale(0)'
  const sign=Math.sign(facing)
  const run=46*facing+sign*11*far-3*near
  const rise=38-11*Math.abs(profile)
  const x=60-46*facing-sign*33*far+25*run/60
  const y=60-5*Math.abs(profile)-(25+5*near)*rise/60
  const angle=Math.atan2(-rise,run+3*near)
  const scale=1-.06*near
  const a=scale*Math.cos(angle), b=scale*Math.sin(angle)
  return `matrix(${a} ${b} ${-b*visible} ${a*visible} ${x} ${y})`
}
export const solarPanel = `<g class="hut-solar" style="transform-box:view-box;transform-origin:0 0" transform="${solarTransform(1,0)}">
  <rect x="-15" y="-6" width="30" height="13" rx="2" fill="#204866"/>
  <rect x="-15" y="-7" width="30" height="12" rx="1.8" fill="#284685" stroke="#C1E8FF" stroke-width="1.3"/>
  <path d="M-14 -1H14M-7.5 -6V4M0 -6V4M7.5 -6V4" stroke="#8AC7FA" stroke-width=".95" fill="none"/>

</g>`
const SPARK =
  '<path class="spark" d="M24 22l1.4 3.4 3.4 1.4-3.4 1.4-1.4 3.4-1.4-3.4-3.4-1.4 3.4-1.4z" fill="#FFF3B0"/>'
const SUN =
  '<g class="sunr"><path d="M104 -6v-5M104 18v5M92 6h-5M116 6h5M95.5 -2.5l-3.5-3.5M112.5 14.5l3.5 3.5M95.5 14.5l-3.5 3.5M112.5 -2.5l3.5-3.5" stroke="#FFC94A" stroke-width="2.4" stroke-linecap="round"/></g><circle cx="104" cy="6" r="7" fill="#FFC94A"/>'
const SMOKE3 =
  '<circle class="smk2" cx="82" cy="18" r="4.5" fill="#fff"/><circle class="smk2" style="animation-delay:.8s" cx="82" cy="18" r="4.5" fill="#fff"/><circle class="smk2" style="animation-delay:1.6s" cx="82" cy="18" r="4.5" fill="#fff"/>'
const BEANIE =
  '<path d="M41 39L60 16L79 39Q60 31 41 39Z" fill="#FF5C6C"/><path d="M43 37Q60 29 77 37" stroke="#fff" stroke-width="2.6" fill="none" opacity=".85"/><circle cx="60" cy="13" r="6" fill="#fff"/>'
const SCARF =
  '<path d="M24 99H96V100Q96 106 88 106H32Q24 106 24 100Z" fill="#FF5C6C"/><path d="M28 102H92" stroke="#fff" stroke-width="1.6" stroke-dasharray="4 4" opacity=".7"/><g class="scarf" style="transform-box:view-box;transform-origin:34px 102px"><path d="M30 101L25 116H33L38 101Z" fill="#E8455A"/></g>'
const SNOW = [
  [2, 0],
  [112, 0.8],
  [18, 1.6],
  [100, 2.4],
  [-4, 1.2],
]
  .map(function (p) {
    return (
      '<circle class="snow" style="animation-delay:' +
      p[1] +
      's" cx="' +
      p[0] +
      '" cy="-6" r="2.2" fill="#fff"/>'
    )
  })
  .join('')
const UMB =
  '<g class="umb" style="transform-box:view-box;transform-origin:60px 30px"><path d="M60 2V30" stroke="#5A5F78" stroke-width="2.4"/><path d="M6 14Q60 -24 114 14Q100 8 87 14Q73 8 60 14Q47 8 33 14Q20 8 6 14Z" fill="#7C5CFF"/><path d="M60 -10V-5" stroke="#5A5F78" stroke-width="3" stroke-linecap="round"/></g>'
const RAIN = [
  [-4, 0],
  [4, 0.5],
  [116, 0.25],
  [124, 0.75],
  [10, 0.35],
  [110, 0.6],
]
  .map(function (p) {
    return (
      '<path class="rain" style="animation-delay:' +
      p[1] +
      's" d="M' +
      p[0] +
      ' 16l-2 6" stroke="#8FD3FF" stroke-width="2" stroke-linecap="round"/>'
    )
  })
  .join('')
const BOX =
  '<g class="boxdrop"><rect x="-6" y="90" width="27" height="20" rx="2.5" fill="#C98A4B"/><path d="M-6 96H21M7.5 90V110" stroke="#E8C08A" stroke-width="3"/></g>'
const CUP =
  '<rect x="100" y="82" width="12" height="12" rx="3" fill="#fff"/><path d="M112 85q4 0 4 3.5t-4 3.5" stroke="#fff" stroke-width="2" fill="none"/><rect x="101" y="83" width="10" height="2.4" fill="#7A4A2A"/><path class="steam" d="M104 79q-2-3 0-6t0-6" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/><path class="steam" style="animation-delay:1.2s" d="M108 79q-2-3 0-6t0-6" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/>'
const WIN =
  '<rect x="-9" y="38" width="18" height="24" rx="2" fill="#2A3350" stroke="#AFC4FF" stroke-width="2"/><g class="sash" style="transform-box:view-box;transform-origin:-8px 50px"><rect x="-8" y="39" width="8.5" height="22" fill="#AFC4FF" opacity=".6"/></g>'
const WINDOW_RAIN = [
  [-6, 0],
  [2, 0.4],
  [8, 0.7],
]
  .map(function (p) {
    return (
      '<path class="rain" style="animation-delay:' +
      p[1] +
      's" d="M' +
      p[0] +
      ' 16l-2 6" stroke="#8FD3FF" stroke-width="2" stroke-linecap="round"/>'
    )
  })
  .join('')
const KNOCK =
  '<path d="M94 80Q98 90 96 96" stroke="#2F9E86" stroke-width="6" fill="none" stroke-linecap="round"/><g class="knock" style="transform-box:view-box;transform-origin:97px 98px"><circle cx="97" cy="98" r="9" fill="#3FB497"/><path d="M92 95h10M92 99h10" stroke="#24704F" stroke-width="1.6" stroke-linecap="round"/></g><g class="tock"><path d="M108 86q5 6 0 13M114 82q8 10 0 21" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round"/></g><circle class="ripple" cx="97" cy="98" r="10" fill="none" stroke="#fff" stroke-width="1.6"/>'
const TORCH =
  '<rect x="101" y="77" width="10" height="7" rx="2" fill="#5A5F78"/><rect x="110" y="76" width="3.4" height="9" rx="1" fill="#FFE08A"/>'
const CONE =
  '<g clip-path="url(#tc1)"><g class="cone" style="transform-box:view-box;transform-origin:112px 80px"><path d="M112 80L140 66L140 112Z" fill="#FFE08A" opacity=".38"/></g></g>'
const ICE =
  '<path d="M24 58H96V98Q96 106 88 106H32Q24 106 24 98Z" fill="#BFE6FF" opacity=".3"/><g class="icy" style="transform-box:view-box;transform-origin:60px 64px"><path d="M9 63l2.2 10 2.2-10ZM15.5 63l2.2 14 2.2-14ZM22 64l1.6 7 1.6-7ZM95 64l1.6 7 1.6-7ZM100 63l2.2 13 2.2-13ZM106.5 63l2.2 9 2.2-9Z" fill="#CFEFFF" stroke="#fff" stroke-width=".6"/></g>'
const TWK = [
  [4, 40, 0],
  [114, 48, 0.7],
  [30, 10, 0.35],
]
  .map(function (p) {
    return (
      '<path class="twk" style="animation-delay:' +
      p[2] +
      's" d="M' +
      p[0] +
      ' ' +
      (p[1] - 5) +
      'l1.2 3.8 3.8 1.2-3.8 1.2-1.2 3.8-1.2-3.8-3.8-1.2 3.8-1.2z" fill="#E6F6FF"/>'
    )
  })
  .join('')
const BLANKET =
  '<g class="blk"><path d="M16 86Q28 80 40 86T64 86T88 86T104 86V112Q60 116 16 112Z" fill="#7C6CF0"/><path d="M16 86Q28 80 40 86T64 86T88 86T104 86" stroke="#B3A8FF" stroke-width="2.4" fill="none"/><g fill="#B3A8FF"><circle cx="30" cy="98" r="1.8"/><circle cx="46" cy="104" r="1.8"/><circle cx="62" cy="97" r="1.8"/><circle cx="78" cy="104" r="1.8"/><circle cx="92" cy="97" r="1.8"/></g><ellipse cx="30" cy="87" rx="5" ry="3.4" fill="#3A8370"/><ellipse cx="90" cy="87" rx="5" ry="3.4" fill="#3A8370"/></g>'
const CAP =
  '<path d="M41 38L60 15L79 38Q60 31 41 38Z" fill="#5B6BD6"/><path d="M43 36Q60 29 77 36" stroke="#fff" stroke-width="3" fill="none"/><g class="capt" style="transform-box:view-box;transform-origin:60px 17px"><path d="M58 15Q78 2 96 20L90 24Q76 12 64 20Z" fill="#5B6BD6"/><path d="M70 9l4 5M80 9l2 6" stroke="#8C9BF0" stroke-width="2"/><circle cx="95" cy="23" r="5.5" fill="#fff"/></g>'
const MOON_L = '<path d="M6 -4a9 9 0 1 0 8 12a7 7 0 1 1-8-12z" fill="#FFE08A"/>'
const Z_L =
  '<text class="zz" x="20" y="32" font-size="13" font-weight="800" fill="#C3CBFF">z</text><text class="zz" style="animation-delay:1.5s" x="12" y="22" font-size="9" font-weight="800" fill="#C3CBFF">z</text>'
const STAR =
  '<g transform="translate(-6 4)"><g class="shoot"><path d="M0 0L-22 -9" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".55"/><path d="M0 -4.5l1.3 3.2 3.2 1.3-3.2 1.3-1.3 3.2-1.3-3.2-3.2-1.3 3.2-1.3z" fill="#FFF3B0"/></g></g>'
const PEEK =
  '<g class="peek1"><circle cx="73" cy="74" r="11" fill="#fff"/><g class="starGaze"><circle cx="70" cy="70" r="5.2" fill="#24203A"/><circle cx="71.8" cy="68.2" r="1.8" fill="#fff"/></g></g>'
const HEARTS = [
  [10, 40, 0],
  [104, 36, 0.6],
  [20, 24, 1.2],
  [96, 20, 0.3],
]
  .map(function (p) {
    return (
      '<text class="hrt" style="animation-delay:' +
      p[2] +
      's" x="' +
      p[0] +
      '" y="' +
      p[1] +
      '" font-size="13" fill="#FF7A9A">♥</text>'
    )
  })
  .join('')
export const props = {
  sonne: { outer: 'chill', roof: SPARK, face: GLASSES, front: SUN },
  kalt: { outer: 'shiver', chim: SMOKE3, roof: BEANIE, face: SCARF, front: SNOW },
  regen: { behind: UMB, front: RAIN },
  paket: { outer: 'hopE', front: BOX },
  kaffee: { face: ARM(94, 80, 100, 88, 'cupl', CUP) },
  willkommen: {
    outer: 'bigH',
    face: ARM(26, 80, 10, 60, 'waveL') + ARM(94, 80, 110, 60, 'waveR'),
    front: HEARTS,
  },
  fenster: { face: ARM(26, 80, 10, 66, 'point'), front: WIN, rain: WINDOW_RAIN },
  klopfen: { face: KNOCK },
  lampe: { face: ARM(94, 80, 102, 82, '', TORCH), defs: CLIP('tc1'), front: CONE },
  eis: { outer: 'shiver', roof: ICE, front: TWK },
  decke: { face: BLANKET, front: MOON + Z },
  muetze: { roof: CAP, front: MOON_L + Z_L },
  stern: { face: PEEK, front: MOON + STAR },
}
