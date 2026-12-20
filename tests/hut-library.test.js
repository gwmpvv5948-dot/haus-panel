import test from 'node:test'
import assert from 'node:assert/strict'
import {library} from '../src/hut-library.js'
import {topicsFor,touchTopic} from '../src/hut-topics.js'
import {voices,replies} from '../src/hut-tone.js'
import {personalPets,personalPushes} from '../src/hut-personal.js'
import {airLines} from '../src/hut-air-thoughts.js'
import {petThoughts} from '../src/hut-pet-thoughts.js'
import {pushThoughts} from '../src/hut-push-thoughts.js'
import {accessThoughts} from '../src/hut-access-thoughts.js'
import {sayings} from '../src/hut-sayings.js'

test('Count whole local lines once, without AI or substituted names',()=>{
  const {sour,sweet,tapSweet,tapSour,...others}=library
  const lines=[...Object.values(others),...Object.values(voices),...Object.values(replies),
    personalPets,personalPushes,airLines,petThoughts,pushThoughts,...Object.values(accessThoughts),sayings].flat()
  assert.equal(voices.sour.length,150)
  assert.equal(voices.sweet.length,150)
  assert.equal(new Set(lines).size,lines.length,lines.filter((s,i)=>lines.indexOf(s)!==i).join(', '))
  assert.ok(lines.length>2000)
  for(const s of Object.values(library).flat())assert.ok(s.trim() && s.length<=54,s)
  console.log(lines.length,'distinct local lines in main collections')
})
test('Paired thoughts require current readings and stop when one changes',()=>{
  const states={weather:'sunny',player:'playing',window:'on',mode:'Urlaub',heater:'heat'}
  let watts=5001
  const m={C:{house:'house',weather:'weather',windows:['window'],homeStatus:'mode',rooms:[{climate:'heater'}]},
    hut:{available:['player']},state:id=>states[id],watts:()=>watts,attr:()=>({hvac_action:'heating',media_content_type:'music',media_title:'Lied'}),ambience:{mood:3}}
  const has=k=>topicsFor(m).includes(k)
  assert.ok(has('grumpyDance')&&has('sunPower')&&has('heatWindow')&&has('holidayWindow'))
  m.ambience.mood=9
  states.weather='rainy'
  states.window='off'
  assert.ok(has('music')&&has('rain')&&has('power')&&has('heat'))
  assert.ok(!has('grumpyDance')&&!has('sunPower')&&!has('heatWindow')&&!has('holidayWindow'))
  watts=5000
  states.heater='unavailable'
  states.player='paused'
  assert.ok(!has('power')&&!has('heat')&&!has('music'))
  for(const [date,id] of [['2026-12-31T23:59','eve'],['2027-01-01T00:00','newYear']])
    assert.ok(topicsFor(m,{special:'silvester'},new Date(date)).includes(id))
})
test('Seasonal push and brief reconciliation window',()=>{
  const now=new Date('2026-12-25T10:00')
  assert.equal(touchTopic('push',now),'christmasPush')
  assert.equal(touchTopic('pet',now,now-59000),'makeUp')
  assert.equal(touchTopic('pet',now,now-60000),undefined)
  assert.equal(touchTopic('push',new Date('2026-12-27T10:00')),undefined)
})
