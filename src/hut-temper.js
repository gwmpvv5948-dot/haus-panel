import { dizzy } from './hut-dizzy.js'
import { toss } from './hut-toss.js'
import { figure as artwork } from './hut-scenes.js'
import { mountRig } from './hut-rig.js'
import { neutral } from './hut-motion.js'
const key = 'haus.hut.temper.v1'
const hour = 3600000
const clamp = (n, min, max) => Math.max(min, Math.min(max, n))

export function temper(m, action = '', now = Date.now(), gesture) {
  if(m.life?.shared && !m.S.demo){
    const {score,factors,refused}=m.life.shared
    const mood=m.temperState?.upset>now || score<=2?'Verärgert':score<=4?'Mürrisch':
      score<=6?'Gelassen':score<=8?'Fröhlich':'Glücklich'
    return {score,factors,mood,refused:action==='pet' && refused}
  }
  let s = m.temperState
  if (!s && !m.S.demo) {
    try { s = JSON.parse(localStorage.getItem(key)) } catch {}
  }
  s ||= {}
  const date = new Date(now)
  const day = date.toDateString()
  const visits = s.day === day ? s.visits : 0
  const steps = Math.max(0, Math.floor((now - (s.at || now)) / (hour / 2)))
  const old = s.delta || 0
  const delta = Math.sign(old) * Math.max(0, Math.abs(old) - steps)
  const refused = action === 'pet' && s.upset > now && !s.refused
  const lightPush = gesture?.power < .32 && gesture.fromX == null
  const change = refused ? 0 : {pet: 1, push: lightPush ? -1 : -2, press: -1}[action] || 0
  const visit = !m.visited && !globalThis.document?.hidden && now - (s.last || 0) >= hour / 2
  if (!globalThis.document?.hidden) m.visited = true
  const seen = s.seen || s.last
  const visible = !globalThis.document?.hidden
  if (visit && seen && now - seen >= 6 * hour) m.missedAt = now
  const {air, alarms = 0} = m.ambience || {}
  const weekday = date.getDay()
  const weather = m.C?.weather && m.state(m.C.weather)
  const music = (m.hut?.players ?? m.hut?.available ?? []).some(id => {
    if (m.state(id) !== 'playing') return false
    const a = m.attr?.(id) || {}
    return a.source !== 'TV' && !['tvshow','movie','video','channel'].includes(a.media_content_type)
  })
  const factors = {
    Bedürfnisse: clamp(Math.round(((m.life?.joy ?? 60) - 60) / 20), -2, 2),
    Besuche: Math.max(0, (visit ? Math.min(3, visits+1) : visits) - 1),
    Luft: air === 0 ? 1 : air >= 3 ? -2 : air === 2 ? -1 : 0,
    Musik: music ? 1 : 0,
    Wetter: ['sunny','partlycloudy'].includes(weather) ? 1 :
      ['rainy','pouring','lightning-rainy','snowy-rainy'].includes(weather) ? -1 : 0,
    Alarme: -Math.min(3, alarms),
    Montag: weekday === 1 ? -1 : 0,
    Freitag: weekday === 5 ? 1 : 0,
    Wochenende: weekday === 0 || weekday === 6 ? 1 : 0,
  }
  // Apply touches to the displayed score. Capped bonuses must not absorb a shove.
  const raw = Object.values(factors).reduce((a,b)=>a+b,6)
  const base = clamp(raw,1,10)
  const before = clamp(base+delta,1,10)
  const score = clamp(before+change,1,10)
  const applied = score-base
  if(raw!==base) factors.Begrenzung=base-raw
  factors.Berührungen=applied
  if (visit || change || refused || applied !== delta || (visible && now - (seen || 0) >= 60000)) {
    const pushes = {...s.pushes}
    const isoDay = d => d.toLocaleDateString('sv-SE')
    const cutoff = new Date(now)
    cutoff.setDate(date.getDate()-59)
    for (const k of Object.keys(pushes)) if (k < isoDay(cutoff)) delete pushes[k]
    if (action === 'push') pushes[isoDay(date)] = (pushes[isoDay(date)] || 0) + 1
    s = {day, pushes, seen: visible ? now : seen,
      refused: action === 'push' ? false : refused || s.refused,
      upset: action === 'push' ? now + 30000 : action === 'pet' && !refused ? 0 : s.upset, visits: Math.min(3, visits + Number(visit)), last: visit ? now : s.last,
      at: change ? now : (s.at || now) + steps * hour / 2, delta: applied}
    if (!m.S.demo) {
      try { localStorage.setItem(key, JSON.stringify(s)) } catch {}
    }
  }
  m.temperState = s
  const mood = s.upset > now || score <= 2 ? 'Verärgert' : score <= 4 ? 'Mürrisch' : score <= 6 ? 'Gelassen' : score <= 8 ? 'Fröhlich' : 'Glücklich'
  return {score, mood, factors, refused}
}

// A stroke smooths the curls in a wave. Landing leaves them tousled
// for the dizzy phase, then they settle into the current mood.
function moveCurls(root,landing=false) {
  root?.querySelectorAll('.roof-lock').forEach((lock,i)=>{
    const sign=i%2 ? 1 : -1
    const angle=sign*(25+i%3*8)
    const messy=`translate(${sign*2}px, ${-2-i%4}px) rotate(${angle}deg)`
    const frames=landing ? [
      {transform:messy},{transform:`rotate(${-angle*.55}deg)`,offset:.12},
      {transform:messy,offset:.26},{transform:messy,offset:.65},
      {transform:'none'}
    ] : [
      {transform:`rotate(${sign*12}deg)`},
      {transform:`translateY(2px) rotate(${-sign*7}deg)`,offset:.32},
      {transform:'none',offset:.65},{transform:'none'}
    ]
    lock.animate(frames,{duration:landing?1900:580,delay:landing?0:i*24,easing:'ease-in-out'})
  })
}
export function hearts(figure) {
  moveCurls(figure.svg)
  const box = document.createElement('div')
  box.className = 'pet-hearts'
  box.setAttribute('aria-hidden','true')
  figure.shadowRoot.querySelector('.pet-hearts')?.remove()
  figure.shadowRoot.append(box)
  for (const [i,x] of [-26,23,-7,34,-35].entries()) {
    const heart = document.createElement('span')
    heart.textContent = '♥'
    heart.style.cssText = 'position:absolute;left:'+(47+x)+'%;top:32%;color:'+
      ['#ff6599','#ffc2d9','#ff81ad'][i%3]+';font-size:'+(13+i%3*3)+'px'
    box.append(heart)
    heart.animate([
      {opacity:0,transform:'scale(.3)'},
      {opacity:1,transform:'translateY(-12px) scale(1.1)',offset:.22},
      {opacity:.95,transform:'translate('+x*.24+'px,-35px)',offset:.65},
      {opacity:0,transform:'translate('+x*.13+'px,-58px) scale(.72)'}
    ],{duration:1200,delay:i*130,fill:'both'})
  }
  setTimeout(()=>box.remove(),1800)
}

export function touchHut(host, action, gesture) {
  const {score,mood,refused} = temper(host.m, action, Date.now(), gesture)
  // Another device can interact while this figure is still in flight.
  const touch=host.m.life?.shared?.recent
  host.m.missedAt = 0
  const figure = host.$('.hut-life section haus-huettchen') || host.$('.hut haus-huettchen')
  host.m.thought?.clear?.()
  host.m.thought=null
  figure?.endWelcome?.()
  if (refused) {
    if (figure?.full) figure.animate([0,-6,6,-5,4,0].map(x=>({transform:'translateX('+x+'%)'})),{duration:480})
    host.queue()
    host.toast('Noch nicht! Ich bin noch sauer.')
    return false
  }
  clearTimeout(host.temperTimer)
  if (host.m.temperState.upset > Date.now()) {
    host.temperTimer = setTimeout(() => { if (host.isConnected) host.queue() }, 30100)
  }
  figure?.endFall?.()
  figure?.shadowRoot.querySelector('.pet-hearts')?.remove()
  if (action === 'push' && figure) {
    const layer = document.createElement('div')
    layer.className = 'fallen'
    layer.setAttribute('aria-hidden','true')
    layer.innerHTML = artwork('fein','huepfen')
    figure.shadowRoot.append(layer)
    const draw = mountRig(layer)
    draw({...neutral, smile:-100, open:0, leftEye:78, rightEye:78,
      leftBrow:95, rightBrow:95, leftArm:45, rightArm:45, blush:100})
    figure.bounce?.cancel()
    figure.resetPress?.()
    layer.classList.add('tumble')
    const animation=figure.full && toss(figure,layer,gesture)
    let stopDizzy, timer
    const finish=figure.endFall=()=>{
      clearTimeout(timer)
      stopDizzy?.()
      if(animation){
        animation.onfinish=null
        animation.cancel()
      }
      layer.remove()
      figure.endFall=null
    }
    if(animation){
      animation.onfinish=()=>{
        if(figure.endFall!==finish)return
        animation.cancel()
        if(!figure.full || !figure.isConnected || document.hidden)return finish()
        moveCurls(layer,true)
        stopDizzy=dizzy(layer,draw,gesture,finish)
        host.touchThought?.('push',touch)
      }
    } else timer=setTimeout(finish,850)
  } else if (figure?.full) {
    if (action === 'pet') hearts(figure)
    const pose = {press:'scale(1.13,.68)',pet:'translateY(-7%) rotate(-6deg)'}[action]
    figure.animate([{transform:'none'},{transform:pose,offset:.35},{transform:'none'}],
      {duration:650,easing:'ease-in-out'})
  }
  if(action!=='push') host.touchThought?.(action,touch)
  host.toast(mood + ' · ' + score + '/10')
  host.queue()
  return true
}
