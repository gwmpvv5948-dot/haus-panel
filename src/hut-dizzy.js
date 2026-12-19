import { neutral } from './hut-motion.js'

const tau = Math.PI * 2
export const dizzyDuration = 2000

// Keep the landing pose and its single SVG. Only the pupils and halo change.
export function dizzy(layer, draw, gesture, done) {
  const power = gesture?.power ?? .57
  const duration = dizzyDuration
  const direction = gesture?.x < 0 ? -1 : 1
  const svg = layer.querySelector('svg')
  layer.classList.add('dizzy')
  draw({...neutral, smile:-8, width:48, open:57, leftArm:34, rightArm:34, smoke:0})
  const eyes = [...svg.querySelectorAll('[data-plane="restFace"] > g > g > g')]
  for (const eye of eyes) {
    const x = eye.firstElementChild.getAttribute('cx')
    eye.style.removeProperty('transform')
    eye.style.removeProperty('transform-origin')
    eye.innerHTML = `<path class="swirl" transform="translate(${x} 74)" fill="none" stroke="#282141" stroke-width="2.3" d="M0 0c-2 -2 -4 2 -1 3c5 2 7 -6 1 -7c-8 -2 -10 10 -1 11c6 1 11 -5 8 -11"/>`
  }
  svg.insertAdjacentHTML('beforeend', `<g class="halo">
    <ellipse cx="60" cy="7" rx="36" ry="7" fill="none" stroke="#fff1aa" stroke-width="1.3" opacity=".6"/>
    ${Array.from({length:power>.65?5:3},()=>'<path fill="#ffda54" stroke="#fff2b0" stroke-width="1.1" d="M0 -6.5 2 -2 6.5 -1.6 3 1.5 4 6 0 3.6 -4 6 -3 1.5 -6.5 -1.6 -2 -2Z"/>').join('')}
  </g>`)
  const halo = svg.querySelector('.halo')
  const stars = [...halo.querySelectorAll('path')]
  const start = performance.now()
  let frame
  const deadline=setTimeout(done,duration)
  function move(now) {
    const t = Math.min(1,(now-start)/duration)
    const phase = direction*tau*(now-start)/1000*(.78+.38*power)*(1-.32*t)
    const fade = Math.min(1, t*15, (1-t)*7)
    halo.style.opacity=fade
    for (const [i,star] of stars.entries()) {
      const a = phase + tau*i/stars.length
      const depth = Math.sin(a)
      star.setAttribute('transform',`translate(${60+36*Math.cos(a)} ${7+7*depth}) rotate(${a*95}) scale(${.91+.22*depth})`)
      star.style.opacity=.84+.16*depth
    }
    eyes.forEach((eye,i)=>eye.firstElementChild.setAttribute('transform',`translate(${i?73:47} 74) rotate(${(i?1:-1)*phase*96})`))
    layer.style.transform=`rotate(${Math.sin(phase*1.35)*(3+power*5)*fade*(1-.65*t)}deg)`
    if (t<1) frame=requestAnimationFrame(move)
    else done()
  }
  move(start)
  return ()=>{clearTimeout(deadline);cancelAnimationFrame(frame)}
}
