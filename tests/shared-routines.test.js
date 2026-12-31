import test from 'node:test'
import assert from 'node:assert/strict'
import { sharedRoutines, routineConfig, routineCard, routineStatus, routineEditor, runRoutine } from '../src/routines.js'

const zone='Europe/Berlin'
function setup(mode){
  const {stamp,script}=sharedRoutines[mode]
  const entities={[stamp]:{state:'2000-01-01 00:00:00',attributes:{timestamp:946681200}},
    [script]:{state:'off'},'input_select.home_status':{state:mode==='morning'?'Schlafen':'Zuhause'}}
  const C={homeStatus:'input_select.home_status'}
  C.routine=routineConfig({routineAdmin:true},{timer:'timer.low'},[],zone,entities)
  return {C,S:{online:true,entities},stamp,script}
}
test('Night is shared across midnight, then available again the next evening',()=>{
  const {S,stamp,script}=setup('night')
  const check=t=>routineStatus(S,'night',zone,new Date(t))
  S.entities[script].state='on'
  assert.equal(check('2026-12-20T23:00Z'),'busy')
  S.entities[stamp].attributes.timestamp=Date.parse('2026-12-20T21:15Z')/1000
  S.entities[script].state='off'
  assert.equal(check('2026-12-21T02:10Z'),'done')
  assert.equal(check('2026-12-21T21:10Z'),'ready')
  delete S.entities[stamp]
  assert.equal(check('2026-12-21T21:10Z'),'missing')
})
test('Each slider calls only its script, waits for success and hides across devices',async t=>{
  for(const mode of ['morning','night']){
    const realDate=Date
    const when=mode==='morning'?'2026-12-21T06:00Z':'2026-12-21T22:00Z'
    try {
      globalThis.Date=class extends realDate {constructor(...args){super(...(args.length?args:[when]))}}
      const {S,C,script,stamp}=setup(mode)
      const second=setup(mode)
      const calls=[]
      const host={m:{S,C},queue(){},hass:{async callService(...args){calls.push(args);throw Error('offline')}}}
      assert.doesNotMatch(routineCard(C,S),/routine-edit|editRoutine:/)
      assert.match(routineCard(C,S),/<svg class="routine-sky"/)
      assert.equal(routineEditor({...C,child:{}},mode),'')
      assert.equal(routineEditor({...C,routine:{...C.routine,admin:false}},mode),'')
      await runRoutine(host,mode)
      assert.match(routineCard(C,S),/nicht bestätigt/)
      assert.deepEqual(calls,[['script',script.slice(7),{}]])
      host.hass.callService=async (...args)=>{
        calls.push(args)
        S.entities[stamp].attributes.timestamp=Date.parse(when)/1000
        second.S.entities[stamp]=structuredClone(S.entities[stamp])
      }
      await runRoutine(host,mode)
      assert.equal(routineCard(C,S),'')
      assert.equal(routineCard(second.C,second.S),'')
      assert.ok(routineEditor(C,mode,true))
      await runRoutine(host,mode)
      assert.equal(calls.length,2)
    }finally{globalThis.Date=realDate}
  }
})

test('Morning card and stale slider both require sleeping when Home Status is configured',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.parse('2026-12-21T07:23Z')})
  const {C,S}=setup('morning')
  const callService=t.mock.fn()
  const host={m:{C,S},queue(){},hass:{callService}}
  assert.match(routineCard(C,S),/Guten Morgen/)
  for(const state of ['Zuhause','Unterwegs','Urlaub','Party','unknown','unavailable',undefined]){
    S.entities[C.homeStatus]=state?{state}:undefined
    assert.equal(routineCard(C,S),'')
    await runRoutine(host,'morning')
  }
  assert.equal(callService.mock.callCount(),0)
  assert.match(routineCard({...C,homeStatus:undefined},S),/Guten Morgen/)
})

test('Night card and stale slider both require Zuhause when Home Status is configured',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.parse('2026-12-21T22:00Z')})
  const {C,S}=setup('night')
  const callService=t.mock.fn()
  const host={m:{C,S},queue(){},hass:{callService}}
  assert.match(routineCard(C,S),/Gute Nacht/)
  for(const state of ['Schlafen','Unterwegs','Urlaub','Party','unknown','unavailable',undefined]){
    S.entities[C.homeStatus]=state?{state}:undefined
    assert.equal(routineCard(C,S),'')
    await runRoutine(host,'night')
  }
  assert.equal(callService.mock.callCount(),0)
  assert.match(routineCard({...C,homeStatus:undefined},S),/Gute Nacht/)
})
