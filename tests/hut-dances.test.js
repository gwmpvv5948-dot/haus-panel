import test from 'node:test'
import assert from 'node:assert/strict'
import { dances, danceTurn } from '../src/hut-dances.js'
import { neutral, parseMotion } from '../src/hut-motion.js'
test('Seven studio dances use valid controls and end in the original pose',()=>{
  assert.equal(Object.keys(dances).length,7)
  for(const frames of Object.values(dances)){
    assert.deepEqual(parseMotion({frames}).at(-1).pose,neutral)
    assert.ok(frames.reduce((sum,f)=>sum+f.ms,0)>=2000)
  }
})

import { motionTempo, moodPose } from '../src/hut-expression.js'
test('Mood changes tempo, movement and expression throughout all seven dances',()=>{
  for(const frames of Object.values(dances)){
    for(let score=1;score<=10;score++){
      const poses=frames.map(({ms,pose})=>({ms,pose:moodPose(pose,score)}))
      parseMotion({frames:poses})
      if(score<=4){
        assert.ok(poses.every(f=>f.pose.smile<0 && f.pose.open===0))
        assert.ok(motionTempo(score)<1)
      }
    }
  }
  assert.ok(motionTempo(10)>motionTempo(7))
  assert.ok(moodPose({...neutral,lift:10},2).lift<6)
})

test('All dances turn continuously through profile and finish facing front',()=>{
  for(const [name,frames] of Object.entries(dances)){
    for(const depth of [0,1,2]){
      const turns=Array.from({length:frames.length*100+1},(_,i)=>danceTurn(name,i/100,depth))
      assert.equal(turns[0],0)
      assert.equal(turns.at(-1),0)
      const peak=name==='Mit Popo wackeln'?2:depth
      assert.equal(Math.max(...turns),peak)
      if(peak) assert.ok(turns.includes(1))
      assert.ok(turns.every((t,i)=>!i||Math.abs(t-turns[i-1])<.015))
    }
  }
})

test('Full spins pass both profiles in opposite order without reversing',()=>{
  for(const [name,frames] of Object.entries(dances)){
    for(const direction of [-1,1]){
      const turns=Array.from({length:frames.length*100+1},(_,i)=>direction*danceTurn(name,i/100,4*direction))
      assert.equal(turns[0],0)
      assert.equal(turns.at(-1),4)
      assert.ok(turns.every((t,i)=>!i || (t>=turns[i-1] && t-turns[i-1]<.015)))
    }
  }
})
