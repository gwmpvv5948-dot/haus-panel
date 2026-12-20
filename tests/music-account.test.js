import test from 'node:test'
import assert from 'node:assert/strict'
import { selectAccount, asUser, personalItems } from '../src/music-account.js'
import { libraryAction, libraryView } from '../src/music-library.js'
import { enqueueTrack } from '../src/player-queue.js'
import { favorites } from '../src/media-view.js'

const user = {user_id:'ma1',username:'first',enabled:true}
const links = [{provider_type:'homeassistant',provider_user_id:'ha1',user_id:'ma1'}]
const source = {enabled:true,domain:'spotify',instance_id:'spotify--one',access:{owner:'ma1',sharing:'private'}}
const second = {...source, instance_id:'spotify--two',access:{owner:'ma2',sharing:'private'}}
const account = selectAccount('ha1', user, links, [second,source])
test('select exactly one private provider by linked HA id, never a shared or missing profile', () => {
  assert.equal(account.liked,'spotify--one://playlist/liked_songs-spotify--one')
  for (const list of [[],[second],[source,source],[{...source,access:null}],
    [{...source,access:{owner:'ma1',sharing:'everyone'}}],[{...source,enabled:false}]])
    assert.equal(selectAccount('ha1',user,links,list),null)
  assert.equal(selectAccount('ha2',user,links,[source]),null)
  assert.equal(selectAccount('ha1',{...user,enabled:false},links,[source]),null)
  const m = {C:{personalMusic:true,musicUser:'ha1',account}}
  assert.deepEqual(asUser(m,{username:'other'}),{username:'first'})
  m.C.musicUser = 'ha2'
  assert.throws(()=>asUser(m,{}))
})
test('unlinked users receive setup instructions without any music or playback call', async () => {
  const calls = []
  const host = {detail:['media','room'], queue(){}, m:{S:{online:true},C:{
    personalMusic:true,musicUser:'ha2',players:{room:{music:{entity:'ma'}}}},
    missing:()=>false,esc:String},hass:{user:{id:'ha2'},async callWS(q){calls.push(q.type);throw Error()}}}
  await libraryAction(host,'open')
  assert.match(libraryView(host.m),/Nur ich/)
  assert.ok(calls.every(t=>t.startsWith('supervisor/ingress/')))
})
test('personal playlist uses its provider, personal next uses the verified MA account only', async () => {
  const calls = []
  await personalItems({...account, call:async (cmd,data)=>{calls.push([cmd,data]);return []}},account.liked)
  assert.equal(calls[0][1].provider_instance_id_or_domain,account.provider)
  const m={C:{account,musicUser:'ha1',personalMusic:true,players:{room:{music:{entity:'ma'}}}},
    attr:()=>({active_queue:'q'}),S:{favorites:{room:[{media_class:'playlist'},{media_class:'genre'}]}}}
  const host={m,hass:{callService(...args){calls.push(args)}}}
  await enqueueTrack(host,'room','spotify--one://track/1','One')
  assert.equal(calls[1][2].username,'first')
  m.attr=()=>({queue_position:2})
  await assert.rejects(enqueueTrack(host,'room','spotify--one://track/1','One'),/native-account/)
  assert.equal(calls.length,2)
  assert.deepEqual(favorites(m,'room'),[{media_class:'genre'}])
})
test('Robin and Sonos account 1 only: delayed confirmation retries the read, not the write', async () => {
  const track='6Er3ru3ganWBxk2BuUCkIP'
  const native='x-sonos-spotify:spotify%3atrack%3a'+track+'?sid=9&flags=8232&sn='
  const C={nativeSpotify:{username:'robin',serial:1},account:{...account,username:'robin'},musicUser:'ha1',personalMusic:true,players:{room:{music:{entity:'ma'}}}}
  let reads=0, writes=0, sn=1
  const host={detail:['media','room'],m:{C,attr:k=>k==='room'?{queue_position:1,media_content_id:native+sn}:{}},
    hass:{user:{id:'ha1',is_owner:true},async callService(domain,service,data){
      assert.equal(domain,'media_player')
      assert.equal(data.enqueue,'next')
      writes++
    },async callWS(){return {response:{room:++reads===1 ? [{}] : [{},{media_content_id:native+sn}]}}}}}
  const add=()=>enqueueTrack(host,'room','spotify--one://track/'+track,'Song')
  await add()
  assert.equal(reads,2)
  sn=2
  await assert.rejects(add(),/native-account/)
  sn=1
  const mapping=C.nativeSpotify
  delete C.nativeSpotify
  await assert.rejects(add(),/native-account/)
  C.nativeSpotify=mapping
  host.hass.user.id='ha2'
  await assert.rejects(add(),/native-account/)
  assert.equal(writes,1)
})
test('plus verifies the end of a long personal queue without changing the next song', async () => {
  const calls = [], offsets = []
  const C = {account,musicUser:'ha1',personalMusic:true,players:{room:{music:{entity:'ma'}}}}
  const host={detail:['media','room'],m:{C,attr:()=>({active_queue:'q'})},hass:{
    async callService(domain,service,data){calls.push(data)},
    async callWS({service_data:d}){
      offsets.push(d.offset)
      return {response:{active:true,current_item:{name:'Current'},current_index:4,items:160,
        queue_items:d.offset===159 ? [{media_item:{name:'End',uri:'track/159'}}] : []}}
    },
  }}
  await enqueueTrack(host,'room','track/159','End','add')
  assert.deepEqual(calls,[{entity_id:'ma',media_id:'track/159',username:'first',enqueue:'add'}])
  assert.deepEqual(offsets,[undefined,159])
})
