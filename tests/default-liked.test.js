import test from 'node:test'
import assert from 'node:assert/strict'
import {defaultLikedPlayback} from '../src/music-account.js'
import {mediaAction} from '../src/media-actions.js'
import {libraryAction} from '../src/music-library.js'

function setup(){
  const calls=[]
  const account={id:'me',username:'personal',liked:'spotify--one://playlist/liked_songs-spotify--one',expires:Infinity,
    call:async(cmd,args)=>{calls.push([cmd,args]); return []}}
  const C={players:{room:{sonos:true,music:{entity:'ma'}}},account,musicUser:'me',personalMusic:true,likedPlaylist:account.liked}
  const attrs={room:{},ma:{}}
  const m={C,S:{online:true},missing:()=>false,state:()=> 'idle',attr:id=>attrs[id]}
  const host={m,hass:{user:{id:'me'},callService:async(...args)=>calls.push(args)},queue(){},detail:['media','room']}
  return {host,m,attrs,calls}
}
test('empty player starts only the connected user’s liked playlist once',async()=>{
  const {host,calls,m}=setup()
  await Promise.all([mediaAction(host,'play','room'),mediaAction(host,'play','room')])
  assert.deepEqual(calls,[['music_assistant','play_media',{entity_id:'ma',media_id:m.C.account.liked,enqueue:'replace',shuffle:false,username:'personal'}]])
})
test('default never takes over a selection, a queue or paused music',()=>{
  const {m,attrs}=setup()
  for (const data of [{media_title:'Song'},{source:'Radio'},{queue_size:3},{media_playlist:'Jazz'},{group_members:['other','room']}]) {
    attrs.room=data
    assert.equal(defaultLikedPlayback(m,'room'),false)
  }
  attrs.room={}
  attrs.ma.active_queue='queue'
  assert.equal(defaultLikedPlayback(m,'room'),false)
  attrs.ma={}
  m.state=()=> 'paused'
  assert.equal(defaultLikedPlayback(m,'room'),false)
})
test('clearing search without a category falls back to liked songs',async()=>{
  const {host,m,calls}=setup()
  m.S.mpTab='library'
  m.S.library={id:'room',items:[],query:'Song'}
  host.$=()=>({value:''})
  await libraryAction(host,'search')
  assert.equal(m.S.library.category,'liked')
  assert.equal(calls[0][1].item_id,'liked_songs-spotify--one')
})
