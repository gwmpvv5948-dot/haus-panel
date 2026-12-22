import test from 'node:test'
import assert from 'node:assert/strict'
import {pvIds,pvDays,pvView} from '../src/pv.js'

const now = new Date('2026-12-21T23:15:00+01:00')
const zone = 'Europe/Berlin'
const ids = pvIds({entities:{forecast_day:'sensor.pv_prognose_heute'},
  source_entities:{display:{forecast_day_2:'sensor.tomorrow'}}})
const entity = id => ({state:'3',attributes:{
  unit_of_measurement:'Wh',estimate:8100,estimate10:3000,
  detailedForecast:[{period_start:'2026-12-21T23:00:00+01:00',pv_estimate:2},
    {period_start:'2026-12-21T23:30:00+01:00',pv_estimate:1}]}})
test('PV uses configured IDs, combined estimate and local dates',()=>{
  assert.equal(ids[1],'sensor.tomorrow')
  assert.equal(ids[6],'sensor.pv_prognose_tag_7')
  const days=pvDays(ids,entity,zone,+now)
  assert.equal(days[0].total,8.1)
  assert.equal(days[0].low,3)
  assert.equal(days[0].slots.size,2)
  assert.equal(days[1].total,undefined)
  assert.equal(pvDays(ids,entity,zone,+now+3600000)[0].slots.size,0)
})
test('PV excludes unavailable data and counts only the remaining fraction',()=>{
  const model={C:{pvIds:ids},S:{},entity,fmt:(n,d,u)=>n?.toFixed(d)+' '+u}
  assert.match(pvView(model,now),/Noch erwartet · 1.0 kWh/)
  model.S.pvDate='2026-12-22'
  assert.match(pvView(model,now),/Keine Tagesprognose/)
  assert.doesNotMatch(pvView(model,now),/Noch erwartet/)
  assert.equal(pvDays(ids,()=>({...entity(),state:'unavailable'}),zone,+now)[0].total,undefined)
})
test('live power refreshes reuse the forecast until its data or minute changes',()=>{
  let calls = 0
  let sensor = entity()
  const model = {C:{pvIds:['sensor.pv']}, S:{}, entity:()=>sensor,
    fmt:n=>{ calls++; return String(n) }}
  const html = pvView(model,now)
  const initial = calls
  for(let i=1;i<=100;i++) assert.equal(pvView(model,new Date(+now+i)),html)
  assert.equal(calls,initial)
  pvView(model,new Date(+now+60000))
  assert.ok(calls>initial)
  sensor = {...sensor,state:'unavailable'}
  assert.match(pvView(model,new Date(+now+60000)),/Keine Tagesprognose/)
})
