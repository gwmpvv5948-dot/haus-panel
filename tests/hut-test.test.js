import test from 'node:test'
import assert from 'node:assert/strict'
import { trial, changeTrial, outcome, testSheet } from '../src/hut-test.js'
import { scenes, standard } from '../src/hut-scenes.js'

test('All mood presets reproduce their mood without mutating the household', () => {
  const life = Object.freeze({ energy: 55, comfort: 75, affection: 55, interest: 90, plan: {} })
  const t = trial(life)
  assert.equal(t.plan, undefined)
  for (const mood of ['Geborgen','Glücklich','Entspannt','Fröhlich','Unbehaglich','Neugierig','Verspielt','Müde']) {
    changeTrial(t, 'preset', mood)
    assert.equal(outcome(t).mood, mood)
  }
  changeTrial(t, 'pet')
  assert.equal(life.affection, 55)
})

test('Time skips cross midnight and recover energy', () => {
  const t = trial({})
  changeTrial(t, 'preset', 'Müde')
  changeTrial(t, 'skip', 12)
  assert.equal(t.hour, 0)
  assert.equal(t.energy, 28)
  assert.equal(outcome(t).mood, 'Geborgen')
  changeTrial(t, 'skip', 6)
  assert.equal(t.energy, 100)
  assert.equal(t.hour, 6)
  assert.notEqual(outcome(t).mood, 'Geborgen')
})

test('Every registered scene can be previewed in the correct group', () => {
  const t = trial({})
  changeTrial(t, 'preset', 'Entspannt')
  for (const [group, list] of Object.entries(scenes)) {
    for (const key of [standard[group], ...list]) {
      changeTrial(t, 'scene', key)
      const html = testSheet(t)
      assert.ok(html.includes('mood="' + group + '" scene="' + key + '"'))
      assert.ok(!html.includes('undefined'))
    }
  }
})

import { roofWind, windMotion } from '../src/hut-wind.js'
test('Wind direction, gusts and strength affect only the test figure',()=>{
  const t=trial({energy:80,comfort:80,affection:80,interest:80})
  changeTrial(t,'scene','tanzen')
  changeTrial(t,'wind',55)
  changeTrial(t,'bearing',90)
  changeTrial(t,'gust',90)
  assert.match(testSheet(t),/Bad Hair Day · Wind aus O ←/)
  assert.equal(t.scene,'tanzen')
  const motion=(degrees,speed=50)=>windMotion(roofWind('cloudy',{wind_speed_unit:'km/h',wind_speed:speed,wind_bearing:degrees}))
  assert.match(motion(270)['--blow'],/translate\([1-9]/)
  assert.match(motion(90)['--blow'],/translate\(-[1-9]/)
  assert.match(motion(180)['--blow'],/px,-[1-9]/)
  assert.match(motion(0)['--blow'],/px,[1-9]/)
  assert.ok(parseInt(motion(0,100)['--wind-period'])<parseInt(motion(0)['--wind-period']))
})
