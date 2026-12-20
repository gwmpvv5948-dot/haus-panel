import test from 'node:test'
import assert from 'node:assert/strict'
import { temper } from '../src/hut-temper.js'

const monday = +new Date(2026, 11, 14, 12)
const model = () => ({S:{demo:true}, C:{weather:'weather.home'}, state:()=> 'sunny'})
test('Visits count only after a break, weekdays and air affect mood',()=>{
  const m = model()
  assert.equal(temper(m,'',monday).score,6)
  m.visited = false
  assert.equal(temper(m,'',monday+1000).score,6)
  m.visited = false
  assert.equal(temper(m,'',monday+1800000).score,7)
  m.ambience = {air:0}
  assert.equal(temper(m,'',monday+3*86400000).score,8)
  m.ambience = {air:4,alarms:10}
  assert.equal(temper(m,'',monday+4*86400000).score,3)
})
test('Pushing angers even a happy hut, petting forgives, time heals',()=>{
  const m = model()
  const t = monday+4*86400000
  assert.equal(temper(m,'push',t).score,6)
  assert.equal(temper(m,'',t+30001).score,6)
  assert.equal(temper(m,'push',t+40000).mood,'Verärgert')
  assert.equal(temper(m,'pet',t+41000).refused,true)
  assert.equal(temper(m,'pet',t+42000).score,5)
  assert.equal(m.temperState.pushes['2026-12-18'],2)
  assert.equal(temper(m,'',t+6000000).score,8)
})
test('Window greeting after six hours away, no rejection after cooling off',()=>{
  const m = model()
  temper(m,'push',monday)
  assert.equal(temper(m,'pet',monday+31000).refused,false)
  m.visited = false
  const later = monday+7*3600000
  temper(m,'',later)
  assert.equal(m.missedAt,later)
})
test('Music and weekends lift mood, rain lowers it, TV stays neutral',()=>{
  const m = model()
  m.attr=()=>({media_content_type:'music',media_title:'Lied'})
  m.hut={players:['media_player.room']}
  m.state=id=>id==='weather.home'?'pouring':'playing'
  const sat=monday+5*86400000
  assert.equal(temper(m,'',sat).score,7)
  m.attr=()=>({source:'TV'})
  assert.equal(temper(m,'',sat+86400000).score,6)
  assert.equal(temper(m,'',sat+2*86400000).score,4)
  assert.equal(temper(m,'',sat+5*86400000).score,5)
})

test('Visible score drops even with excess weekend, music and pet bonuses',()=>{
  const now=monday+5*86400000
  for(const [gesture,cost] of [[{power:.31},1],[{power:.32},2],[{power:.15,fromX:0},2],[undefined,2]]){
    const m=model()
    m.life={joy:100}
    m.ambience={air:0}
    m.attr=()=>({media_content_type:'music',media_title:'Lied'})
    m.hut={players:['music']}
    m.state=id=>id==='music'?'playing':'sunny'
    assert.equal(temper(m,'pet',now).score,10)
    assert.equal(m.temperState.delta,0)
    const result=temper(m,'push',now+10,gesture)
    assert.equal(result.score,10-cost)
    assert.equal(result.mood,'Verärgert')
    assert.equal(temper(m,'',now+30009).mood,'Verärgert')
    assert.notEqual(temper(m,'',now+30010).mood,'Verärgert')
    assert.equal(temper(m,'',now+30010).score,10-cost)
    assert.equal(temper(m,'',now+1800010).score,11-cost)
    for(let i=0;i<8;i++) temper(m,'push',now+1900000+i)
    assert.equal(temper(m,'',now+1900010).score,1)
  }
})
