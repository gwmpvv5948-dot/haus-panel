// SVG artwork stays static. Its full-size HTML planes carry the animation.
const plane = (name, art) => `<div class="reaction ${name}"><svg aria-hidden="true" viewBox="-10 -10 140 140" fill="#24203A" stroke-linecap="round" stroke-linejoin="round">${art}</svg></div>`
const line = (d, width = 3.8) => `<path d="${d}" fill="none" stroke="#24203A" stroke-width="${width}"/>`
const cheeks = (r) => [34, 86].map(x => `<circle cx="${x}" cy="88" r="${r}" fill="#ff8fa8" opacity=".95"/>`).join('')
const eyes = [47, 73].map(x => `<circle cx="${x}" cy="74" r="11" fill="white"/><circle cx="${x}" cy="74" r="4.4"/><circle cx="${x+1.6}" cy="72" r="1.5" fill="white"/>`).join('')
const faces =
  plane('pinch', cheeks(7) + line('M39 68L54 74 39 80M81 68L66 74 81 80M48 94Q52 88 56 93Q60 88 64 93Q68 88 72 94') +
    '<path fill="#8FD3FF" d="M98 66q-5 9 0 9t0-9"/>') +
  plane('surprise', cheeks(5) + eyes + line('M37 58q10-8 20 0M63 58q10-8 20 0',3) +
    '<ellipse cx="60" cy="94" rx="5.5" ry="6.5"/><ellipse cx="60" cy="98" rx="3.3" ry="2" fill="#FF7A8A"/>') +
  plane('giggle', cheeks(6) + line('M38 77q9-12 18 0M64 77q9-12 18 0') +
    '<path d="M45 89H75Q60 110 45 89"/><ellipse cx="60" cy="97" rx="6" ry="2.7" fill="#FF7A8A"/>') +
  plane('sleepy', eyes + '<path fill="#3c8874" d="M35 62h50v12H35z"/>' + line('M36 74h22M62 74h22M54 94q6-4 12 0',3))
const effects = plane('streaks', '<path d="M-4 50l-7-4M-6 66h-8M-4 82l-7 4M124 50l7-4M126 66h8M124 82l7 4" stroke="white" stroke-width="2.6"/>') +
  plane('stars', [[9,36],[26,13],[104,17],[118,42]].map(([x,y]) =>
    `<path transform="translate(${x} ${y})" fill="#FFE08A" d="M0-6L1.5-1.5 6 0 1.5 1.5 0 6-1.5 1.5-6 0-1.5-1.5Z"/>`).join('')) +
  plane('hmpf', '<text x="0" y="34" fill="#C3CBFF" font-size="12" font-weight="700">hmpf</text>')

function prepare(stage, x, y) {
  const sq = stage.querySelector('.sq')
  if (!sq.querySelector('.dent')) {
    sq.querySelector('.restFace').insertAdjacentHTML('afterend', faces)
    sq.querySelector('.restFace').parentElement.insertAdjacentHTML('beforeend', `<svg class="dentSpace" aria-hidden="true" viewBox="-10 -10 140 140"><defs>
      <clipPath id="houseClip" clipPathUnits="objectBoundingBox"><path style="transform-box:view-box;transform-origin:0 0" transform="scale(.007142857) translate(10 10)" d="M24 58H96V98Q96 106 88 106H32Q24 106 24 98ZM7.5 60L60 15.5L112.5 60Z"/></clipPath>
    </defs></svg><div class="imprint"><div class="reaction dent"></div></div>`)
    stage.insertAdjacentHTML('beforeend', effects + plane('impact','<circle r="14" stroke="white" stroke-width="2" fill="none"/>'))
  }
  // Each HTML layer spans the complete -10 -10 140 140 viewBox.
  stage.style.setProperty('--px', (x + 10) / 1.4 + '%')
  stage.style.setProperty('--py', (y + 10) / 1.4 + '%')
  // A paused hop or lean shifts the silhouette relative to the stationary stage.
  const body = sq.querySelector('.dentSpace')
  const point = new DOMPoint(x, y).matrixTransform(stage.querySelector('svg').getScreenCTM())
    .matrixTransform(body.getScreenCTM().inverse())
  const dent = sq.querySelector('.dent')
  dent.style.setProperty('--px', (point.x + 10) / 1.4 + '%')
  dent.style.setProperty('--py', (point.y + 10) / 1.4 + '%')
  const ring = stage.querySelector('.impact circle')
  ring.setAttribute('cx', x)
  ring.setAttribute('cy', y)
}

export const pressStyle = `
.stage{--sx:1.24;--sy:1.17}
:host([strength=strong]) .stage{--sx:1.32;--sy:1.24}
:host([strength=gentle]) .stage,.stage.alarm,:host([strength]) .stage.alarm{--sx:1.14;--sy:1.1}
.imprint,.reaction{position:absolute;inset:0}
.imprint{clip-path:url(#houseClip)}
.reaction{opacity:0}
.sq,.dent,.impact{transform-box:view-box;transform-origin:var(--px,50%) var(--py,50%)}
.dent{background:radial-gradient(circle closest-side,#0b3a306b,#0b3a3038 62%,#ffffff47 82%,transparent) calc((var(--px) - 12.14286%) / .75714286) calc((var(--py) - 12.14286%) / .75714286)/24.2857% 24.2857% no-repeat}
.stage:is(.down,.up) .layer:not(.sq,.lamp,.beams){animation-play-state:paused!important}
.stage:is(.down,.up) :is(.restFace,.bubble,.drool){opacity:0}
.down .pinch,.up .surprise,.nacht.up .sleepy{opacity:1}
.nacht.down .pinch,.nacht.up .sleepy{opacity:.62}
.nacht.up .surprise{opacity:0}
.down .sq{animation:sqPush .24s both}
.down.hold .sq{animation:sqBreathe 1.1s ease-in-out infinite}
.down .streaks{animation:sqLines .14s .1s both}
.down .impact{animation:sqRing .6s both}
.down .dent{animation:sqDent .24s ease-out both}
.up .dent{animation:sqFade .3s both}
.up .sq{animation:sqPop .78s both}
.up.fein .surprise{animation:sqOh .4s steps(1) both}
.up.fein .giggle{animation:sqAppear .4s steps(1) both}
.up.fein .stars{animation:sqStars .95s .4s both}
.up.hinweis .sq{animation:sqNod .6s both}
.up.nacht .hmpf{animation:sqGrumble 1.2s both}
.up.alarm .sq,.up[data-swipe] .sq{animation:sqQuick .3s both}
.up[data-swipe] :is(.stars,.giggle,.hmpf){animation:none;opacity:0}
@keyframes sqPush{0%{transform:scale(1)}33.33%{transform:scale(.94);animation-timing-function:ease-in}100%{transform:scale(var(--sx),var(--sy))}}
@keyframes sqBreathe{0%,100%{transform:scale(var(--sx),var(--sy))}50%{transform:scale(calc(var(--sx) + .03),calc(var(--sy) + .02))}}
@keyframes sqLines{from{transform:scale(.8);opacity:0}to{transform:scale(1);opacity:.75}}
@keyframes sqRing{from{transform:scale(.4);opacity:.8}to{transform:scale(2.6);opacity:0}}
@keyframes sqDent{from{transform:scale(.3);opacity:0}to{transform:scale(1);opacity:1}}
@keyframes sqFade{from{opacity:1}to{transform:scale(1.25);opacity:0}}
@keyframes sqOh{from{opacity:1}to{opacity:0}}
@keyframes sqAppear{from{opacity:0}to{opacity:1}}
@keyframes sqStars{0%{opacity:0;transform:scale(.65)}26%{opacity:1;transform:scale(1.06)}100%{opacity:0;transform:translateY(-5.714%)}}
@keyframes sqGrumble{0%,100%{opacity:0}25%,70%{opacity:1}100%{transform:translateY(-7.143%)}}
@keyframes sqPop{0%{transform:scale(var(--sx),var(--sy));animation-timing-function:cubic-bezier(.2,1.6,.4,1)}25.64%{transform:scale(.9,.92)}49%{transform:scale(1.07,1.05)}74%{transform:scale(.98,.99)}100%{transform:none}}
@keyframes sqQuick{0%{transform:scale(var(--sx),var(--sy))}66%{transform:scale(.9,.92)}100%{transform:none}}
@keyframes sqNod{0%{transform:scale(var(--sx),var(--sy))}33%{transform:scale(.9,.92)}66%{transform:rotate(4deg)}100%{transform:none}}
.stage[data-still]:is(.down,.up) :is(.sq,.reaction){animation:none;transform:none;opacity:0}
.stage[data-still]:is(.down,.up) .sq,.stage[data-still].down :is(.dent,.pinch),.stage[data-still].up .giggle{opacity:1}
`

let audio
function sound(release) {
  try {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') audio.resume().catch(() => {})
    const t = audio.currentTime, tone = audio.createOscillator(), gain = audio.createGain()
    tone.frequency.setValueAtTime(release ? 240 : 380, t)
    tone.frequency.exponentialRampToValueAtTime(release ? 690 : 95, t + .115)
    gain.gain.setValueAtTime(.0001, t)
    gain.gain.exponentialRampToValueAtTime(.048, t + .014)
    gain.gain.exponentialRampToValueAtTime(.0001, t + .135)
    tone.connect(gain).connect(audio.destination)
    tone.start(t)
    tone.stop(t + .14)
  } catch { /* Optional on embedded browsers without Web Audio. */ }
}

export function bindPress(hut, signal) {
  const button = hut.closest('button')
  if (!button) return
  let stage, pointer, hold, release, finish, swiped = false
  let stroke
  button.addEventListener('pointerdown', e => {
    if (e.isPrimary && e.button === 0 && button.closest('[data-life]')) stroke = e
  }, { signal })
  button.addEventListener('pointerup', e => {
    if (!stroke || stroke.pointerId !== e.pointerId) return
    const dx = Math.abs(stroke.clientX - e.clientX)
    const dy = Math.abs(stroke.clientY - e.clientY)
    stroke = null
    if (dx >= 24 && dx > 1.5 * dy && button.closest('[data-life]')) {
      swiped = true
      hut.dispatchEvent(new CustomEvent('hut-pet', { bubbles: true, composed: true }))
    }
  }, { signal })
  for (const type of ['pointercancel', 'pointerleave'])
    button.addEventListener(type, () => { stroke = null }, { signal })
  function feedback(up) {
    if (hut.hasAttribute('vibration')) {
      if (navigator.vibrate) navigator.vibrate(up ? 5 : 8)
      else hut.dispatchEvent(new CustomEvent('haptic', {
        detail: up ? 'soft' : 'light', bubbles: true, composed: true,
      }))
    }
    if (hut.hasAttribute('sound') && hut.mood !== 'nacht' && !document.hidden) sound(up)
  }
  function reset() {
    clearTimeout(hold)
    clearTimeout(release)
    clearTimeout(finish)
    pointer = null
    if (!stage) return
    stage.classList.remove('down', 'hold', 'up')
    stage.removeAttribute('data-swipe')
    stage = null
    hut.pressing = false
    if (!signal.aborted) hut.schedulePoint()
  }
  function pop() {
    clearTimeout(hold)
    stage.classList.remove('down', 'hold')
    void stage.offsetWidth
    if (swiped && !hut.full) return reset()
    stage.toggleAttribute('data-swipe', swiped)
    stage.classList.add('up')
    if (!swiped) feedback(true)
    const duration = swiped ? 300 : !hut.full ? 600 :
      ({ fein: 1600, nacht: 1200, alarm: 300, hinweis: 600 })[hut.mood]
    finish = setTimeout(reset, duration)
  }
  function end(e) {
    if (!pointer || pointer.pointerId !== e.pointerId) return
    pointer = null
    if (swiped || !hut.full || stage.classList.contains('hold')) pop()
    else release = setTimeout(pop, 160)
  }
  button.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return
    swiped = false
    if (!hut.hasAttribute('squish') || !hut.svg?.matches('.stage')) return
    reset()
    stage = hut.svg
    const svg = stage.querySelector('svg')
    const matrix = svg?.getScreenCTM()
    if (!matrix) return reset()
    const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse())
    pointer = e
    hut.pressing = true
    clearTimeout(hut.pointTimer)
    prepare(stage, Math.min(92, Math.max(28, x)), Math.min(102, Math.max(30, y)))
    stage.toggleAttribute('data-still', !hut.full)
    void stage.offsetWidth
    stage.classList.add('down')
    hold = setTimeout(() => stage.classList.add('hold'), 240)
    feedback(false)
  }, { signal })
  button.addEventListener('pointermove', e => {
    if (!pointer || pointer.pointerId !== e.pointerId) return
    if (Math.hypot(e.clientX - pointer.clientX, e.clientY - pointer.clientY) > 10) {
      swiped = true
      end(e)
    }
  }, { signal })
  for (const type of ['pointerup', 'pointercancel', 'pointerleave', 'lostpointercapture'])
    button.addEventListener(type, end, { signal })
  button.addEventListener('click', e => {
    if (swiped && e.detail) {
      e.preventDefault()
      e.stopPropagation()
    }
  }, { signal, capture: true })
  button.addEventListener('contextmenu', e => {
    if (hut.hasAttribute('squish')) e.preventDefault()
  }, { signal })
  signal.addEventListener('abort', reset, { once: true })
  return reset
}
