import test from 'node:test'
import assert from 'node:assert/strict'
import { recollections, bubble, thoughts } from '../src/hut-thoughts.js'

test('Memory distinguishes actual days and never assumes yesterday',()=>{
  assert.deepEqual(recollections(),[])
  const memory={facts:[{age:1,shoves:2},{age:0,pets:3},{age:5,stress:true}]}
  const lines=recollections(memory)
  assert.match(lines[0],/Gestern 2-mal/)
  assert.match(lines[1],/Heute 3-mal/)
  assert.match(lines[2],/Vor 5 Tagen/)
  assert.doesNotMatch(bubble({text:'<script> &'}),/<script>/)
  assert.ok(thoughts({memory},'Fröhlich'))
})

test('Cloud thoughts come from the daily memory without an AI service call',t=>{
  t.mock.method(Math,'random',()=>0.99)
  const daily='Mein Dach träumt vom Meer.'
  const life={memory:{thoughts:[daily]}}
  assert.equal(thoughts(life,'Entspannt'),daily)
  assert.notEqual(thoughts(life,'Entspannt','',[daily]),daily)
})

import { sayings } from '../src/hut-sayings.js'
test('General thoughts fit the cloud and skip used lines',()=>{
  assert.equal(new Set(sayings).size,272)
  assert.ok(sayings.every(line=>line.length<=54 && line.trim() && !/[<>{}]/.test(line)))
  const recent=[]
  for(let i=0;i<sayings.length+9;i++){
    const line=thoughts({},'Entspannt','',recent)
    assert.ok(!recent.includes(line))
    recent.push(line)
  }
  assert.ok(sayings.every(line=>recent.includes(line)))
})

import { pushThoughts } from '../src/hut-push-thoughts.js'
import { thoughtDeck, petThoughts } from '../src/hut-pet-thoughts.js'
for(const [action,lines] of [['pet',petThoughts],['push',pushThoughts],['air',airLines]])
test(action+' cycles through 100 short replies before repeating',()=>{
  const deck=thoughtDeck(lines)
  let last
  for(let cycle=0;cycle<3;cycle++){
    assert.notEqual(deck.peek(),last)
    const seen=new Set()
    for(let i=0;i<100;i++){
      last=deck.peek()
      assert.equal(deck.peek(),last)
      assert.ok(last.length<=54)
      seen.add(last)
      deck.shown()
    }
    assert.equal(seen.size,100)
    assert.deepEqual(seen,new Set(lines))
  }
})

import { airThought, airLines } from '../src/hut-air-thoughts.js'
test('Air thoughts use the affected room and respect ventilation advice',()=>{
  const lines=airLines.map(line=>airThought({airRoom:'Ben',personalRoom:true,canVent:true},line))
  assert.equal(lines[0],'Bei Ben kann man die Luft schon schneiden. Fenster auf!')
  for(const airRoom of ['Ben','Wohnzimmer','Küche','Wohn- & Esszimmer']){
    const texts=airLines.map(line=>airThought({airRoom,canVent:false},line))
    assert.equal(new Set(texts).size,100)
    for(const text of texts){
      assert.ok(text.length<=60)
      assert.ok(text.includes(airRoom))
      assert.doesNotMatch(text,/Fenster auf/)
    }
  }
})

import { accessThoughts } from '../src/hut-access-thoughts.js'
test('Access reminders rotate separately and stay short',()=>{
  assert.equal(new Set(Object.values(accessThoughts).flat()).size,100)
  for(const lines of Object.values(accessThoughts)){
    const deck=thoughtDeck(lines)
    const shown=lines.map(()=>{
      const text=deck.peek()
      assert.ok(text.length<=60)
      deck.shown()
      return text
    })
    assert.deepEqual(new Set(shown),new Set(lines))
  }
})

import {voices,tone,voicedLines} from '../src/hut-tone.js'
test('Mood selects matching diary groups and skips recent local thoughts',()=>{
  const daily=Array.from({length:50},(_,i)=>'Gedanke '+i)
  for(const [score,mood,key,start] of [[4,'Mürrisch','sour',0],[7,'Fröhlich','sweet',25]]){
    assert.equal(tone(score),key)
    const recent=[]
    for(let i=0;i<20;i++){
      const line=thoughts({},mood,'',recent)
      assert.ok(voices[key].includes(line)&&!recent.includes(line)&&line.length<=54)
      recent.push(line)
    }
    assert.deepEqual(voicedLines(key,{memory:{thoughts:daily}}).slice(voices[key].length),daily.slice(start,start+15))
    assert.deepEqual(voicedLines(key,{memory:{thoughts:daily.slice(1)}}),voices[key])
  }
})

import { badHairDay } from '../src/hut-thoughts.js'
test('Wind and gusts trigger tousled curls independently of the calendar',()=>{
  for(const state of ['windy','windy-variant','storm','stormy']) assert.equal(badHairDay(state),true)
  const weather={wind_speed_unit:'km/h',wind_speed:26,wind_gust_speed:39}
  assert.equal(badHairDay('cloudy',weather),false)
  assert.equal(badHairDay('rainy',{...weather,wind_speed:39.9,wind_gust_speed:59.9}),false)
  assert.equal(badHairDay('cloudy',{...weather,wind_speed:40}),true)
  assert.equal(badHairDay('cloudy',{...weather,wind_gust_speed:60}),true)
  assert.equal(badHairDay('unavailable',{...weather,wind_speed:80}),false)
  assert.equal(badHairDay('sunny',{wind_speed_unit:'m/s',wind_speed:12}),true)
  assert.equal(badHairDay('cloudy',{wind_speed_unit:'mph',wind_gust_speed:38}),true)
  assert.equal(badHairDay('lightning-rainy'),false)
})

import {personalDecks, personalLine} from '../src/hut-personal.js'
test('Named pet and push reactions rotate independently and bind the current actor',()=>{
  const decks=personalDecks()
  const seen=new Set()
  for(const deck of Object.values(decks)){
    let last
    for(let i=0;i<100;i++){
      const text=personalLine(deck,'Alex')
      assert.equal(personalLine(deck,'Kim'),text.replace('Alex','Kim'))
      assert.ok(text.includes('Alex') && !text.includes('@'))
      assert.ok(personalLine(deck,'A'.repeat(18)).length<=60)
      seen.add(text)
      last=text
      deck.shown()
    }
    assert.notEqual(personalLine(deck,'Alex'),last)
  }
  assert.equal(seen.size,200)
})
