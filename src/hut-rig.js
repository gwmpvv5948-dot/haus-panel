import { solarTransform, tileTransform, curlProjection } from './hut-props.js'
import { motionTempo, moodPose } from './hut-expression.js'
import { neutral, gestures, playMotion } from './hut-motion.js'

// Fit the moving parts to the existing 140-unit artwork. Leave the shell, gradient,
// roof, reflection, chimney and shadow in the original SVG.
export function mountRig(root) {
  const find = (s) => root.querySelector(s)
  const face = find('.restFace svg') || find('[data-plane="restFace"]')
  const shell = find('path[fill="url(#body-fein)"]')
  const body = find('.layer.body') || find('.body')
  const roof = find('.roof')
  const panel = find('.hut-solar')
  const advent = [...roof.querySelectorAll('.advent-wire')].map(group => ({
    group, wire: group.firstElementChild,
    lamps: [...group.querySelectorAll('[data-lamp]')].map(node => {
      const [x,y] = node.dataset.lamp.split(' ').map(Number)
      return {node,x,y}
    }),
  }))
  const tiles = [...roof.querySelectorAll('.roof-tiles > g')].reverse()
  const curls = tiles.map(tile=>tile.firstElementChild)
  const feet = shell.previousElementSibling.children
  const puffs = [...root.querySelectorAll('circle.puff')]
  const sides = [-1, 1]
  const art = sides
    .map((s) => {
      const x = 60 + s * 13
      return `<g><circle cx="${60 + s * 26}" cy="88" r="5" fill="#FF8FA8"/>
      <g><circle cx="${x}" cy="74" r="11" fill="white"/>
      <g><circle cx="${x}" cy="74" r="6.1"/><circle cx="${x + 2.44}" cy="71.56" r="2.074" fill="white"/></g></g>
      <path d="M${x - 8} 75q8 -6 16 0" fill="none" stroke="#24203A" stroke-width="3"/>
      <path fill="none" stroke="#24203A" stroke-width="2.6"/></g>`
    })
    .join('')
  // In the composited renderer restFace is a full-size HTML layer.
  const layer = find('.layer.restFace')
  const mouth = '<path/><ellipse fill="#FF7A8A"/>'
  if (layer)
    layer.innerHTML = `<svg viewBox="-10 -10 140 140" fill="#24203A" stroke-linecap="round">${art + mouth}</svg>`
  else face.innerHTML = art + mouth
  const canvas = layer ? layer.firstElementChild : face
  const [left, right, lip, tongue] = canvas.children
  const armParts = sides.map(() => {
    shell.insertAdjacentHTML(
      'beforebegin',
      '<g data-hut-arm><path fill="none" stroke="#2F9E86" stroke-width="7"/><g><circle r="5" fill="#55CEAD" stroke="#287F6B" stroke-width="1.3"/><path d="M0 -2l3 -4" stroke="#55CEAD" stroke-width="3.5"/></g></g>',
    )
    return shell.previousElementSibling
  })
  function origin(el, x, y) {
    el.style.transformBox = 'view-box'
    el.style.transformOrigin = x + 10 + 'px ' + (y + 10) + 'px'
  }
  function svgOrigin(node) {
    node.style.transformBox='view-box'
    node.style.transformOrigin='0 0'
  }
  // The live stage defaults to fill-box/center. SVG matrices below already
  // include their pivots, so use the SVG coordinate origin in both renderers.
  for(const node of [left,right,lip,tongue,...armParts,...armParts.map(a=>a.lastElementChild)]) svgOrigin(node)
  origin(roof, 60, 54)
  if (!body.classList.contains('layer')) origin(body, 60, 113)
  for (const [i, eye] of [left, right].entries()) {
    origin(eye.children[1], 60 + sides[i] * 13, 74)
    origin(eye.children[1].lastElementChild, 60 + sides[i] * 13, 74)
  }
  // The profile and rear share the original roof, hands, feet and face controls.
  const frontPath=shell.getAttribute('d')
  const chimney=feet[0].parentNode.previousElementSibling
  let locks
  let rotation=0, rear, profile=0, facing=1
  function perspective(angle,tilt) {
    // Fold the second half of a revolution onto the opposite profile.
    const yaw=angle>2?angle-4:angle< -2?angle+4:angle
    const turn=Math.abs(yaw), dir=yaw<0?-1:1
    if(yaw===rotation && turn<=1) return
    const back=Math.max(0,turn-1)
    const side=1-Math.abs(turn-1)
    const front=1-side-back
    const sway=tilt*.92*back
    const w=36-8*side
    shell.setAttribute('d',turn===0 ? frontPath :
      `M${60-w} 58H${60+w}L${60+w+sway} 98q0 8 -8 8h${16-2*w}q-8 0 -8 -8Z`)
    if(!rear){
      shell.insertAdjacentHTML('afterend','<g data-rear><path d="M27 89 Q43 79 60 91 Q77 79 93 89 V97 Q92 109 76 108 Q66 108 60 103 Q54 108 44 108 Q28 109 27 97Z" fill="#56bfa3"/><path d="M34 101Q48 111 60 102Q72 111 86 101M60 102V97" fill="none" stroke="#358c77" stroke-width="2.4" opacity=".65"/></g>')
      rear=shell.nextElementSibling
      svgOrigin(rear)
    }
    rear.setAttribute('transform',`translate(${60+sway-dir*19*side} 0) scale(${back} 1) translate(-60 0)`)
    rear.style.opacity=Math.min(1,back*2)
    if(yaw===rotation) return
    rotation=yaw
    profile=dir*side
    facing=front-back
    shell.dataset.view=turn===0?'front':turn===1?'side':turn===2?'back':'turning'
    const visible=Math.max(0,1-back*2)
    canvas.style.opacity=Math.min(1,visible*5)
    for(const [i,node] of [left,right].entries()){
      const sign=sides[i], near=sign===-dir
      const factor=near ? visible : Math.max(0,1-side*1.7)*visible
      const x=60+sign*13
      const center=60+sign*13*front+dir*(14*side+34*back)
      node.style.opacity=Math.min(1,factor*5)
      node.setAttribute('transform',`matrix(${factor} 0 0 1 ${center-factor*x} 0)`)
    }
    const mouthScale=(1-.45*side)*visible
    for(const node of [lip,tongue])
      node.setAttribute('transform',`matrix(${mouthScale} 0 0 1 ${60+dir*(17*side+34*back)-60*mouthScale} 0)`)
    const cx=60+22*facing-14*profile
    chimney.setAttribute('x',cx-6)
    chimney.setAttribute('y',24-7*side)
    for(const puff of puffs){
      puff.setAttribute('cy',20-8*side)
      puff.setAttribute('cx',cx)
    }
    const y=60-5*side, peak=22+6*side
    roof.firstElementChild.setAttribute('d',`M${14+13*side} ${y}L${60-22*side-3*profile} ${peak}H${60+22*side-3*profile}L${106-13*side} ${y}Z`)
    if(!locks) locks=curls.map(group=>{
      const nodes=[...group.children]
      for(const node of [...nodes]) nodes.push(group.appendChild(node.cloneNode(true)))
      return nodes
    })
    tiles.forEach((tile,row)=>{
      tile.setAttribute('transform',tileTransform(row,profile))
      locks[row].forEach((node,i)=>{
        const [x,width]=curlProjection(row,i,yaw)
        node.setAttribute('transform',`translate(${x} 0) scale(${width} 1)`)
      })
    })
    for (const {group,wire,lamps} of advent) {
      group.style.opacity = Math.min(1,front*4)
      if (!front) continue
      const {a,c,d,e,f} = garlandProjection(profile)
      svgOrigin(wire)
      wire.setAttribute('transform',`matrix(${a} 0 ${c} ${d} ${e} ${f})`)
      // Project each attachment, leaving the hanging bulbs round and vertical.
      for (const {node,x,y} of lamps) {
        const far = (x-60)*profile > 0
        node.style.opacity = far ? Math.max(0, Math.min(1,(front-.23)*5)) : 1
        node.setAttribute('transform',`translate(${(a-1)*x+c*y+e} ${(d-1)*y+f})`)
      }
    }
    panel.setAttribute('transform',solarTransform(facing,profile))
    panel.style.opacity=Math.max(0,Math.min(1,2+6*profile))
    for(const [i,s] of sides.entries()){
      feet[i].setAttribute('cx',60+s*15*facing)
      feet[i].setAttribute('cy',108-s*3*profile)
    }
  }
  // The dance clock already includes the mood-dependent playback rate.
  function bounceCurls(beat,energy=1) {
    curls.forEach((row,i)=>{
      if(beat==null) return row.removeAttribute('transform')
      const phase=beat*Math.PI-i*.48
      const lift=energy*(1-Math.cos(phase))
      row.setAttribute('transform',`translate(${energy*Math.sin(phase)} ${-lift}) rotate(${energy*2.5*Math.sin(phase)})`)
    })
  }
  let prev = {}
  function draw(p) {
    perspective(({front:0,side:1,back:2})[draw.view] ?? draw.turn ?? 0,p.tilt)
    const scale = p.pupil / 100
    const reach = Math.min(4, 10.8 - 6.1 * scale) / Math.max(100, Math.hypot(p.gazeX, p.gazeY))
    for (const [i, s] of sides.entries()) {
      const k = i ? 'right' : 'left'
      const [cheek, eye, lid, brow] = (i ? right : left).children
      const x = 60 + s * 13,
        opening = p[k + 'Eye'] / 100,
        b = p[k + 'Brow'] / 100
      cheek.style.opacity = p.blush / 100
      eye.style.transform = 'scaleY(' + opening + ')'
      eye.lastElementChild.style.transform = `translate(${p.gazeX * reach}px,${p.gazeY * reach}px) scale(${scale})`
      lid.style.opacity = Math.max(0, 1 - opening * 5)
      brow.style.opacity = Math.min(1, Math.abs(b) * 4)
      brow.setAttribute(
        'd',
        `M${x - 8} ${60 - 4 * b + 2 * s * b}q8 ${-4 - Math.abs(b) * 2} 16 ${-4 * s * b}`,
      )
      const angle = p[k + 'Arm'],
        bend = p[k + 'Elbow'],
        hand = p[k + 'Hand']
      const forward = Math.abs(profile)>.04 ? s*profile<0 : angle+bend>=155 && facing>0
      if (forward !== prev[k+'Forward'] || profile !== prev.profile || facing !== prev.facing || angle !== prev[k + 'Arm'] || bend !== prev[k + 'Elbow'] || hand !== prev[k + 'Hand']) {
        const a = (angle * Math.PI) / 180,
          e = a + (bend * Math.PI) / 180
        const shoulder=60+s*34*facing
        const reachX=s*facing-.8*profile
        const ex = shoulder + reachX*12*Math.sin(a),
          ey = 81 + 12 * Math.cos(a)
        const hx = ex + reachX * 11 * Math.sin(e),
          hy = ey + 11 * Math.cos(e)
        const arm = armParts[i]
        // Folded forearms pass in front of the house instead of disappearing behind it.
        if (forward !== prev[k+'Forward']) {
          if (forward) shell.parentNode.append(arm)
          else shell.before(arm)
        }
        arm.style.opacity = Math.min(1, angle / 22)*Math.min(1,1-s*profile)
        arm.firstElementChild.setAttribute('d', `M${shoulder} 81L${ex} ${ey}L${hx} ${hy}`)
        // Keep the palm centred on the wrist in SVG coordinates, including when mirrored.
        arm.lastElementChild.setAttribute('transform', `translate(${hx} ${hy}) rotate(${s * hand}) scale(${s} 1)`)
      }
      feet[i].style.transform = `translateY(${-Math.max(0, p.feet * s)}px)`
    }
    if (p.smile !== prev.smile || p.open !== prev.open || p.width !== prev.width) {
      const w = (13 * p.width) / 100,
        curve = (5 * p.smile) / 100,
        gap = p.open / 7
      const y = 94 - curve,
        top = 94 + curve - gap,
        bottom = 94 + curve + gap
      lip.setAttribute('d', `M${60 - w} ${y}Q60 ${top} ${60 + w} ${y}Q60 ${bottom} ${60 - w} ${y}Z`)
      lip.setAttribute('stroke', '#24203A')
      lip.setAttribute('stroke-width', Math.max(0, 3 - gap * 0.4))
      tongue.setAttribute('cx', 60)
      tongue.setAttribute('cy', 94 + gap * 0.2)
      tongue.setAttribute('rx', w * 0.385)
      tongue.setAttribute('ry', gap * 0.26)
      tongue.style.opacity = Math.min(1, gap / 5)
    }
    roof.style.transform = `rotate(${p.roof}deg)`
    body.style.rotate = p.tilt + 'deg'
    body.style.scale = 1 - p.stretch / 180 + ' ' + (1 + p.stretch / 100)
    body.style.translate = `0 ${-p.lift / 1.4}%`
    for (const puff of puffs) puff.setAttribute('fill-opacity', p.smoke / 100)
    // The studio mutates one pose throughout a drag. Compare against the last painted values.
    prev = { ...p, profile, facing,
      leftForward:Math.abs(profile)>.04 ? profile>0 : p.leftArm+p.leftElbow>=155 && facing>0,
      rightForward:Math.abs(profile)>.04 ? profile<0 : p.rightArm+p.rightElbow>=155 && facing>0 }
  }
  draw.bounceCurls=bounceCurls
  draw(neutral)
  return draw
}

// Work only during gestures. Between them CSS carries breathing and smoke.
export function animateIdle(hut) {
  const draw = mountRig(hut.svg)
  let timer,
    cancel,
    current = neutral,
    running = false,
    sequence = 0
  const tempo = () => motionTempo(hut.context.motionScore)
  const paint = (p) => {
    current = p
    draw(hut.context.motionScore <= 4 ? moodPose(p,hut.context.motionScore) : p)
  }
  const enabled = () => hut.full && !hut.paused && hut.mood === 'fein' && hut.context.life
  function stop() {
    running = false
    clearTimeout(timer)
    cancel?.()
  }
  function schedule() {
    if (!enabled()) return stop()
    const sleepy = hut.context.life.energy < 30
    timer = setTimeout(next, (sleepy ? 2800 : 1400) + (hut.context.life.traits?.cozy || 0) * 13 + Math.random() * 2450)
  }
  function next() {
    if (!enabled()) return stop()
    if (hut.pressing) return schedule()
    const { energy, interest, mood } = hut.context.life
    const traits = hut.context.life.traits || {}
    const base = { ...neutral, blush: 80 + (traits.cuddly || 0) / 5 }
    if (energy < 30) Object.assign(base, { leftEye: 68, rightEye: 68, open: 12 })
    if (mood === 'Unbehaglich') Object.assign(base, { smile: -45, open: 0 })
    if (mood === 'Glücklich') Object.assign(base, { blush: 100, tilt: 3 })
    const score = mood === 'Verärgert' ? 2 : hut.context.life.score
    if (score) Object.assign(base, {smile: Math.min(100,(score-5)*24), open: Math.max(0,(score-5)*14),
      leftBrow: score <= 4 ? 85 : 0, rightBrow: score <= 4 ? 85 : 0})
    const sign = Math.random() < 0.5 ? -1 : 1
    let frames
    sequence++
    if (sequence === 1 && hut.hasAttribute('preview-idle')) {
      const name =
        energy < 30
          ? 'Gähnen'
          : mood === 'Glücklich'
            ? 'Winken'
            : mood === 'Verspielt'
              ? 'Trippeln'
              : 'Staunen'
      frames = [...gestures[name], { ms: 360, pose: base }]
    } else if (sequence % 2) {
      frames = [
        { ms: 100, pose: { ...base, leftEye: 0, rightEye: 0 } },
        { ms: 155, pose: base },
      ]
    } else if (sequence % 6 === 0 && !(score <= 4) && hut.getAttribute('idle') !== 'off') {
      const gesture =
        energy < 30
          ? 'Gähnen'
          : mood === 'Glücklich' || Math.random() < 0.45 + ((traits.cuddly || 0) - (traits.playful || 0)) / 300
            ? 'Winken'
            : 'Trippeln'
      frames = [...gestures[gesture], { ms: 360, pose: base }]
    } else {
      const look = {
        ...base,
        gazeX: sign * (interest < 35 ? 95 : 72 + (traits.curious || 0) / 5),
        gazeY: Math.random() * 110 - 75,
        tilt: sign * 3,
        lift: energy >= 30 && mood !== 'Unbehaglich' ? (traits.sunny || 0) / 20 : 0,
        roof: sign * 1.5,
        open: 16,
        [sign < 0 ? 'leftBrow' : 'rightBrow']: 45,
      }
      frames = [
        { ms: 310, pose: look },
        { ms: 780, pose: { ...look, gazeY: look.gazeY + 12 } },
        { ms: 490, pose: base },
      ]
    }
    cancel = playMotion(paint, { frames }, current, schedule, tempo)
  }
  function sync() {
    if (!enabled()) return stop()
    paint(current)
    if (running) return
    running = true
    schedule()
  }
  sync()
  function look(x, y) {
    if (!enabled() || hut.pressing || !Number.isFinite(x + y)) return
    clearTimeout(timer)
    cancel?.()
    const gaze = (n) => Math.max(-100, Math.min(100, (n - 0.5) * 200))
    const pose = { ...neutral, gazeX: gaze(x), gazeY: gaze(y), tilt: gaze(x) * 0.04 }
    cancel = playMotion(
      paint,
      {
        frames: [
          { ms: 240, pose },
          { ms: 640, pose },
          { ms: 360, pose: neutral },
        ],
      },
      current,
      schedule,
      tempo,
    )
  }
  return { sync, stop, look }
}

// Map the front gable's peak and eaves to the same vertices as the moving roof.
export function garlandProjection(profile) {
  const side = Math.abs(profile)
  const a = 1-side, d = 1-11*side/38
  const peakX = 22*profile-3*side
  const c = (33*profile-peakX)/38
  return {a,c,d,e:60*side+peakX-22*c,f:6*side+22*(1-d)}
}
