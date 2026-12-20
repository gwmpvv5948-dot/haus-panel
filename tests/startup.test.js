import base from '../src/config.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {boundedRead,loadRooms,quickGateConfig} from '../src/startup.js'
import {gateDirect,gateView,gateCommand} from '../src/garage.js'
import {readOps} from '../src/alarms.js'
import {model} from '../src/model.js'

const relay = 'switch.demo_garagentor'
const contact = 'binary_sensor.test'
const profile = {access:[{name:'Garagentor',entity:contact}],circuits:{protected:[relay],include:[relay]}}
const options = {household:{gateOpenSeconds:18,childRooms:{mia:'climate.test'}}}
function setup() {
  const states = {[relay]:{state:'off'},[gateDirect]:{state:contact},[contact]:{state:'off'}}
  return {states,connected:true,user:{id:'demo',name:'Demo'}}
}

test('first read failure retries, slow optional data has a fallback, stale and unauthorized attempts stop',async()=>{
  let calls=0
  const result=await loadRooms(async()=>{if(++calls===1) throw Error();return 'ready'},()=>true,30,1)
  assert.equal(result,'ready')
  assert.equal(calls,2)
  assert.equal(await boundedRead(new Promise(()=>{}),5,'fallback'),'fallback')
  calls=0
  await assert.rejects(loadRooms(async()=>{calls++;throw {code:'unauthorized'}},()=>true,5,1))
  assert.equal(calls,1)
  await loadRooms(()=>{calls++},()=>false)
  assert.equal(calls,1)
  await assert.rejects(loadRooms(()=>new Promise(()=>{}),()=>true,5,1),/timeout/)
})

test('gate mapping arrives before air settings and needs an authenticated non-child user with a live mapping',async t=>{
  const hass=setup()
  const original=globalThis.fetch
  t.after(()=>{globalThis.fetch=original})
  let release
  globalThis.fetch=()=>new Promise(resolve=>{release=resolve})
  hass.panels={'haus-ops':{config:{}}}
  hass.callWS=async()=>({value:profile})
  let gate
  const pending=readOps(hass,p=>gate=quickGateConfig(hass,options,p))
  await Promise.resolve()
  assert.equal(gate.relay,relay)
  assert.equal(gate.openSeconds,18)
  release({ok:false})
  await pending
  for (const user of [null,{id:'kid',name:'Mia'}])
    assert.equal(quickGateConfig({...hass,user},options,profile),undefined)
  assert.equal(quickGateConfig(hass,{...options,demo:true},profile),undefined)
  assert.equal(quickGateConfig(hass,{},profile),undefined)
  delete hass.states[gateDirect]
  assert.equal(quickGateConfig(hass,options,profile),undefined)
})

test('handoff during pending impulse retains stop window and never resends',async t=>{
  const original=globalThis.document
  globalThis.document={hidden:false}
  t.after(()=>{globalThis.document=original})
  const hass=setup(), gate=quickGateConfig(hass,options,profile)
  const S={online:true,signedIn:true,entities:hass.states}
  const calls=[]
  let done
  hass.callService=(...args)=>{calls.push(args);return new Promise(resolve=>{done=resolve})}
  const host={m:{C:{gate},S},hass,isConnected:true,haptic(){},queue(){},clearUndo(){}}
  const pending=gateCommand(host,'open')
  const m=model({...base,gate},S)
  Object.assign(m.S,{online:true,signedIn:true,entities:hass.states})
  assert.equal(m.S.stopUntil-m.S.travel.start,18000)
  assert.equal(gateView(m).impulse.stop,true)
  await gateCommand({...host,m},'open')
  done()
  await pending
  assert.equal(m.S.gateBusy,null)
  assert.deepEqual(calls,[['switch','turn_on',{entity_id:relay}]])
})
