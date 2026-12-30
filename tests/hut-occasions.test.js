import test from 'node:test'
import assert from 'node:assert/strict'
import {occasion, nextBoundary} from '../src/hut-occasions.js'
import {figure} from '../src/hut-scenes.js'

function setup() {
  const states = {}
  const hut = {personIds:['person.a','person.b'],partyEntity:'switch.party',calendar:'calendar.days'}
  const m = {hut,C:{weather:'weather.home',homeStatus:'input_select.home_status'},
    state:id=>states[id]?.state, attr:id=>states[id]?.attributes,entity:id=>states[id]}
  const scene=(date,mood='fein')=>occasion(m,mood,new Date(date))
  return {states,hut,scene}
}
test('Advent and Christmas follow local calendar boundaries',()=>{
  const {scene,states,hut}=setup()
  assert.equal(scene('2026-11-28T12:00').advent,false)
  assert.equal(scene('2026-11-29T00:00').advent,true)
  assert.equal(scene('2026-12-23T23:59').advent,true)
  hut.advent=false
  assert.equal(scene('2026-12-10T12:00').advent,false)
  states['weather.home']={state:'snowy'}
  assert.deepEqual(scene('2026-12-24T00:00'),{special:'weihnachten',snow:true})
  assert.equal(scene('2026-12-26T23:59').special,'weihnachten')
  assert.equal(scene('2026-12-27T00:00').special,undefined)
  assert.deepEqual(scene('2026-12-24T00:00','nacht'),{})
  hut.disabled=['weihnachten','schnee']
  assert.equal(scene('2026-12-24T12:00').snow,false)
})
test('New year overrides sleep but never alarms or notices',()=>{
  const {scene}=setup()
  for (const [t,expected] of [['2026-12-31T14:59',false],['2026-12-31T15:00',true],['2027-01-01T04:59',true],['2027-01-01T05:00',false]]) {
    assert.equal(scene(t,'nacht').special==='silvester',expected)
    for (const mood of ['hinweis','alarm']) assert.deepEqual(scene(t,mood),{})
  }
  assert.equal(scene('2027-01-01T00:00:09').midnight,true)
  assert.equal(scene('2027-01-01T00:00:10').midnight,false)
  for(const date of ['2026-12-31T14:59:59','2026-12-31T23:59:59','2027-01-01T00:00:09','2027-01-01T04:59:59'])
    assert.equal(nextBoundary(new Date(date)),1000)
})
test('Party, two people, calendar and optional greeting',()=>{
  const {scene,states,hut}=setup()
  const t='2026-12-31T22:30'
  states['person.a']={attributes:{friendly_name:'Mia'}}
  states['person.b']={attributes:{friendly_name:'Ben'}}
  hut.birthdays={'person.a':'12-01'}
  states['input_text.huttchen_geburtstag_a']={state:'31.12'}
  states['input_text.huttchen_geburtstag_b']={state:'31.12'}
  assert.equal(scene(t).greeting,'Alles Gute, Mia und Ben!')
  hut.birthdayNames=false
  assert.equal(scene(t).greeting,'Alles Gute!')
  states['switch.party']={state:'on'}
  assert.equal(scene(t).special,'party')
  assert.deepEqual(scene(t,'hinweis'),{})
  hut.disabled=['party','geburtstag']
  assert.equal(scene(t).special,'silvester')
  hut.disabled=['party']
  hut.birthdayNames=true
  states['calendar.days']={state:'on',attributes:{message:'Geburtstag von Anna'}}
  assert.equal(scene('2026-12-24T12:00').greeting,'Alles Gute, Anna!')
})
test('Vacation by switch, status and uninterrupted absence',()=>{
  const {scene,states,hut}=setup()
  const t='2026-07-04T12:00'
  states['weather.home']={state:'snowy'}
  states['zone.home']={state:'0',last_changed:'2026-07-03T12:00'}
  assert.equal(scene(t).snow,true)
  hut.autoHoliday=true
  assert.equal(scene('2026-07-04T11:59').special,undefined)
  assert.equal(scene(t).special,'urlaub')
  states['person.a']={state:'home'}
  assert.equal(scene(t).special,undefined)
  states['input_select.home_status']={state:'Urlaub'}
  assert.equal(scene(t).special,'urlaub')
  hut.holidayEntity='input_boolean.holiday'
  states[hut.holidayEntity]={state:'on'}
  assert.equal(scene(t).special,'urlaub')
  assert.deepEqual(scene(t,'alarm'),{})
  states[hut.holidayEntity].state='off'
  assert.equal(scene(t).special,'urlaub')
  states['input_select.home_status'].state='Zuhause'
  states[hut.holidayEntity].state='on'
  assert.equal(scene(t).special,'urlaub')
  states[hut.holidayEntity].state='off'
  assert.equal(scene(t).special,undefined)
})
test('Scene artwork keeps the roof, snow layers, party mask and fireworks',()=>{
  const count=(s,cls,ctx)=>figure('fein',s,false,ctx).split('class="oc-'+cls+'"').length-1
  assert.equal(count('schnee','flake'),14)
  assert.equal(count('schnee','catch'),1)
  assert.equal(count('weihnachten','flake',{snow:true}),14)
  assert.equal(count('geburtstag','paper'),10)
  assert.equal(count('silvester','burst'),4)
  assert.equal(count('silvester','burst',{midnight:true}),8)
  for(const s of ['schnee','weihnachten','silvester','party','geburtstag','urlaub']){
    const svg=figure('fein',s)
    assert.match(svg,/hut-solar/)
    assert.match(svg,/roof-tiles/)
  }
  assert.match(figure('fein','party'),/partyMask/)
})

import {garlandProjection} from '../src/hut-rig.js'
test('Advent wire follows the ridge and both eaves in either direction',()=>{
  for(let i=-100;i<=100;i++){
    const profile=i/100, side=Math.abs(profile)
    const {a,c,d,e,f}=garlandProjection(profile)
    const check=(x,y,X,Y)=>{
      assert.ok(Math.abs(a*x+c*y+e-X)<1e-8)
      assert.ok(Math.abs(d*y+f-Y)<1e-8)
    }
    check(60,22,60+22*profile-3*side,22+6*side)
    for(const sign of [-1,1]) check(60+sign*46,60,60+sign*46*(1-side)+33*profile,60-5*side)
  }
  assert.equal(figure('fein','tanzen',false,{advent:true}).split('data-lamp=').length-1,6)
})

test('Home-Status Party and independent party switch work during quiet hours',()=>{
  const {scene,states,hut}=setup()
  const at='2026-07-04T23:30'
  const home=states['input_select.home_status']={state:'Party'}
  const extra=states[hut.partyEntity]={state:'off'}
  assert.equal(scene(at).special,'party')
  assert.equal(scene(at,'nacht').special,'party')
  assert.deepEqual(scene(at,'alarm'),{})
  extra.state='on'
  home.state='Zuhause'
  assert.equal(scene(at,'nacht').special,'party')
  extra.state='off'
  assert.deepEqual(scene(at,'nacht'),{})
  hut.partyEntity='scene.party'
  states[hut.partyEntity]={state:'2026-07-04T20:00'}
  assert.equal(scene(at,'nacht').special,'party')
  assert.deepEqual(scene('2026-07-05T00:00','nacht'),{})
  home.state='Party'
  hut.disabled=['party']
  assert.deepEqual(scene(at,'nacht'),{})
})
