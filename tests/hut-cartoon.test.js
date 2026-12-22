import test from 'node:test'
import assert from 'node:assert/strict'
import { cartoonFigure, cartoons, episode } from '../src/hut-cartoon.js'
import { cartoonStyle } from '../src/hut-cartoon-style.js'
import { registerHut } from '../src/hut-figure.js'
import { slowPull } from '../src/hut-press.js'
import { randomScene } from '../src/hut-context.js'

test('alarm runs roof and panic once, repeated notice does not restart, 60s cooldown',()=>{
  const h={allowed:()=>true}
  episode(h,'notice',100)
  assert.equal(h.intro.shift(),'doppelblick')
  episode(h,'notice',200)
  assert.deepEqual(h.intro,[])
  episode(h,'alarm',1000)
  assert.equal(h.intro.shift(),'dachflug')
  episode(h,'alarm',4000)
  assert.deepEqual(h.intro,['panik'])
  episode(h,'',5000)
  episode(h,'alarm',60999)
  assert.deepEqual(h.intro,[])
  episode(h,'',60999)
  h.allowed=s=>s!=='panik'
  episode(h,'alarm',61000)
  assert.deepEqual(h.intro,['dachflug'])
})

test('eight gestures have a cycle, one roof and matching normal and gentle keyframes',()=>{
  assert.equal(Object.keys(cartoons).length,8)
  for(const s of Object.keys(cartoons)){
    const art=cartoonFigure(s,false)
    assert.equal(art.split('M14 60L60 22L106 60').length,2)
    assert.ok(art.includes('data-plane="restFace"'))
    for(const suffix of ['','Soft'])assert.ok(cartoonStyle.includes('@keyframes ct'+s+suffix+'{'))
  }
  assert.ok(cartoonFigure('dachflug').includes('class="ctLid"'))
  assert.ok(cartoonStyle.includes('.ctSoft .ctLid{animation:none}'))
  assert.ok(cartoonStyle.includes('18%,70%,82%{transform:translateY(0.000%) rotate(0deg)'))
})
test('pull threshold, direction and idle eligibility',()=>{
  assert.equal(slowPull(0,30,101),true)
  assert.equal(slowPull(0,30,100),false)
  assert.equal(slowPull(30,18,200),false)
  assert.equal(randomScene('fein',{wave:true},'',s=>s==='gummi',13),'gummi')
  assert.equal(randomScene('fein',{},'',s=>s==='gummi',13),undefined)
})

test('actual scene controller completes alarm intro and returns to the trigger',()=>{
  let prototype
  globalThis.HTMLElement=class {}
  globalThis.customElements={get:()=>null,define:(_,c)=>prototype=c.prototype}
  try{registerHut()}finally{delete globalThis.HTMLElement;delete globalThis.customElements}
  const h=Object.create(prototype)
  Object.assign(h,{media:{matches:false},context:{},mood:'alarm',disabled:[],hasAttribute:()=>false,
    getAttribute:key=>key==='scene'?'sirene':'',resetIdle(){},show(s){this.current=s}})
  episode(h,'alarm',500)
  assert.equal(h.trigger,'dachflug')
  h.advance()
  assert.equal(h.current,'panik')
  h.advance()
  assert.equal(h.current,'sirene')
})
