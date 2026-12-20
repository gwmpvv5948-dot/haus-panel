import test from 'node:test'
import assert from 'node:assert/strict'
import {likeCurrent,playerHeart,saveSong} from '../src/music-save.js'
const id = 'a'.repeat(22)
const provider = 'spotify--one'
const liked = provider+'://playlist/liked_songs-'+provider
const uri = provider+'://track/'+id
function setup() {
  const calls=[]
  const account={provider,liked,id:'one',username:'robin',expires:Infinity,call:async(cmd,args)=>{
    calls.push([cmd,args])
    if(cmd==='music/playlists/playlist_tracks')return [{uri,name:'Song'}]
    if(cmd==='music/get_library_item')return {item_id:'10',is_editable:true,provider_mappings:[{provider_instance:provider,item_id:'abc'}]}
    if(cmd==='music/playlists/add_playlist_tracks')return {id:'task',status:'pending'}
    if(cmd==='tasks/get')return {status:'success'}
  }}
  const a={media_title:'Song',media_artist:'Artist',media_content_id:'x-sonos-spotify:spotify%3atrack%3a'+id+'?sid=9'}
  const m={S:{},C:{players:{room:{music:{entry:'ma'}}},musicUser:'one',personalMusic:true,account},attr:()=>a}
  const notices=[]
  const host={m,hass:{user:{id:'one'}},detail:['media','room'],queue(){},toast(msg){notices.push(msg)}}
  return {host,a,calls,account,notices}
}
test('player saves exactly once and only fills the heart after Spotify confirmation',async()=>{
  const {host,a,calls}=setup()
  const heart=()=>playerHeart(host.m,'room',a)
  assert.match(heart(),/data-saved="false"/)
  const pending=likeCurrent(host,'room')
  assert.match(heart(),/Wird gespeichert/)
  await likeCurrent(host,'room')
  await pending
  assert.match(heart(),/data-saved="true"/)
  await likeCurrent(host,'room')
  assert.deepEqual(calls[0],['music/library/add_item',{item:uri}])
  assert.equal(calls.length,2)
  assert.equal(calls[1][1].force_refresh,true)
  a.media_content_id='other'
  assert.match(heart(),/data-saved="false"/)
})
test('unverified saves, foreign lists and ambiguous songs never show success',async()=>{
  const {host,a,account,calls,notices}=setup()
  const t={uri}
  await assert.rejects(saveSong({...account,call:async()=>[]},{songs:[],items:[]},t,()=>true,async()=>{}),/unconfirmed/)
  assert.ok(!t.saved)
  await assert.rejects(saveSong(account,{collection:{uri:'spotify--two://playlist/abc'}},t,()=>true),/readonly/)
  a.media_content_id=''
  host.hass.callWS=async()=>({response:{tracks:[uri,uri.replaceAll('a'.repeat(22),'b'.repeat(22))].map(uri=>({uri,name:'Song',artists:[{name:'Artist'}]}))}})
  await likeCurrent(host,'room')
  assert.match(notices[0],/eindeutiger/)
  assert.equal(calls.length,0)
})
test('editable playlist waits for task and refreshes the source',async()=>{
  const {account,calls}=setup()
  const t={uri}, parent={collection:{uri:'library://playlist/10'}}
  await saveSong(account,parent,t,()=>true,async()=>{})
  assert.deepEqual(calls[1],['music/playlists/add_playlist_tracks',{db_playlist_id:'10',uris:[uri]}])
  assert.equal(calls[2][0],'tasks/get')
  assert.equal(t.saved,true)
  assert.equal(parent.items[0].uri,uri)
})
