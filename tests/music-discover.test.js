import test from 'node:test'
import assert from 'node:assert/strict'
import {libraryView,libraryAction} from '../src/music-library.js'
import {requestFor} from '../src/music-discover.js'

function setup() {
  const song = name => ({name,artists:[{name:'Band'}],uri:'spotify://track/'+name,media_type:'track'})
  const parent = {id:'room',items:[song('Known')],songs:[song('Known'),song('Hidden')],category:'liked'}
  const S = {library:parent,mpTab:'library',online:true}
  const C = {personalMusic:true,musicUser:'one',account:{id:'one',username:'ma-user',provider:'private1',expires:Infinity},players:{room:{music:{entry:'ma'}}}}
  const m = {S,C,missing:()=>false,esc:String}
  const calls = []
  let value
  const hass = {user:{id:'one'},async callWS(msg) {
    calls.push(msg)
    if (msg.type==='frontend/get_user_data') return {value}
    if (msg.type==='frontend/set_user_data') { value=msg.value; return }
    if (msg.domain==='ai_task') return {response:{data:'Band|Hidden|why\nBand|New|reason\nBand|New|dup\nBand|Fake|reason\nOther|Newer|reason'}}
    assert.equal(msg.service,'search')
    assert.equal(msg.service_data.username,'ma-user')
    const {name,artist} = msg.service_data
    return {response:{tracks:[{...song(name==='Fake'?'wrong':name),artists:[{name:artist}]}]}}
  }}
  const host={m,hass,queue(){},detail:['media','room'],$:()=>({scrollTop:321})}
  return {host,S,parent,calls,act:(a,b)=>libraryAction(host,a,b),html:()=>libraryView(m)}
}
test('Discover is opt in, matches songs, filters the entire playlist and restores scroll',async()=>{
  const {act,html,S,parent,calls} = setup()
  assert.match(html(),/ml:discover/)
  await act('discover')
  assert.equal(calls.length,0)
  assert.match(html(),/Überrasch mich/)
  await act('mode','0')
  assert.deepEqual(S.library.items.map(t=>t.name),['New','Newer'])
  assert.match(html(),/ml:add:0/)
  assert.match(html(),/ml:next:0/)
  await act('like','0')
  await act('dislike','1')
  assert.deepEqual(calls.at(-1).value.votes,[['Band','New',1],['Other','Newer',-1]])
  assert.equal(calls.at(-1).key,'huettchen_music_private1')
  await act('like','0')
  assert.equal(calls.at(-1).value.votes.length,1)
  await act('mode','2')
  assert.match(calls.filter(c=>c.domain==='ai_task').at(-1).service_data.instructions,/Newer",-1/)
  assert.equal(S.library.items.length,0)
  await act('up')
  assert.equal(S.library,parent)
  assert.equal(parent.scroll,321)
})
test('Playlist discovery excludes existing artists in mode two',async()=>{
  const {act,S,parent,html}=setup()
  delete parent.songs
  parent.collection={media_type:'playlist',name:'List',uri:'spotify://playlist/id'}
  await act('discover')
  await act('mode','1')
  assert.deepEqual(S.library.items.map(t=>t.name),['Newer'])
  assert.match(html(),/ml:like:0/)
})
test('Only bounded music metadata goes to OpenAI',()=>{
  const req=requestFor(Array(500).fill({name:'Title',uri:'secret'}),2,{votes:[],recent:[]})
  assert.equal(req.instructions.match(/Title/g).length,32)
  assert.doesNotMatch(req.instructions,/secret/)
})
test('playing keeps discovery open and last suggestions reopen without another AI request',async()=>{
  const {host,S,act,html,calls}=setup()
  host.m.attr=()=>({})
  host.hass.callService=async(domain,service,data)=>{
    assert.deepEqual(data.media_id,['spotify://track/New','spotify://track/Newer'])
    assert.equal(data.shuffle,false)
    assert.equal(data.enqueue,'replace')
    assert.equal(data.username,'ma-user')
  }
  await act('discover')
  await act('mode','0')
  await act('like','0')
  const view=S.library
  await act('play','0')
  assert.equal(S.mpTab,'library')
  assert.equal(S.library,view)
  assert.equal(view.error,'')
  await act('up')
  assert.match(html(),/ml:last/)
  delete S.lastDiscovery
  const {loadLast}=await import('../src/music-discover.js')
  await loadLast(host)
  await act('last')
  assert.equal(S.library.items[0].vote,1)
  assert.equal(S.library.items[0].name,'New')
  assert.equal(calls.filter(c=>c.domain==='ai_task').length,1)
  await act('up')
  host.m.C.account.provider='private2'
  assert.doesNotMatch(html(),/ml:last/)
})
test('discovery queues only the selected song and following songs, with a live playback indicator',async()=>{
  const {host,S,act,html}=setup()
  let state='playing'
  const a={media_title:'Newer',media_artist:'Other'}
  host.m.state=()=>state
  host.m.attr=()=>a
  let sent
  host.hass.callService=async(domain,service,data)=>{sent=data}
  await act('discover')
  await act('mode','0')
  const ids=['a','b','c'].map(x=>x.repeat(22))
  S.library.items.push({name:'Last',artists:[{name:'Third'}],media_type:'track'})
  S.library.items.forEach((t,i)=>{t.uri='spotify://track/'+ids[i]})
  await act('play','1')
  assert.deepEqual(sent.media_id,S.library.items.slice(1).map(t=>t.uri))
  assert.match(html(),/md-playing.*?<\/i><\/span><span><b>Newer</)
  a.media_content_id='x-sonos-spotify:spotify%3atrack%3a'+ids[2]+'?sid=9'
  assert.equal(html().split('md-playing').length,2)
  assert.match(html(),/md-playing[^]*?<\/i><\/span><span><b>Last</)
  state='paused'
  assert.doesNotMatch(html(),/md-playing/)
  await act('play','2')
  assert.deepEqual(sent.media_id,[S.library.items[2].uri])
})
