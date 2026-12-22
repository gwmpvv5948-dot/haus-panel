import { figure } from './hut-scenes.js'
import { mountRig } from './hut-rig.js'
import { neutral } from './hut-motion.js'
import { flick } from './hut-toss.js'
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

export function slowPull(dx,up,elapsed){
  return up>=8 && up>Math.abs(dx) && Math.hypot(dx,up)<.3*elapsed
}
export function bindPress(hut, signal) {
  const button = hut.closest('button')
  if (!button) return
  let stage, pointer, hold, release, finish, swiped = false
  let stroke, decision, grabTimer, grabbed, frame
  let roofStart, pull, spring
  function endPull(){
    roofStart=null
    if(!pull)return
    clearTimeout(spring)
    const {node,previous}=pull
    pull=null
    hut.pressing=false
    if(!signal.aborted && hut.svg===node)hut.show(hut.trigger || previous,false)
  }
  hut.cancelPull=endPull
  signal.addEventListener('abort',endPull,{once:true})
  const capture={capture:true,signal}
  button.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0)return
    endPull()
    if(!hut.full || hut.mood!=='fein' || hut.context.quiet || hut.context.notice ||
       !hut.allowed('langziehen') || hut.context.special || hut.context.chore || hut.endFall)return
    const matrix=hut.svg?.querySelector('svg')?.getScreenCTM()
    if(!matrix)return
    const {x,y}=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse())
    if(y<16+Math.abs(x-60)*.82 || y>63 || Math.abs(x-60)>50)return
    roofStart=e
    if(e.isTrusted)button.setPointerCapture(e.pointerId)
  },capture)
  button.addEventListener('pointermove',e=>{
    if(!roofStart || e.pointerId!==roofStart.pointerId)return
    const dy=roofStart.clientY-e.clientY, dx=e.clientX-roofStart.clientX
    if(!pull){
      if(Math.hypot(dx,dy)<8)return
      if(!slowPull(dx,dy,e.timeStamp-roofStart.timeStamp)){
        roofStart=null
        return
      }
      swiped=true
      cancelStroke()
      reset()
      const previous=hut.current
      hut.pressing=true
      hut.show('langziehen',false)
      const node=hut.svg
      node.classList.add('pulling')
      const body=node.querySelector('.layer.ctlangziehen')
      body.style.animation='none'
      node.querySelector('.layer.ctTouch').style.animation='none'
      pull={previous,node,body}
    }
    const t=Math.max(0,Math.min(1,dy/40))*(hut.context.soft?.5:1)
    pull.body.style.transform='scale('+(1-.2*t)+','+(1+.42*t)+')'
  },capture)
  button.addEventListener('pointerup',e=>{
    if(roofStart?.pointerId!==e.pointerId)return
    roofStart=null
    if(!pull)return
    const {node,body}=pull
    node.classList.remove('pulling')
    node.classList.add('rebound')
    for(const a of node.getAnimations({subtree:true}))a.currentTime=1550
    const bounce=hut.context.soft?['1.07,.85','.97,1.06','1.02,.98']:['1.14,.7','.94,1.12','1.04,.96']
    body.animate([body.style.transform,...bounce.map(s=>'scale('+s+')'),'scale(1)'].map(transform=>({transform,easing:'ease-in-out'})),{duration:800,fill:'forwards'})
    spring=setTimeout(endPull,1050)
  },capture)
  for(const type of ['pointercancel','lostpointercapture'])button.addEventListener(type,e=>{
    if(roofStart?.pointerId===e.pointerId)endPull()
  },capture)
  function grab() {
    if (!stroke || grabbed || stroke.distance>=12 || Number.isFinite(stroke.lastPet) ||
        !button.closest('[data-touch]') || !hut.closest('.hut') || !hut.full ||
        hut.paused || hut.mood==='alarm' || hut.mood==='nacht') return
    hut.endFall?.()
    hut.endThought?.()
    hut.endWelcome?.()
    grabbed=document.createElement('div')
    grabbed.className='fallen grabbed'
    grabbed.setAttribute('aria-hidden','true')
    grabbed.innerHTML=figure('fein','huepfen')
    hut.shadowRoot.append(grabbed)
    const draw=mountRig(grabbed)
    const at=performance.now()
    function kick(now) {
      if (!hut.full || hut.paused || !button.closest('[data-touch]') ||
          hut.mood==='alarm' || hut.mood==='nacht') return cancelStroke()
      const t=(now-at)/1000
      const wave=Math.sin(23*t+.45*Math.sin(9*t))
      const feet=Math.cos(29*t)
      draw({...neutral,pupil:54,gazeY:-64,gazeX:36*Math.sin(11*t),
        leftBrow:100,rightBrow:100,smile:0,width:43,open:94+6*feet,
        leftArm:93+53*wave,rightArm:93-53*wave,
        leftElbow:27+21*feet,rightElbow:27-21*feet,
        leftHand:45*feet,rightHand:-45*feet,feet:6*feet,
        tilt:5*wave,roof:-4*wave,lift:4+2*feet,stretch:3+2*wave})
      frame=requestAnimationFrame(kick)
    }
    kick(at)
  }
  function cancelStroke() {
    if(stroke?.drag) hut.style.removeProperty('translate')
    clearTimeout(grabTimer)
    if(grabbed) cancelAnimationFrame(frame)
    grabbed?.remove()
    grabbed=null
    clearTimeout(decision)
    stroke = null
  }
  function react(action, gesture) {
    if (!button.closest('[data-touch]')) return cancelStroke()
    swiped = true
    hut.dispatchEvent(new CustomEvent('hut-pet', { detail: {action,gesture}, bubbles: true, composed: true }))
  }
  function petAlongPath() {
    if (!stroke || stroke.drag || stroke.distance < 20) return
    const now = performance.now()
    if (now - stroke.lastFeedback < 1450) return
    stroke.distance = 0
    stroke.lastFeedback = now
    if (now - stroke.lastPet >= 15000) {
      stroke.lastPet = now
      react('hutPet')
    } else if (button.closest('[data-touch]')) {
      hut.dispatchEvent(new CustomEvent('hut-stroking', { bubbles:true, composed:true }))
    }
  }
  button.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0 || !button.closest('[data-touch]')) return
    cancelStroke()
    stroke = {start:e, last:e, distance:0, lastPet:-Infinity, lastFeedback:-Infinity}
    if (button.hasPointerCapture?.(e.pointerId) === false && e.isTrusted)
      button.setPointerCapture(e.pointerId)
    // Reserve the first instant for a quick flick, then respond without waiting for lift.
    decision = setTimeout(petAlongPath, 240)
    grabTimer=setTimeout(grab,400)
  }, { signal })
  function track(e) {
    if (!stroke || stroke.start.pointerId !== e.pointerId) return
    if (!button.closest('[data-touch]')) return cancelStroke()
    const {last,start} = stroke
    const elapsed=e.timeStamp-start.timeStamp
    const dx=e.clientX-start.clientX, dy=e.clientY-start.clientY
    if(!stroke.drag && elapsed>=400 && stroke.distance<12 && Math.hypot(dx,dy)>=12 &&
        hut.full && hut.closest('.hut') && hut.mood!=='alarm' && hut.mood!=='nacht'){
      grab()
      if(!grabbed) return cancelStroke()
      const box=hut.closest('.hut').getBoundingClientRect()
      const rect=hut.getBoundingClientRect()
      const r=box.width/2
      if(r) stroke.drag={r,limit:r-Math.min(.78*r,rect.width*.48),cy:rect.top+rect.height/2-box.top-box.height/2,
        samples:[{clientX:last.clientX,clientY:last.clientY,timeStamp:Math.max(last.timeStamp,e.timeStamp-65)}]}
    }
    if(stroke.drag){
      swiped=true
      const d=stroke.drag
      const k=Math.min(1,d.limit/Math.hypot(dx,dy+d.cy))
      d.x=dx*k
      d.y=(dy+d.cy)*k-d.cy
      hut.style.translate=d.x+'px '+d.y+'px'
      const samples=d.samples
      samples.push(e)
      while(samples.length>2 && e.timeStamp-samples[0].timeStamp>110) samples.shift()
      stroke.last=e
      return
    }
    if(grabbed) return
    const step = Math.hypot(e.clientX-last.clientX, e.clientY-last.clientY)
    if (step >= 3) {
      stroke.distance += step
      stroke.last = e
    }
    if (stroke.distance >= 20) swiped = true
    if (e.timeStamp - start.timeStamp >= 230) petAlongPath()
  }
  button.addEventListener('pointermove', track, { signal })
  button.addEventListener('pointerup', e => {
    if (!stroke || stroke.start.pointerId !== e.pointerId) return
    track(e)
    if (!stroke) return
    if(stroke.drag){
      const {x,y,r,samples}=stroke.drag
      const first=samples[0]
      const dx=e.clientX-first.clientX, dy=e.clientY-first.clientY
      const len=Math.hypot(dx,dy)
      const speed=len/Math.max(32,e.timeStamp-first.timeStamp)
      cancelStroke()
      if(speed>=.22 && len>=9){
        react('hutPush',{x:dx/len,y:dy/len,power:Math.min(1,speed/1.6),fromX:x/r,fromY:y/r})
      }else hut.animate([{translate:x+'px '+y+'px'},{translate:'0px 0px'}],{duration:240,easing:'ease-out'})
      return
    }
    const {start,distance,lastPet} = stroke
    const dx = e.clientX - start.clientX
    const dy = e.clientY - start.clientY
    const ms = e.timeStamp - start.timeStamp
    if(grabbed) swiped=true
    cancelStroke()
    if (Number.isFinite(lastPet)) return
    const gesture = flick(dx,dy,ms,distance)
    if (gesture) react('hutPush',gesture)
    else if (distance >= 20) react('hutPet')
    else if (ms >= 1000 && distance < 12) react('hutPress')
  }, { signal })
  for (const type of ['pointercancel', 'pointerleave', 'lostpointercapture'])
    button.addEventListener(type, e => {
      if (stroke?.start.pointerId === e.pointerId) cancelStroke()
    }, { signal })
  signal.addEventListener('abort',cancelStroke,{once:true})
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
    if(!signal.aborted && hut.mood==='nacht' && hut.context.night && hut.current==='schnarchen' && hut.base!==hut.current)hut.show(hut.base,false)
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
    if (!hut.hasAttribute('squish'))return
    reset()
    if(hut.mood==='nacht' && hut.context.night)hut.show('schnarchen',false)
    if(!hut.svg?.matches('.stage'))return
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
      swiped = hut.mood!=='nacht'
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
    if (hut.hasAttribute('squish') || button.hasAttribute('data-touch')) e.preventDefault()
  }, { signal })
  signal.addEventListener('abort', reset, { once: true })
  return () => { endPull(); cancelStroke(); reset() }
}

export function previewPress(stage){
  prepare(stage,60,62)
  stage.classList.add('down')
  const release=setTimeout(()=>{
    stage.classList.remove('down')
    stage.classList.add('up')
  },560)
  const finish=setTimeout(()=>stage.classList.remove('up'),2200)
  return ()=>{
    clearTimeout(release)
    clearTimeout(finish)
    stage.classList.remove('down','up')
  }
}
