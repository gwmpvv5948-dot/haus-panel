import test from 'node:test'
import assert from 'node:assert/strict'
import { snapshot, destinations, savePlaylist, selection, playlistView } from '../src/queue-playlist.js'
const key=n=>String(n).padStart(22,'0')
const uri=n=>'spotify://track/'+key(n)
const playlist={item_id:'17',name:'Mix',is_editable:true,provider_mappings:[{provider_instance:'spotify--me',item_id:key(9)}]}
function fixture(n=4) {
  const calls=[],tracks=[]
  const account={provider:'spotify--me',call:async(cmd,args)=>{
    calls.push({cmd,args})
    switch(cmd) {
      case 'player_queues/get':return {items:n,current_index:1,current_item:{queue_item_id:'1'}}
      case 'player_queues/items':return Array.from({length:Math.min(args.limit,n-args.offset)},(_,i)=>({
        queue_item_id:String(args.offset+i),media_item:{name:'Track',uri:uri(args.offset+i)}}))
      case 'music/playlists/create_playlist':
      case 'music/get_library_item':return playlist
      case 'music/playlists/library_items':return [playlist,{...playlist,is_editable:false},{...playlist,provider_mappings:[{provider_instance:'other',item_id:key(8)}]}]
      case 'music/playlists/playlist_tracks':return tracks.map(uri=>({uri}))
      case 'music/playlists/add_playlist_tracks':
        tracks.push(...args.uris)
        return {id:1,status:'pending'}
      case 'tasks/get':return {status:'success'}
      default:throw Error(cmd)
    }
  }}
  const host={m:{attr:()=>({active_queue:'q'}),C:{players:{room:{music:{entity:'ma'}}}}}}
  return {calls,tracks,account,host}
}
const run=(account,v)=>savePlaylist(account,v,()=>true,()=>{},async()=>{})
test('Snapshot loads all pages, saves in order in private provider batches, default starts at current',async()=>{
  const {account,host,calls,tracks}=fixture(505)
  const v={...await snapshot(host,'room',true,account),name:' Mix ',provider:account.provider,range:1,unique:true}
  assert.equal(selection({...v,range:0}).length,505)
  assert.equal(selection({...v,range:2})[0],uri(2))
  assert.equal((await run(account,v)).count,504)
  assert.deepEqual(tracks,Array.from({length:504},(_,i)=>'spotify--me://track/'+key(i+1)))
  const create=calls.find(c=>c.cmd.endsWith('create_playlist'))
  assert.equal(create.args.strict_provider_instance,true)
  assert.equal(create.args.provider_instance_or_domain,account.provider)
  assert.deepEqual(calls.filter(c=>c.args.uris).map(c=>c.args.uris.length),[100,100,100,100,100,4])
})
test('Own editable destinations only, skips existing, honors duplicates and rejects foreign accounts',async()=>{
  for(const unique of [true,false]){
    const {account,tracks}=fixture()
    tracks.push(uri(1))
    const lists=await destinations(account)
    assert.equal(lists.length,1)
    const v={existing:true,lists,choice:'17',range:0,unique,rows:[uri(1),uri(2),uri(2),'radio'],provider:account.provider}
    await assert.rejects(run(account,{...v,provider:'other'}),/account/)
    await assert.rejects(run(account,{...v,lists:[{...lists[0],spotify:key(8)}]}),/target/)
    const result=await run(account,v)
    assert.equal(result.count,unique?1:2)
    assert.equal(result.skipped,1)
    assert.equal(tracks.length,unique?2:3)
  }
})
test('Native Sonos positions, no writes for unsupported tracks and no false confirmation',async()=>{
  const {host,account,calls}=fixture()
  host.m.C.queuePlayers=['room']
  host.hass={services:{shell_command:{haus_sonos_queue:{}}},callWS:async()=>({response:{returncode:0,
    stdout:JSON.stringify({current:2,rows:[{media_content_id:uri(1)},{media_content_id:'x-sonos-spotify:spotify%3atrack%3a'+key(2)}]})}})}
  const v={...await snapshot(host,'room',false,account),range:1,name:'Mix',provider:account.provider}
  assert.equal(v.index,1)
  await assert.rejects(run(account,{...v,rows:['radio','radio']}),/tracks/)
  assert.equal(calls.length,0)
  assert.match(playlistView({S:{playlistDraft:v},esc:String}),/1 Titel/)
  const call=account.call
  account.call=(cmd,args)=>cmd.endsWith('/playlist_tracks')?[]:call(cmd,args)
  await assert.rejects(run(account,v),/unconfirmed/)
  assert.equal(calls.filter(c=>c.args.uris).length,1)
})
test('Limited users verify each batch through Spotify without repeating writes',async()=>{
  const {account,tracks}=fixture()
  const call=account.call
  account.call=async(cmd,args)=>{if(cmd==='tasks/get') throw Error('restricted');return call(cmd,args)}
  const rows=Array.from({length:100},(_,i)=>uri(i)).concat(uri(1),uri(101))
  const result=await run(account,{rows,range:0,provider:account.provider,name:'Mix',unique:false})
  assert.equal(tracks.length,101)
  assert.equal(result.duplicates,1)
})
