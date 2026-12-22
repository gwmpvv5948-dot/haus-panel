import test from 'node:test'
import assert from 'node:assert/strict'
import {washLines,washPools,washKey} from '../src/hut-wash-lines.js'
import {startThoughts,previewThought} from '../src/hut-thoughts.js'

test('50 original short lines per appliance, with three mood bands',()=>{
  const all=Object.values(washPools).flat()
  assert.equal(new Set(all).size,100)
  assert.ok(all.every(line=>line.length>0&&line.length<=54))
  for(const scene of ['spuelen','waschen']){
    assert.equal(Object.values(washLines[scene]).flat().length,50)
    for(const [score,tone] of [[1,'sour'],[4,'sour'],[5,'neutral'],[6,'neutral'],[7,'sweet'],[10,'sweet']])
      assert.equal(washKey(scene,score),scene+'-'+tone)
  }
})
test('Appliance thought coexists with animation, clears on exit and follows preview mood',t=>{
  t.mock.timers.enable({apis:['Date','setTimeout'],now:100000})
  globalThis.document={hidden:false,addEventListener(){}}
  globalThis.requestAnimationFrame=fn=>fn()
  const controller=new AbortController()
  t.after(()=>{controller.abort();delete globalThis.document;delete globalThis.requestAnimationFrame})
  const el={full:true,visible:true,mood:'fein',current:'spuelen',context:{chore:'spuelen',motionScore:3}}
  const m={S:{online:true},hut:{life:true},life:{},ambience:{},C:{}}
  const host={m,isConnected:true,$:()=>el,queue(){}}
  startThoughts(host,controller.signal)
  host.checkThoughts()
  t.mock.timers.tick(900)
  assert.ok(washLines.spuelen.sour.includes(m.thought.text))
  el.context={}
  el.current='huepfen'
  host.checkThoughts()
  assert.equal(m.thought,null)
  el.current='waschen'
  const trial={scene:'waschen',motionScore:9}
  host.detail=['hutTest',trial]
  previewThought(host)
  assert.ok(washLines.waschen.sweet.includes(trial.thought.text))
})
