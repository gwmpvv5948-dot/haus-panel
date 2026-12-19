import { figure } from './hut-scenes.js'
import { mountRig } from './hut-rig.js'
import { neutral } from './hut-motion.js'

export function welcome(hut, previous, mood) {
  const { missedAt, joyful } = hut.context
  if (mood === 'nacht' || mood === 'alarm' || document.hidden) {
    hut.endWelcome?.()
    return
  }
  const jump = () => {
    if (!hut.full || !hut.context.joyful || hut.endFall || !hut.isConnected || document.hidden) return
    const frames = ['none','scale(1.09,.86)','translateY(-18%) rotate(5deg)',
      'scale(1.1,.88)','translateY(-12%) rotate(-5deg)','scale(1.04,.95)','none']
    hut.bounce?.cancel()
    hut.bounce = hut.animate(frames.map(transform=>({transform,easing:'ease-in-out'})),{duration:1200})
  }
  if (!missedAt || previous.missedAt === missedAt) {
    if (joyful && !previous.joyful && !hut.endWelcome) jump()
    return
  }
  hut.endWelcome?.()
  const layer = document.createElement('div')
  layer.className = 'fallen visit-window'
  layer.setAttribute('aria-hidden','true')
  layer.innerHTML = figure('fein','huepfen')
  hut.shadowRoot.append(layer)
  const paint = mountRig(layer)
  const look = x => paint({...neutral, gazeX:x, gazeY:-25, smile:-40, open:0, leftEye:85, rightEye:85})
  look(-90)
  const later = (ms, fn) => setTimeout(fn,ms)
  const timers = [
    later(1250,()=>look(90)),
    later(2500,()=>paint({...neutral, rightArm:120, blush:100})),
    later(4000,()=>{ hut.endWelcome?.(); jump() }),
  ]
  hut.endWelcome = () => {
    timers.forEach(clearTimeout)
    layer.remove()
    hut.endWelcome = null
  }
}
