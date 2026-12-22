import test from 'node:test'
import assert from 'node:assert/strict'
import {childHass} from '../src/child-access.js'
import {taskHelpers,dismissTask,dishwasherEnd,updateCompletions,dueTask,markTask,finishedLines} from '../src/hut-finished.js'
import {startThoughts,replyThought} from '../src/hut-thoughts.js'
const row=(state,t)=>({state,last_changed:new Date(t).toISOString()})
const id='sensor.example_bsh_common_status_operationstate',door='binary_sensor.example_bsh_common_status_doorstate'
test('Ready only counts after Run and opening clears the task, even after re-closing',()=>{
  const ready=row('BSH.Common.EnumType.OperationState.Ready',2000)
  const rows=[row('Run',1000),ready]
  assert.equal(dishwasherEnd([ready],[],3000),undefined)
  assert.equal(dishwasherEnd(rows,[],3000),2000)
  assert.equal(dishwasherEnd(rows,[row('on',2100),row('off',2200)],3000),undefined)
  const d={config:{id}},m={machines:{spuelen:d}},states={[id]:rows[0],[door]:row('off',500)}
  const check=()=>updateCompletions({m,hass:{states}})
  check()
  states[id]=ready
  check()
  assert.equal(d.finished,2000)
  states[door]=row('on',2100)
  check()
  assert.equal(d.finished,null)
})
test('Real HA laundry completion overrides standby, cools down and clears',()=>{
  const w={config:{id:'sensor.tasmota_wama_plug_energy_power'},active:true}
  const pending='input_boolean.wama_abstellen_ausstehend'
  const states={[pending]:row('on',Date.now()-1)}
  const m={machines:{waschen:w}}
  const check=()=>updateCompletions({m,hass:{states}})
  check()
  assert.equal(dueTask(m),'waschen')
  markTask(m,'waschen')
  assert.equal(dueTask(m),undefined)
  assert.equal(dueTask(m,Date.now()+901000),'waschen')
  states[pending].state='off'
  check()
  assert.equal(w.finished,null)
})
test('Timed thought follows mood, tap silences only that cycle',async t=>{
  t.mock.timers.enable({apis:['Date','setTimeout'],now:100000})
  globalThis.document={hidden:false,addEventListener(){}}
  globalThis.requestAnimationFrame=fn=>fn()
  const controller=new AbortController()
  t.after(()=>{controller.abort();delete globalThis.document;delete globalThis.requestAnimationFrame})
  const el={full:false,visible:true,mood:'fein',current:'huepfen',context:{motionScore:3}}
  const m={S:{online:true},hut:{life:true},life:{},ambience:{},C:{},machines:{waschen:{finished:99000}}}
  const host={m,isConnected:true,$:()=>el,queue(){}}
  startThoughts(host,controller.signal)
  host.checkThoughts()
  t.mock.timers.tick(10000)
  assert.ok(finishedLines.waschenDonesour.includes(m.thought.text))
  const states=m.S.entities={[taskHelpers.waschen]:{state:'unknown'}}
  host.hass={states,callService:async (domain,service,data)=>{
    assert.equal(domain,'input_text')
    assert.equal(service,'set_value')
    states[data.entity_id].state=data.value
  }}
  const second={...m,machines:structuredClone(m.machines),thought:{...m.thought}}
  const other={...host,m:second}
  startThoughts(other,controller.signal)
  await replyThought(host)
  other.checkThoughts()
  assert.equal(second.thought,null)
  assert.equal(dueTask(second,Date.now()+901000),undefined)
  assert.equal(dueTask(m,Date.now()+901000),undefined)
  m.machines.waschen.finished=Date.now()
  assert.equal(dueTask(m),'waschen')
})
test('Child may acknowledge only the two dedicated helpers, one cycle at a time',async()=>{
  const stamp=Date.now(),states={[taskHelpers.spuelen]:{state:'unknown'},[taskHelpers.waschen]:{state:'unknown'}}
  const hass=childHass({states,callService:async(d,s,data)=>{states[data.entity_id].state=data.value}},{allowed:new Set()})
  const m={S:{online:true,entities:states},machines:{spuelen:{finished:stamp},waschen:{finished:stamp}}}
  await dismissTask({hass},m,'spuelen',stamp)
  assert.equal(states[taskHelpers.spuelen].state,String(stamp))
  assert.equal(dueTask(m),'waschen')
  await assert.rejects(hass.callService('input_text','set_value',{entity_id:'input_text.other',value:String(stamp)}))
  await assert.rejects(hass.callService('input_text','set_value',{entity_id:taskHelpers.waschen,value:'other'}))
})

test('Each finished appliance has 50 distinct short reminders in three mood bands',async()=>{
  const {finishedKey}=await import('../src/hut-finished.js')
  const all=Object.values(finishedLines).flat()
  assert.equal(all.length,100)
  assert.equal(new Set(all.map(s=>s.trim().toLowerCase())).size,100)
  for(const line of all)assert.ok(line.length>0 && line.length<=54,line)
  for(const task of ['spuelen','waschen']){
    for(const [score,size] of [[1,17],[4,17],[5,16],[6,16],[7,17],[10,17]])
      assert.equal(finishedLines[finishedKey(task,score)].length,size)
    assert.equal(new Set([1,5,10].flatMap(score=>finishedLines[finishedKey(task,score)])).size,50)
  }
})
