import test from 'node:test'
import assert from 'node:assert/strict'
import {pickNight,nightContext,scheduleNight} from '../src/hut-night.js'
const began=+new Date(2026,11,20,22)
const pick=(id,minutes,ctx={},last='',walked=false)=>pickNight({began,...ctx},'seite',last,walked,
  s=>s===id,new Date(began+minutes*60000),()=>.99)
test('Sleep scene eligibility, duration and history',()=>{
  assert.equal(pick('schafe',29).ms,4800)
  assert.equal(pick('schafe',30),undefined)
  assert.equal(pick('wandeln',239),undefined)
  assert.equal(pick('wandeln',270).ms,18000)
  assert.equal(pick('wandeln',290,{},'teddy',true),undefined)
  assert.equal(pick('teddy',300,{},'teddy'),undefined)
  assert.equal(pick('mond',10),undefined)
  assert.equal(pick('mond',10,{moon:true}).ms,12000)
  assert.equal(pick('muetze',10,{cold:true}),undefined)
})
test('Base, temperature, moon and diary dream',()=>{
  const m={hut:{disabled:[],start:'22:00'},S:{entities:{}},state:()=> 'new_moon',
    life:{diary:{days:[{date:'2026-12-20',solar:20}]}}}
  const night=c=>nightContext(m,new Date(began+3600000),c)
  assert.equal(night({frost:true}).base,'seite')
  assert.equal(night({}).night.dream,'sun')
  assert.equal(night({}).night.moon,false)
  assert.equal(night({clear:true}).night.moon,true)
  m.hut.sleepBase='muetze'
  m.hut.dayDream=false
  assert.equal(night({frost:true}).base,'decke')
  assert.equal(night({}).base,'muetze')
  assert.equal(night({}).night.dream,'')
})
test('Virtual clock cycles from base to a short scene and back without repeating',t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const frames=[]
  const el={context:{night:{began,min:10,max:10}},base:'seite',current:'seite',full:true,mood:'nacht',
    isConnected:true,hasAttribute:()=>false,getAttribute:()=>null,time:()=>0,allowed:s=>['teddy','traum'].includes(s),
    show(scene,fade,duration){frames.push(scene);this.current=scene;this.nightDue=duration;scheduleNight(this)}}
  scheduleNight(el)
  t.mock.timers.tick(599999)
  assert.deepEqual(frames,[])
  t.mock.timers.tick(1)
  assert.equal(frames.length,1)
  t.mock.timers.tick(12001)
  assert.equal(frames[1],'seite')
  t.mock.timers.tick(600000)
  assert.equal(frames.length,3)
  assert.notEqual(frames[0],frames[2])
  el.paused=true
  scheduleNight(el)
  t.mock.timers.tick(600000)
  assert.equal(frames.length,3)
})
test('Opening draws once per visible session, with a strict 40% boundary',t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const frames=[]
  const el={context:{night:{began,min:10,max:20}},base:'seite',current:'seite',full:true,mood:'nacht',
    isConnected:true,hasAttribute:()=>false,getAttribute:()=>null,time:()=>0,allowed:s=>s==='teddy',
    show(...args){frames.push(args)},nightOpening:true,paused:true}
  scheduleNight(el,()=>0)
  assert.equal(el.nightOpening,true)
  el.paused=false
  scheduleNight(el,()=>.4)
  scheduleNight(el,()=>0)
  assert.equal(frames.length,0)
  el.nightOpening=true
  scheduleNight(el,()=>.39999)
  assert.deepEqual(frames,[['teddy',false,7200]])
  el.nightOpening=true
  scheduleNight(el,()=>0)
  assert.equal(frames.length,1)
  el.nightHistory={}
  el.nightOpening=true
  el.mood='alarm'
  scheduleNight(el,()=>0)
  el.mood='nacht'
  scheduleNight(el,()=>0)
  assert.equal(frames.length,1)
})
