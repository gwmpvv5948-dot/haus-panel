import test from 'node:test'
import assert from 'node:assert/strict'
import {applianceDefaults, sampleMachine, choreScene,observeMachines} from '../src/hut-appliances.js'

const states={
  'sensor.kitchen_operationstate':{attributes:{friendly_name:'Geschirrspüler Status'},state:'BSH.Common.EnumType.OperationState.Run'},
  'sensor.kitchen_power':{attributes:{friendly_name:'Spülmaschine',unit_of_measurement:'W'}},
  'sensor.wama_power':{attributes:{unit_of_measurement:'W'},state:'6'}
}
const prefs=applianceDefaults(states)
test('Program state preferred over power, finished and pause stop immediately',()=>{
  const s={},p=prefs.spuelen
  assert.equal(p.id,'sensor.kitchen_operationstate')
  for(const name of ['run',states[p.id].state,'finished','ready','pause','unavailable']){
    sampleMachine(p,s,name,0)
    assert.equal(s.active,/run$/i.test(name))
  }
})
test('Continuous power thresholds and brief pauses',()=>{
  const s={active:false},p=prefs.waschen
  const read=(ms,w)=>{sampleMachine(p,s,w,ms);return s.active}
  assert.equal(read(0,6),false)
  assert.equal(read(119999,6),false)
  assert.equal(read(120000,6),true)
  assert.equal(read(121000,0),true)
  assert.equal(read(400000,3),true)
  assert.equal(read(410000,2),true)
  assert.equal(read(709999,2),true)
  assert.equal(read(710000,2),false)
})
test('History on arrival and alternating short appearances with priority and shutdown',async()=>{
  const m={S:{online:true},hut:{...prefs,disabled:[]}}
  const host={m,queue(){},hass:{states,callApi:async()=>[[{state:'6',last_changed:new Date(Date.now()-140000).toISOString()}]]}}
  observeMachines(host)
  await Promise.resolve()
  const at=(t,mood='fein',event={})=>choreScene(m,mood,event,t)
  assert.equal(at(0),'spuelen')
  assert.equal(at(9600),'')
  assert.equal(at(119999),'')
  assert.equal(at(120000),'waschen')
  for(const mode of ['hinweis','alarm','nacht'])assert.equal(at(121000,mode),'')
  for(const e of [{special:'party'},{snow:true}])assert.equal(at(121000,'fein',e),'')
  m.hut.dishesAtNight=true
  assert.equal(at(122000,'nacht'),'spuelen')
  m.machines.spuelen.active=false
  assert.equal(at(123000),'waschen')
  m.machines.waschen.active=false
  assert.equal(at(124000),'')
})
