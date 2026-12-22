import test from 'node:test'
import assert from 'node:assert/strict'
import { bindLivingRoom, startStage } from '../src/speaker-start.js'
import { model } from '../src/model.js'
import config from '../src/config.js'
import { openPlayer, syncMedia } from '../src/media-actions.js'
import { mini, mediaView } from '../src/media-view.js'
const id='media_player.wohnzimmer', ma=id+'_2', plug='switch.tasmota_tv_1'
const old='2026-01-01T10:00:00Z', now='2026-01-01T11:00:00Z'
function setup() {
  const c=structuredClone(config)
  c.radioGroup=[]
  c.players={[id]:{name:'Wohnzimmer',settings:{},sonos:true,music:{entity:ma},wakeActivity:'WZ Sonos'}}
  bindLivingRoom(c.players,{[plug]:{}})
  const p=c.players[id].start
  const m=model(c), states=m.S.entities, calls=[]
  m.S.online=true
  states[plug]={state:'off',last_changed:old}
  states[p.automation]={state:'on',attributes:{current:0}}
  states[p.activity]={state:'WZ Sonos'}
  states[p.receiver]={state:'on'}
  states[p.avr]={state:'on',attributes:{source:'SONOS'}}
  for(const k of [id,ma]) states[k]={state:'playing',last_updated:old,attributes:{media_title:'Alter Titel',source:'Spotify',active_queue:'queue'}}
  const host={m,detail:['media',id],queue(){},hass:{states,services:{},callService:async(...a)=>calls.push(a)}}
  return {m,p,states,calls,host}
}
test('Steckdose hat Vorrang vor altem Sonos- und MA-Status, auch nach Kaltstart',()=>{
  const {m,p,states,calls,host}=setup()
  assert.ok(m.monitored.has(plug))
  syncMedia(host)
  assert.equal(calls.length,0)
  assert.equal(startStage(m,id),'Steckdose')
  assert.match(mini(m),/Aus · Einschalten/)
  assert.doesNotMatch(mediaView(host,id),/Alter Titel/)
  openPlayer(host,id)
  openPlayer(host,id)
  try {
    assert.deepEqual(calls,[['input_button','press',{entity_id:p.button}]])
    states[plug]={state:'on',last_changed:now}
    syncMedia(host)
    assert.equal(startStage(m,id),'Sonos Connect')
    states[ma].last_updated=now
    assert.ok(m.missing(id))
    states[ma].state='unavailable'
    states[id]={state:'idle',last_updated:now,attributes:{}}
    assert.equal(startStage(m,id),'Music Assistant')
    states[ma]={state:'paused',last_updated:now,attributes:{source:'Spotify'}}
    syncMedia(host)
    syncMedia(host)
    assert.deepEqual(calls,[['input_button','press',{entity_id:p.button}]])
    assert.equal(m.S.mpTab,'library')
    assert.equal(m.S.library.id,id)
    assert.equal(m.S.speakerWake,null)
  } finally {clearTimeout(m.S.speakerWake?.timer)}
})
test('keine Wiedergabe beim Schließen oder bei einem laufenden Titel',()=>{
  for (const close of [true,false]){
    const {host,states,calls}=setup()
    openPlayer(host,id)
    if(close)host.detail=null
    states[plug].state='on'
    states[ma].state='paused'
    syncMedia(host)
    assert.equal(calls.length,1)
  }
})
test('fehlender MA-Player löst keinen zweiten Strom- oder Hub-Befehl aus',()=>{
  const {host,states,calls,m}=setup()
  states[plug].state='on'
  states[ma].state='unavailable'
  openPlayer(host,id)
  try {assert.deepEqual(calls,[['homeassistant','update_entity',{entity_id:[id,ma]}]])}
  finally {clearTimeout(m.S.speakerWake?.timer)}
})
test('frisch verbundener Connect in MA öffnet Auswahl ohne alten Titel und ohne Play',()=>{
  const {m,p,states,calls,host}=setup()
  openPlayer(host,id)
  try {
    states[plug]={state:'on',last_changed:now}
    states[id]={state:'unavailable',last_changed:now,attributes:{}}
    const fresh='2026-01-01T11:01:00Z'
    Object.assign(states[ma],{state:'idle',last_updated:fresh,last_changed:old})
    syncMedia(host)
    assert.equal(startStage(m,id),'Sonos Connect')
    states[ma].last_changed=fresh
    syncMedia(host)
    assert.equal(m.S.mpTab,'library')
    assert.equal(m.attr(id).media_title,undefined)
    assert.deepEqual(calls,[['input_button','press',{entity_id:p.button}]])
    states[plug].state='off'
    assert.ok(m.missing(id))
  } finally {clearTimeout(m.S.speakerWake?.timer)}
})

import { preparedRows } from '../src/music-library.js'
test('Vorgeladene Lieblingssongs nur für dasselbe bestätigte Konto und vor Ablauf',()=>{
  const account={id:'a',provider:'one',liked:'one://playlist/likes',expires:Date.now()+60000}
  const likes={account,rows:[{name:'Track'}]}
  assert.equal(preparedRows(likes,{...account}),likes.rows)
  for(const key of ['id','provider','liked'])
    assert.equal(preparedRows(likes,{...account,[key]:'other'}),undefined)
  account.expires=0
  assert.equal(preparedRows(likes,account),undefined)
  assert.equal(preparedRows(undefined,account),undefined)
})
