const series = {
  solar: ['Solar', ['Erzeugung', '#ffcf68']],
  house: ['Haus', ['Verbrauch', '#89caff']],
  battery: ['Akku', ['Geladen', '#62e4bc'], ['Entladen', '#b6a5ff']],
  grid: ['Netz', ['Bezug', '#89caff'], ['Einspeisung', '#ffcf68']],
}

const calendar = zone => new Intl.DateTimeFormat('sv-SE', {timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'})

// Use complete HA calendar days, including 23/25-hour days. Never turn
// missing meter readings into zero production or consumption.
export function energyDays(rows, groups, soc, zone, now = Date.now()){
  const dates=calendar(zone)
  const today=Date.parse(dates.format(now)+'T00:00:00Z')
  const index=new Map()
  for(const [id,records] of Object.entries(rows)){
    const days=new Map()
    for(const row of records){
      const start=new Date(row.start)
      if(Number.isFinite(+start))days.set(dates.format(start),row)
    }
    index.set(id,days)
  }
  return Array.from({length:7},(_,i)=>{
    const date=new Date(today-(i+1)*86400000)
    const key=date.toISOString().slice(0,10)
    const get=id=>index.get(id)?.get(key)
    const sum=ids=>{
      if(!ids?.length)return NaN
      const values=ids.map(id=>get(id)?.change)
      return values.every(n=>Number.isFinite(n)&&n>=0)?values.reduce((a,b)=>a+b,0):NaN
    }
    const [solar,out,net,charge,discharge]=groups.map(sum)
    const use=solar+net-out
    const level=get(soc)
    const range=Number.isFinite(level?.min) && Number.isFinite(level.max) &&
      level.min>=0 && level.min<=level.max && level.max<=100 ? [level.min,level.max] : null
    return {key,solar:[solar],house:[use>=0?use:NaN],grid:[net,out],battery:[charge,discharge],range}
  })
}

export async function loadEnergyDays(host){
  const {C,S}=host.m
  const zone=host.hass?.config?.time_zone
  const day=calendar(zone).format(Date.now())
  if(S.energyHistory?.day===day && !S.energyHistory.error)return
  const history=S.energyHistory={day}
  const groups=[...(C.meterGroups||[]),...(C.batteryMeters||[])]
  const ids=[...new Set(groups.flat())]
  const soc=C.battery
  if(S.demo || !S.online || (!ids.length && !soc)){
    history.error=S.demo?'Im Demo-Modus gibt es keine Zählerhistorie.':'Keine Verbindung oder keine Zähler verfügbar.'
    return
  }
  const query=(statistic_ids,types,options={})=>host.hass.callWS({
    type:'recorder/statistics_during_period',statistic_ids,types,period:'day',
    start_time:new Date(Date.now()-9*86400000).toISOString(),...options
  })
  try{
    // One installation has a reset spike in the lifetime PV counter.
    // Use the corresponding inverter day meter for the roof only.
    const inverter='sensor.inverter_tagesertrag'
    const roof='sensor.energy_pv'
    const alternate=groups[0]?.includes(roof) && host.hass.states?.[inverter]?.attributes?.unit_of_measurement==='kWh'
    if(alternate && !ids.includes(inverter))ids.push(inverter)
    const [energy,levels]=await Promise.all([
      ids.length ? query(ids,['change'],{units:{energy:'kWh'}}) : {},
      soc ? query([soc],['min','max']).catch(()=>({})) : {}
    ])
    if(alternate && energy[inverter]?.some(r=>Number.isFinite(r.change))){
      groups[0]=[...new Set(groups[0].map(id=>id===roof?inverter:id))]
      history.inverter=true
    }
    history.days=energyDays({...energy,...levels},groups,soc,zone)
  }catch{
    history.error='Die Tageswerte konnten nicht geladen werden.'
  }
  if(host.m?.S===S && S.energyHistory===history && host.detail?.[0]==='energyDays')host.queue()
}

export function energySheet({S,fmt},id){
  if(!Object.hasOwn(series,id))return ''
  const [title,...metrics]=series[id]
  const {days,error,inverter}=S.energyHistory||{}
  const shell=body=>`<div class="ar energy-week" data-key="energy-${id}"><header><div><h2 id="heading">${title}</h2><small>Letzte 7 abgeschlossene Tage</small></div><button class="ar-close" data-action="close" aria-label="Schließen">×</button></header><div class="ar-body">${body}</div></div>`
  if(!days)return shell(error?`<p>${error}</p>${S.demo?'':`<button class="ar-menu" data-action="energyDays:${id}">Erneut versuchen</button>`}`:'<p role="status">Tageswerte werden geladen …</p>')
  const label=new Intl.DateTimeFormat('de-DE',{timeZone:'UTC',weekday:'short',day:'2-digit',month:'2-digit'})
  const values=metrics.map((_,i)=>days.map(d=>d[id][i]).filter(Number.isFinite))
  const max=Math.max(.001,...values.flat())
  const showRange=id==='battery' && days.some(d=>d.range)
  if(!values.flat().length && !showRange)return shell('<p>Für diese Tage liegen keine Messwerte vor.</p>')
  const summary=metrics.map(([name,color],i)=>{
    const v=values[i], sum=v.reduce((a,b)=>a+b,0)
    return `<div style="--ink:${color}"><b>${name}</b><strong>${fmt(v.length?sum:NaN,1)} <em>kWh</em></strong><small>Ø ${fmt(sum/v.length,2,'kWh')} pro Tag</small>${v.length!==7?`<small>${v.length} von 7 Tagen</small>`:''}</div>`
  }).join('')
  const chart=days.map(d=>`<div class="ew-day"><div>${label.format(new Date(d.key))}${showRange?`<small>${d.range?d.range.map(n=>fmt(n)).join('–')+' %':'–'}</small>`:''}</div><div>${metrics.map(([name,color],i)=>{
    const n=d[id][i]
    return `<div class="ew-value" style="--ink:${color}" aria-label="${name} ${fmt(n,2,'kWh')}"><span><span style="width:${Number.isFinite(n)?100*n/max:0}%"></span></span><b>${fmt(n,2)}</b></div>`
  }).join('')}</div></div>`).join('')
  return shell(`<div class="ew-summary">${summary}</div><div class="ew-heading"><b>${showRange?'Tag · Ladestand':'Tageswerte'}</b><b>kWh</b></div>${chart}<footer>${showRange?'Ladestand als tägliches Minimum und Maximum. ':''}${id==='house'?'Wie in der Jahresbilanz aus Erzeugung und Bezug abzüglich Einspeisung berechnet. ':''}${inverter && ['solar','house'].includes(id)?'Dachertrag vom Tageszähler des Wechselrichters. ':''}${values.some(v=>v.length<7)?'Fehlende Werte sind mit – markiert.':''}</footer>`)
}
