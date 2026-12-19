import test from 'node:test'
import assert from 'node:assert/strict'
import {flick,flight} from '../src/hut-toss.js'

test('Fast flicks in every direction retain direction, speed and length',()=>{
  assert.equal(flick(60,0,350,60),null)
  assert.equal(flick(60,0,125,155),null)
  assert.equal(flick(15,10,80,20),null)
  assert.ok(flick(75,0,60,75).power>flick(75,0,160,75).power)
  assert.ok(flick(0,100,150,100).power>flick(0,60,150,60).power)
})
test('Toss starts along the finger, rebounds inside the ring and settles upright',()=>{
  for(let i=0;i<16;i++)for(const power of [0,.25,.5,.75,1]){
    const x=Math.cos(i*Math.PI/8),y=Math.sin(i*Math.PI/8)
    const {frames}=flight({x,y,power},-.22,.65)
    assert.ok(frames[1].x*x+frames[1].y*y>0)
    for(const f of frames)assert.ok(Math.hypot(f.x,f.y-.22)+.65*f.scale<=1.00001)
    const end=frames.at(-1)
    assert.ok(Math.hypot(end.x,end.y)<.001 && end.scale===1 && Math.abs(end.angle%360)<.001)
  }
})

import { dizzyDuration } from '../src/hut-dizzy.js'
test('Dizziness lasts two seconds independently of the flick',()=>{
  assert.equal(dizzyDuration,2000)
})
