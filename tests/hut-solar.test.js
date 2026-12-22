import {sleepNames} from '../src/hut-night.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { figure, scenes, standard } from '../src/hut-scenes.js'

test('Every standard and special scene carries exactly one roof panel',()=>{
  for(const [mood,variants] of Object.entries(scenes)){
    for(const scene of [standard[mood],...variants]){
      const svg=figure(mood,scene)
      if(Object.hasOwn(sleepNames,scene)){
        assert.equal(svg.match(/class="hut-solar"/g)?.length,1,scene)
        assert.match(svg,/translate\(84 44\) rotate\(40\)/)
        continue
      }
      assert.equal(svg.match(/class="roof-lock"/g)?.length,10,scene)
      assert.equal(svg.match(/class="curl-row"/g)?.length,4,scene)
      assert.equal(svg.match(/class="hut-solar"/g)?.length,1,scene)
      assert.match(svg,/<g class="roof">\s*<path[^>]+>\s*<g class="roof-tiles"[^]*?<g class="hut-solar"/)
    }
  }
})

import { solarTransform } from '../src/hut-props.js'
test('Panel follows the same roof pitch through both directions without flipping',()=>{
  for(const direction of [1,-1]){
    for(let i=0;i<=400;i++){
      const yaw=direction*(i<=200?i:i-400)/100
      const facing=1-Math.abs(yaw)
      const profile=Math.sign(yaw)*(1-Math.abs(facing))
      const transform=solarTransform(facing,profile)
      if(transform==='scale(0)'){
        assert.ok(profile<0)
        continue
      }
      const [a,b,c,d,x,y]=transform.slice(7,-1).split(' ').map(Number)
      assert.ok(a*d-b*c>0)
      assert.ok(Math.abs(a*c+b*d)<1e-10,'panel edges must stay perpendicular')
      if(profile>=0){
        assert.ok(Math.abs(Math.hypot(a,b)-Math.hypot(c,d))<1e-10,'cells retain their proportions')
        assert.ok(Math.hypot(a,b)<=1.121)
      }
      assert.ok(b<0,'long edge points uphill throughout the turn')
      if(profile===1) assert.ok(Math.abs(a)+Math.abs(d)<1e-10,'vertical in profile')
      if(!profile) assert.ok(Math.abs(b/a+38*facing/46)<1e-10)
      assert.ok(x>20 && x<100 && y>34 && y<50)
    }
  }
  assert.equal(solarTransform(0,-1),'scale(0)')
})

import { curlProjection } from '../src/hut-props.js'
test('Curls travel with the turn and wrap without gaps or jumps at the back',()=>{
  for(let row=0;row<4;row++){
    const n=row+1
    const positions=yaw=>Array.from({length:2*n},(_,i)=>curlProjection(row,i,yaw))
    assert.deepEqual(positions(-2),positions(2))
    assert.ok(positions(.2)[0][0]>positions(0)[0][0])
    assert.ok(positions(-.2)[0][0]<positions(0)[0][0])
    for(let i=-200;i<=200;i++){
      const total=positions(i/100).reduce((sum,[,w])=>sum+w,0)
      assert.ok(Math.abs(total-n)<1e-8)
    }
  }
})
