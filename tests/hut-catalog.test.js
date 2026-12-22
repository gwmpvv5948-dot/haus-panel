import test from 'node:test'
import assert from 'node:assert/strict'
import {catalogHTML,totalPreviews} from '../src/hut-catalog.js'
import {scenes,standard} from '../src/hut-scenes.js'
import {cartoons} from '../src/hut-cartoon.js'
import {registerHut} from '../src/hut-figure.js'
import {dances} from '../src/hut-dances.js'

test('gallery covers all standard scenes, optional scenes, cartoons and dance variants',()=>{
  const html=catalogHTML()
  assert.equal(html.match(/<article /g).length,totalPreviews)
  assert.ok(!html.includes('undefined'))
  for(const key of [...Object.values(scenes).flat(),...Object.values(standard),...Object.keys(cartoons)])
    assert.ok(html.includes('scene="'+key+'"'),key)
  for(const name of Object.keys(dances))assert.ok(html.includes('dance":"'+name+'"'))
})

function musicFigure(){
  let proto
  globalThis.HTMLElement=class {}
  globalThis.customElements={get:()=>null,define:(_,c)=>proto=c.prototype}
  try{registerHut()}finally{delete globalThis.HTMLElement;delete globalThis.customElements}
  return Object.assign(Object.create(proto),{
    context:{music:true,media:'tanzen',weather:'regen'},mood:'fein',media:{matches:false},
    disabled:[],queue:[],hasAttribute:()=>false,time:()=>Date.now(),history:[],
    getAttribute:key=>key==='scene'?'tanzen':'normal',
    show(s){
      this.roundEnd=null
      this.svg={getAnimations:()=>[{animationName:'mcumb',effect:{getTiming:()=>({duration:4000})},playbackRate:1}]}
      this.history.push(s)
      this.current=s
      this.scheduleDance()
    }
  })
}

test('music plays one ordinary cycle then two or three complete dances',t=>{
  const h=musicFigure()
  const rng=t.mock.method(Math,'random',()=>0)
  h.show(h.normalScene())
  h.advance()
  h.context.green=true
  h.finishDance()
  h.finishDance()
  assert.deepEqual(h.history,['regen','tanzen','tanzen','gruen'])
  rng.mock.mockImplementation(()=>.99)
  h.advance()
  h.finishDance()
  h.finishDance()
  h.finishDance()
  assert.deepEqual(h.history.slice(4),['tanzen','tanzen','tanzen','gruen'])
  h.context.notice=true
  h.intro=['doppelblick']
  assert.equal(h.trigger,'doppelblick')
  h.context={media:'lauschen'}
  h.intro=[]
  assert.equal(h.trigger,'lauschen')
  assert.equal(h.musicRound,false)
  h.context={media:'tanzen',music:true}
  h.disabled=['tanzen']
  assert.equal(h.musicRound,false)
})

test('fallback waits for a complete scene and recovers missing dance frames',t=>{
  t.mock.timers.enable({apis:['setTimeout','Date'],now:100})
  t.mock.method(Math,'random',()=>0)
  const h=musicFigure()
  h.isConnected=true
  h.show(h.normalScene())
  t.mock.timers.tick(4000)
  assert.equal(h.current,'regen')
  h.pressing=true
  t.mock.timers.tick(350)
  assert.equal(h.current,'regen')
  h.pressing=false
  t.mock.timers.tick(500)
  t.mock.timers.tick(6500)
  t.mock.timers.tick(6500)
  assert.deepEqual(h.history,['regen','tanzen','tanzen','regen'])
  h.context={media:'',music:false}
  t.mock.timers.tick(10000)
  assert.equal(h.history.length,4)
})
