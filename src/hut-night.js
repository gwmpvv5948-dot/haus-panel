export const sleepNames = {
  seite:'Seitenlage von hinten', rotz:'Rotzblase', schafe:'Schäfchen zählen',
  teddy:'Teddy', traum:'Schöner Traum', mond:'Mondschaukel', wandeln:'Schlafwandeln'
}
const seconds = {rotz:3.2,schafe:1.6,teddy:3.6,traum:4,mond:4,wandeln:9,
  muetze:3,decke:3,stern:4,schnarchen:3,traeumen:4,saegen:4,sabbern:3.6,wegnicken:3.2}

export function nightContext(m,now,c,sleepingHome){
  const p=m.hut
  const start=new Date(now)
  const [h,min]=(p.life && m.life?.plan?.start || p.start || '22:00').split(':').map(Number)
  start.setHours(h,min,0,0)
  if(start>now) start.setDate(start.getDate()-1)
  const id=sleepingHome?m.C.homeStatus:p.mode
  const since=Date.parse(m.S.entities?.[id]?.last_changed)
  const began=since<=now && (sleepingHome || m.state(id)==='on' || id?.startsWith('scene.'))?since:+start
  const cold=c.frost
  const base=(p.sleepBase==='muetze'?['muetze','seite']:['seite','muetze'])
    .map(x=>cold && x==='muetze'?'decke':x).find(x=>!p.disabled.includes(x)) || 'schnarchen'
  const moon=p.moon || 'sensor.moon_phase'
  const full=m.state(moon)==='full_moon'
  const changed=Date.parse(m.S.entities?.[moon]?.last_changed)
  const phase=((+now-Date.UTC(2000,0,21,4,40))/86400000)%29.53059
  const near=full || (m.state(moon)==='waning_gibbous' && now-changed<86400000) ||
    (!['new_moon','first_quarter','last_quarter','waxing_crescent','waning_crescent'].includes(m.state(moon)) &&
      Math.min(phase,29.53059-phase)<=2)
  const day=m.life?.diary?.days?.find(d=>d.date===new Date(began-new Date(began).getTimezoneOffset()*60000).toISOString().slice(0,10))
  const event=dreamSignal(m,now,began)
  const dream=p.dayDream===false?'':event || (
    day?.record || day?.solar>=10 || day?.sun || c.sunny?'sun':'')
  return {base,trigger:'',night:{began,cold,moon:near||!!c.clear,min:p.sleepMin||10,max:p.sleepMax||20,
    dream}}
}

export function pickNight(n,base,last,walked,allowed,now=new Date(),rng=Math.random){
  const late=now.getHours()>=2 && now.getHours()<12
  const pool=Object.keys(seconds).filter(s=>s!==base && s!==last && allowed(s) &&
    (s!=='schafe'||now-n.began<1800000) && (s!=='mond'||n.moon) &&
    (s!=='wandeln'||(late&&!walked)) && (s!=='muetze'||!n.cold) &&
    (s!=='sabbern'||late))
  const scene=pool[Math.floor(rng()*pool.length)]
  if(!scene)return
  const cycles=scene==='wandeln'?2:1+Math.floor(rng()*3)
  return {scene,ms:Math.round(seconds[scene]*cycles*1000)}
}

// One timer per visible night. Recheck eligibility at the transition, never per frame.
export function scheduleNight(el,random=Math.random){
  // Wait for the first visible frame. Consume even when alerts or preferences block the draw.
  const opening=el.nightOpening && !el.paused
  if(opening)el.nightOpening=false
  clearTimeout(el.nightTimer)
  const n=el.context?.night
  if(!n || el.mood!=='nacht'||!el.full||el.paused||el.pressing||el.hasAttribute('preview')||
    el.getAttribute('idle')==='off'||!el.isConnected)return
  const key='haus:night:'+n.began
  if(el.nightKey!==key){
    el.nightKey=key
    el.nightHistory={}
    try{const saved=JSON.parse(localStorage.getItem('haus:sleepHistory'))
      if(saved?.key===key)el.nightHistory=saved
    }catch{}
  }
  const inBase=el.current===el.base
  function playRandom(fade){
    const {last,walked}=el.nightHistory
    const pick=pickNight(el.context.night,el.base,last,walked,s=>el.allowed(s),new Date(),random)
    if(!pick)return false
    el.nightHistory={key,last:pick.scene,walked:walked||pick.scene==='wandeln'}
    try{localStorage.setItem('haus:sleepHistory',JSON.stringify(el.nightHistory))}catch{}
    el.show(pick.scene,fade,pick.ms)
    return true
  }
  if(opening && inBase && random()<0.4 && playRandom(false))return
  if(!el.nightDue)el.nightDue=el.time()+60000*(n.min+random()*(n.max-n.min))
  el.nightTimer=setTimeout(()=>{
    el.nightDue=0
    if(!inBase)return el.show(el.base)
    if(!playRandom(true))scheduleNight(el)
  },Math.max(0,el.nightDue-el.time()))
}

export function dreamSignal(m,now,began=now){
  const p=m.hut
  if(p.dayDream===false || (!p.deliverySignal && !p.guestSignal))return ''
  const midnight=new Date(began).setHours(0,0,0,0)
  function signalled(id){
    if(!id)return false
    const entity=m.S.entities?.[id]
    const button=id.startsWith('input_button.')
    const ts=Date.parse(button?entity?.state:entity?.last_changed)
    const key='haus:dream:'+id
    const active=(button || entity?.state==='on') && ts>=midnight && ts<=now
    try{
      if(active)localStorage.setItem(key,String(ts))
      return active || Number(localStorage.getItem(key))>=midnight
    }catch{return active}
  }
  const gift=signalled(p.deliverySignal),visit=signalled(p.guestSignal)
  return gift?'gift':visit?'visit':''
}
