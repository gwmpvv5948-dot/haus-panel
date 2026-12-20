import test from 'node:test'
import assert from 'node:assert/strict'
import {classify,playback,listening} from '../src/hut-media.js'
import {figure} from '../src/hut-scenes.js'

test('Same radio stream and HA music type, only metadata changes',()=>{
  for(const a of [{source:'Radio'},{media_channel:'radioeins'},{media_content_id:'x-rincon-mp3radio://station'}]){
    const scene=media_title=>classify({...a,media_content_type:'music',media_title})
    for(const title of ['"Schenke mir ein" von Sophia Kennedy','„Lied“ von Band','“Song” von Duo'])
      assert.equal(scene(title),'tanzen')
    assert.equal(scene('Zwei auf Eins mit Sven Oswald & Daniel Finger'),'radio')
    assert.equal(scene('Nachrichten um zwölf'),'meldung')
    assert.equal(scene('Werbung'),'reklame')
    assert.equal(scene(''),'radio')
  }
})
test('Explicit source and track types, speech before music and opt out',()=>{
  const data={a:{media_content_id:'spotify:track:abc'},b:{media_content_id:'media-source://tts/test'}}
  const m={hut:{available:['a','b']},state:()=> 'playing',attr:id=>data[id]}
  assert.equal(playback(m),'ansage')
  m.hut.players=['a']
  assert.equal(playback(m),'tanzen')
  m.hut.players=[]
  assert.equal(playback(m),'')
  assert.equal(classify({media_content_id:'spotify:episode:test',media_content_type:'music'}),'lauschen')
  assert.equal(classify({media_content_type:'audiobook'}),'buch')
  assert.equal(classify({source:'TV',media_content_type:'music'}),'video')
  assert.equal(classify({}),'unknown')
  assert.equal(classify({media_content_type:'music'}),'unknown')
  assert.equal(classify({media_title:'"blbla" von xxx'}),'tanzen')
  assert.equal(classify({media_title:'Zwei auf Eins mit Gästen',media_content_type:'music'}),'radio')
  for(const scene of Object.keys(listening)){
    assert.match(figure('fein',scene),/hut-solar/)
  }
})

import {audioLines,audioKey} from '../src/hut-listening-lines.js'
import {tone} from '../src/hut-tone.js'
import {topicsFor} from '../src/hut-topics.js'
test('Six listening scenes each have 50 unique lines in three independent mood decks',()=>{
  const all=Object.values(audioLines).flat()
  assert.equal(all.length,300)
  assert.equal(new Set(all).size,300)
  assert.ok(all.every(line=>line.trim()===line && line.length>0 && line.length<=54))
  const types={radio:'audio',lauschen:'podcast',meldung:'news',ansage:'tts',reklame:'ad',buch:'audiobook'}
  for(const scene of Object.keys(listening)){
    for(const [score,suffix,count] of [[4,'Sour',17],[5,'',15],[6,'',15],[7,'Sweet',18]]){
      const key=audioKey(scene,tone(score))
      assert.equal(key,scene+suffix)
      assert.equal(audioLines[key].length,count)
      const m={C:{},hut:{players:['speaker']},ambience:{mood:score},
        state:id=>id==='speaker'?'playing':'',attr:()=>({source:'Radio',media_content_type:types[scene]})}
      assert.deepEqual(topicsFor(m).filter(k=>Object.hasOwn(audioLines,k)),[key])
    }
  }
})
