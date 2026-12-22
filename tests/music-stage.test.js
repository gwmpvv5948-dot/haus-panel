import test from 'node:test'
import assert from 'node:assert/strict'
import {parseLyrics,lookupLyrics,lyricsView,lyricPosition} from '../src/live-lyrics.js'
import {partyAction,partyCode,partyView} from '../src/music-party.js'
import {mediaAction} from '../src/media-actions.js'

test('lyrics handle repeated LRC timestamps, offsets, enhanced timing and plain text',()=>{
  const text='[offset:+100]\n[00:05.30][00:19.1]<00:05.3>Line B\n[00:01.00]Line A'
  const result=parseLyrics(['',text])
  assert.deepEqual(result.lines.map(l=>l.text),['Line A','Line B','Line B'])
  assert.equal(result.lines[0].time,.9)
  assert.equal(parseLyrics(['Plain',null]).plain,'Plain')
  assert.deepEqual(parseLyrics([null,null]).lines,[])
})

test('lyrics for Sonos match artist, title and duration before retrieval',async()=>{
  const data={media_artist:'Band',media_title:'Song',media_duration:150}
  const track={name:'Song',artists:[{name:'Band'}],duration:151}
  const result=await lookupLyrics(async(k,args)=>{
    if(k==='music/search')return {tracks:[{...track,duration:290},track]}
    assert.equal(k,'metadata/get_track_lyrics')
    assert.equal(args.track,track)
    return ['Plain','[00:02.30]Start']
  },data)
  assert.equal(result.lines[0].time,2.3)
})
function fixture(){
  const m={C:{players:{'media_player.speaker':{name:'Wohnzimmer',sonos:true,music:{playerId:'pl1',entity:'ma'}}}},
    S:{online:true},missing:()=>false,attr:()=>({media_position:3,supported_features:2}),state:()=>'paused',esc:String}
  const fields={'.party-name':'Garten','.party-target':'pl1','.party-limit':'5'}
  const host={m,hass:{user:{id:'u',is_admin:true}},detail:['media','media_player.speaker'],queue(){},$:k=>({value:fields[k]})}
  return {host,m}
}
test('tap a synced line seeks the selected player only if supported',async()=>{
  const {m,host}=fixture()
  m.S.mpTab='lyrics'
  m.S.lyric=parseLyrics([null,'[00:04.50]Hi'])
  assert.equal(lyricPosition(m,'media_player.speaker'),3)
  assert.match(lyricsView(m,'media_player.speaker',''),/mp:line:0/)
  const calls=[]
  host.hass.callService=async(...args)=>calls.push(args)
  await mediaAction(host,'line','0')
  assert.deepEqual(calls,[['media_player','media_seek',{entity_id:'media_player.speaker',seek_position:4}]])
  m.attr=()=>({})
  await mediaAction(host,'line','0')
  assert.equal(calls.length,1)
})
test('only explicit admin start grants guests access, QR stays local, karaoke and stop preserve target',async()=>{
  const {m,host}=fixture()
  const config={enabled:true,values:{}}
  const writes=[]
  const run=a=>partyAction(host,'media_player.speaker',a,async()=>async(k,args)=>{
    if(k==='config/providers/get')return config
    if(k==='config/providers/save'){
      writes.push(args.values)
      for (const [k,value] of Object.entries(args.values)) config.values[k]={value}
    }else if(k==='players/all')return [{player_id:'pl1'}]
    else if(k==='party/player')return 'pl1'
    else if(k==='party/url')return 'http://example.test/?join=sample'
    else assert.fail(k)
  })
  await run('party')
  assert.equal(writes.length,0)
  assert.match(partyView(m,'media_player.speaker'),/partyStart/)
  await run('partyStart')
  assert.equal(writes[0].player,'pl1')
  assert.equal(writes[0].add_queue_limit,5)
  assert.equal(writes[0].enable_guest_access,true)
  const html=partyView(m,'media_player.speaker')
  assert.match(html,/<svg/)
  assert.doesNotMatch(html,/join=sample/)
  assert.match(html,/mp:karaoke/)
  await run('partyScreen')
  assert.deepEqual(writes[1],{karaoke_mode:true})
  await run('partyStop')
  assert.deepEqual(writes[2],{enable_guest_access:false})
  assert.equal(m.S.party.svg,'')
  host.hass.user.is_admin=false
  await run('partyStart')
  assert.equal(writes.length,3)
  assert.throws(()=>partyCode('javascript:alert(1)'))
})

test('linked MA playback resolves the exact track behind a Sonos stream',async()=>{
  const {lyricSource}=await import('../src/live-lyrics.js')
  const {m}=fixture()
  const sonos={media_title:'Song',media_artist:'Artist',media_content_id:'http://local/single/stream'}
  const active={...sonos,active_queue:'pl1',media_content_id:'spotify--abc://track/1234567890123456789012'}
  m.attr=k=>k==='ma'?active:sonos
  assert.equal(lyricSource(m,'media_player.speaker'),active)
  const result=await lookupLyrics(async(k,args)=>{
    if(k==='metadata/get_track_lyrics') return [null,'[00:02]Test']
    assert.equal(k,'music/item_by_uri')
    assert.equal(args.uri,active.media_content_id)
    return {name:'Song'}
  },active)
  assert.equal(result.lines.length,1)
  active.media_title='Different'
  assert.equal(lyricSource(m,'media_player.speaker'),sonos)
})

test('active Spotify party shows one shared QR and retains a single fallback',()=>{
  const {m}=fixture()
  m.S.party={state:{enabled:true},catalog:'shared-code',svg:'old-code'}
  const html=partyView(m,'media_player.speaker')
  assert.equal(html.match(/class="party-code"/g).length,1)
  assert.match(html,/shared-code/)
  assert.doesNotMatch(html,/old-code/)
  m.S.party.catalog=''
  assert.match(partyView(m,'media_player.speaker'),/old-code/)
})
