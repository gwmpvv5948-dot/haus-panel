import {updateCompletions} from './hut-finished.js'
export const chores={spuelen:'Spülen',waschen:'Wäsche waschen'}
export function applianceDefaults(states){
  const ids=Object.keys(states)
  function find(re,power){
    const hits=ids.filter(id=>{
      const a=states[id]?.attributes||{}
      return /^(binary_sensor|sensor|input_boolean)\./.test(id) && re.test(id+' '+a.friendly_name) &&
        (power ? ['W','kW'].includes(a.unit_of_measurement) :
          /operation_?state|betriebszustand|programmstatus|läuft| status$/i.test(id+' '+a.friendly_name))
    })
    const operation=hits.filter(id=>/operation_?state$/.test(id))
    if(!power && operation.length===1)return operation[0]
    return hits.length===1?hits[0]:''
  }
  return Object.fromEntries(Object.keys(chores).map(k=>{
    const re=k==='spuelen'?/geschirr|spülmaschine|dishwasher|spuelmaschine/i:/waschma|wama|washing_machine/i
    const status=find(re,false)
    return [k,{id:status||find(re,true),power:!status,start:5,delay:120,end:3,stop:300}]
  }))
}

export function sampleMachine(p,s,raw,time){
  const value=Number(raw)
  if(!p.id || raw==null || raw==='' || ['unknown','unavailable'].includes(raw) || (p.power&&!Number.isFinite(value))){
    s.active=false;s.since=null;return
  }
  if(!p.power){
    s.active=/^(run|running|on|läuft|aktiv|washing)$/i.test(String(raw).split('.').pop())
    return
  }
  if(s.active?value>=p.end:value<=p.start){s.since=null;return}
  s.since??=time
  const due=s.since+(s.active?p.stop:p.delay)*1000
  if(time<due)return due
  s.active=!s.active
  s.since=null
}

function watts(row,factor){
  const v=row?.state
  return v!=null && v!=='' && Number.isFinite(+v)?+v*factor:v
}

// Reconstruct the start and brief low-power pauses when opening a previously closed panel.
export function observeMachines(host){
  const m=host.m
  if(!m?.hut || m.S.demo || !m.S.online)return
  const records=m.machines??={}
  for(const key of Object.keys(chores)){
    const p=m.hut[key]
    if(!p?.id || m.hut.disabled.includes(key)){delete records[key];continue}
    const row=host.hass.states[p.id], now=Date.now()
    const factor=row?.attributes?.unit_of_measurement==='kW'?1000:1
    let s=records[key]
    if(s?.config!==p || (p.power && now-s.seen>90000)){
      s=records[key]={config:p,active:false,seen:now}
      if(p.power && row && host.hass.callApi){
        const from=new Date(now-(p.delay+p.stop+300)*1000)
        host.hass.callApi('GET','history/period/'+from.toISOString()+'?filter_entity_id='+encodeURIComponent(p.id)+'&no_attributes')
          .then(([rows])=>{
            if(host.m!==m || records[key]!==s || !rows?.length)return
            const past={active:false}
            let prior
            for(const r of rows){
              const t=Date.parse(r.last_changed||r.last_updated)
              if(!Number.isFinite(t))continue
              if(prior!=null)sampleMachine(p,past,prior,t)
              prior=watts(r,factor)
              sampleMachine(p,past,prior,t)
            }
            sampleMachine(p,past,prior,now)
            if(!s.finished || !past.active || Number(row.state)*factor>p.start)Object.assign(s,past)
            host.queue()
          }).catch(()=>{}) // Continue with observed readings when history is unavailable.
      }
    }
    s.seen=now
    s.due=sampleMachine(p,s,p.power?watts(row,factor):row?.state,now)
  }
  updateCompletions(host)
}

export function choreScene(m,mood,event,now){
  const p=m.hut
  const active=Object.keys(chores).filter(k=>m.machines?.[k]?.active && !p.disabled.includes(k) &&
    (mood==='fein'||(mood==='nacht' && p.dishesAtNight && k==='spuelen')))
  if(!active.length || event.special || event.snow || m.ambience?.critical || !m.S.online){
    m.choreSlot=null
    return ''
  }
  const slot=m.choreSlot??={next:0}
  if(+now<slot.until && !active.includes(slot.scene))slot.next=0
  if(+now>=slot.next){
    slot.scene=active.find(k=>k!==slot.last)||active[0]
    slot.last=slot.scene
    slot.until=+now+9600
    slot.next=+now+(p.choreMinutes||2)*60000
  }
  return +now<slot.until?slot.scene:''
}

export function choreTimer(host){
  clearTimeout(host.applianceTick)
  const {machines,choreSlot}=host.m
  const now=Date.now()
  const due=[...Object.values(machines||{}).map(s=>s.due),choreSlot?.until,choreSlot?.next]
    .filter(t=>t && t>now)
  if(due.length)host.applianceTick=setTimeout(()=>host.queue(),Math.max(1,Math.min(...due)-now+5))
}
