import test from 'node:test'
import assert from 'node:assert/strict'
import {libraryView,libraryAction} from '../src/music-library.js'
import {requestFor,tasteSample,tasteProfile} from '../src/music-discover.js'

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
  await act('refreshMode')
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
  await act('refreshMode')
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
  await act('refreshMode')
  assert.deepEqual(S.library.items.map(t=>t.name),['Newer'])
  assert.match(html(),/ml:like:0/)
})
test('Only bounded music metadata goes to OpenAI',()=>{
  const req=requestFor(Array.from({length:500},(_,i)=>({name:'Title'+i,uri:'secret'})),2,{votes:[],recent:[]})
  assert.equal(req.instructions.match(/Title/g).length,80)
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
  await act('refreshMode')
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
  assert.match(html(),/class="ml-find"/)
  assert.match(html(),/class="ml-tabs"/)
  assert.doesNotMatch(html(),/ml:up|class="ml-album"/)
  assert.match(html(),/md-modes compact inline-modes/)
  assert.equal(html().match(/data-action="ml:mode:/g).length,3)
  assert.match(html(),/class="current" data-action="ml:last"/)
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
  await act('refreshMode')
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
test('all discovery modes use Sol, distinct song counts and the latest 32 explicit votes',()=>{
  const song={name:'One',artists:[{name:'Band'}]}
  const votes=Array.from({length:40},(_,i)=>['Artist','Vote'+i,i%2?1:-1])
  for(const [mode,label] of ['Passend','Entdecken','Überrasch mich'].entries()){
    const request=requestFor([song,song,{...song,name:'Two'}],mode,{votes,recent:[]})
    assert.equal(request.entity_id,'ai_task.huttchen_gedanken')
    assert.ok(request.instructions.includes('Modus '+label))
    const data=JSON.parse(request.instructions.split(']: ').at(-1))
    assert.deepEqual(data.TitelProInterpret,[['Band',2]])
    assert.deepEqual(data.Liste.slice(0,2),[['Band','One'],['Band','Two']])
    assert.deepEqual(data.Liste.slice(2),votes.filter(v=>v[2]===1).slice(-10).reverse().map(v=>v.slice(0,2)))
    assert.deepEqual(data.Wertungen,votes.slice(-32))
  }
})
test('repeat artists move behind new ones, only one title per artist is shown',async()=>{
  const {act,S,host}=setup()
  const call=host.hass.callWS
  host.hass.callWS=async msg=>{
    if(msg.type==='frontend/get_user_data')return {value:{recent:[['Band','Earlier']]}}
    if(msg.domain==='ai_task')return {response:{data:'Band|New|why\nOther|Newer|why\nBand|Another|why'}}
    return call(msg)
  }
  await act('discover')
  await act('mode','0')
  await act('refreshMode')
  assert.deepEqual(S.library.items.map(t=>t.name),['Newer','New'])
})

test('taste quotas, distinct rare artists, dated additions and new random selection',()=>{
  const tracks=Array.from({length:300},(_,i)=>({name:'Song'+i,artists:[{name:i<200?'Favorite'+i%4:'Rare'+i}]}))
  tracks[299].added_at='2026-12-01'
  const votes=Array.from({length:15},(_,i)=>['Discovery','Liked'+i,1])
  const pick=()=>tasteSample(tracks,votes).Liste
  const list=pick()
  assert.equal(list.length,80)
  assert.equal(new Set(list.map(x=>JSON.stringify(x))).size,80)
  assert.equal(list[0][1],'Song299')
  assert.equal(list[19][1],'Song18')
  assert.equal(list[20][1],'Liked14')
  assert.ok(list.slice(30,50).every(([a])=>a.startsWith('Favorite')))
  assert.ok(list.slice(50,60).every(([a])=>a.startsWith('Rare')))
  assert.notDeepEqual(list.slice(60),pick().slice(60))
  assert.equal(tasteSample(tracks).Liste.length,80)
})
test('full liked library, incremental refresh, deletes, separate provider cache and cancellation',async()=>{
  const rows=Array.from({length:805},(_,i)=>({name:'Track'+i,artists:[{name:'Band'}],uri:'secret'}))
  const cache=new Map(),calls=[]
  const hass={async callWS(msg){
    if(msg.type==='frontend/get_user_data')return {value:cache.get(msg.key)}
    if(msg.type==='frontend/set_user_data')return cache.set(msg.key,msg.value)
    assert.doesNotMatch(msg.service_data.instructions,/secret/)
    calls.push(JSON.parse(msg.service_data.instructions.split('alt nach neu: ')[1]))
    return {response:{data:'rock'}}
  }}
  const run=(key='one',active=()=>true)=>tasteProfile(hass,key,rows,active,()=>{})
  assert.deepEqual(await run(),[[400,'rock'],[400,'rock'],[5,'rock']])
  assert.equal(new Set(calls.flat().map(x=>x[1])).size,805)
  await run()
  assert.equal(calls.length,3)
  rows.unshift({name:'New'})
  await run()
  assert.equal(calls.length,4)
  assert.equal(calls.at(-1).length,6)
  rows.splice(0,6)
  assert.equal((await run()).length,2)
  await run('two')
  assert.equal(calls.length,6)
  await run('three',()=>false)
  assert.equal(calls.length,6)
})

test('mode switches reuse saved lists after reload and only refreshMode requests music',async()=>{
  const {act,host,S,html,calls}=setup()
  const call=host.hass.callWS
  let count=0
  host.hass.callWS=async msg=>{
    if(msg.domain==='ai_task') return {response:{data:'Artist'+(++count)+'|Song'+count+'|why'}}
    return call(msg)
  }
  await act('discover')
  for(const mode of ['0','1','2']){
    await act('mode',mode)
    assert.equal(count,+mode)
    assert.equal(S.library.items.length,0)
    assert.match(html(),/ml:refreshMode/)
    await act('refreshMode')
    assert.equal(S.library.items[0].name,'Song'+count)
  }
  await act('up')
  delete S.lastDiscovery
  const {loadLast}=await import('../src/music-discover.js')
  await loadLast(host)
  await act('last')
  const before=calls.length
  for(const mode of ['1','2','0','0']){
    await act('mode',mode)
    assert.equal(S.library.items[0].name,'Song'+(+mode+1))
  }
  assert.equal(count,3)
  assert.equal(calls.length,before)
  await act('refreshMode')
  assert.equal(count,4)
  await act('mode','1')
  assert.equal(S.library.items[0].name,'Song2')
  await act('mode','0')
  assert.equal(S.library.items[0].name,'Song4')
})

test('music search visualization is scoped to active recommendations',async()=>{
  const {act,html,S}=setup()
  await act('discover')
  await act('mode','0')
  assert.doesNotMatch(html(),/md-spectrum/)
  const pending=act('refreshMode')
  await Promise.resolve()
  assert.match(html(),/md-spectrum/)
  assert.ok(html().includes(S.library.progress))
  await pending
  assert.doesNotMatch(html(),/md-spectrum/)
})

test('similar songs use only one seed, keep each mode and preserve standard discovery',async()=>{
  const {host,S,act,html,parent}=setup()
  const {openSimilar,songSeed,loadLast}=await import('../src/music-discover.js')
  const base=host.hass.callWS, db=new Map(), prompts=[]
  const standard=S.lastDiscovery={key:'huettchen_music_private1',memory:{votes:[],recent:[]}}
  host.m.C.account.liked='spotify://playlist/private'
  host.m.C.account.call=()=>assert.fail('liked songs must stay out of this request')
  host.hass.callWS=async msg=>{
    if(msg.type==='frontend/get_user_data')return {value:structuredClone(db.get(msg.key))}
    if(msg.type==='frontend/set_user_data'){db.set(msg.key,structuredClone(msg.value));return}
    if(msg.domain==='ai_task'){
      prompts.push(msg.service_data.instructions)
      return {response:{data:'Band|Known|original\nBand|Related'+prompts.length+'|bass\nOther|Another|tempo'}}
    }
    return base(msg)
  }
  const seed=songSeed(parent.items[0])
  await openSimilar(host,seed)
  assert.match(html(),/Klangzwillinge/)
  assert.match(html(),/ml:up/)
  assert.match(html(),/Gleicher Vibe/)
  assert.match(html(),/Geheimtipps/)
  for(const [i,title] of ['Klangzwillinge','Gleicher Vibe','Geheimtipps'].entries()){
    await act('mode',String(i))
    assert.equal(prompts.length,i)
    await act('refreshMode')
    assert.ok(prompts[i].includes(title))
    assert.match(prompts[i],/"Titel":"Known","Interpret":"Band"/)
    assert.doesNotMatch(prompts[i],/Hidden|Lieblingsprofil|Wertungen|spotify:|Related/)
    assert.equal(S.library.items[0].name,'Related'+(i+1))
  }
  await act('like','0')
  assert.equal(S.lastDiscovery,standard)
  await act('up')
  assert.equal(S.library,parent)
  delete S.lastSeed
  await loadLast(host)
  assert.match(html(),/ml:lastSeed/)
  await act('lastSeed')
  assert.match(html(),/class="ml-find"/)
  assert.match(html(),/class="ml-tabs"/)
  assert.doesNotMatch(html(),/ml:up|class="ml-album"/)
  assert.match(html(),/md-modes compact inline-modes/)
  assert.equal(html().match(/data-action="ml:mode:/g).length,3)
  assert.match(html(),/class="current" data-action="ml:lastSeed"/)
  assert.equal(S.library.items[0].vote,1)
  await act('mode','0')
  assert.equal(S.library.items[0].name,'Related1')
  S.lastDiscovery={key:standard.key,memory:{votes:[],last:{mode:0,items:[parent.items[0]]}}}
  await act('last')
  assert.match(html(),/class="current" data-action="ml:last"/)
  assert.equal(S.library.items[0].name,'Known')
  await act('lastSeed')
  assert.match(html(),/class="current" data-action="ml:lastSeed"/)
  assert.equal(S.library.parent,parent)
  assert.equal(prompts.length,3)
  await act('up')
  await openSimilar(host,songSeed(parent.songs[1]))
  assert.equal(S.library.items.length,0)
})
test('similar tracks accept player, album and queue metadata and return to the player',async()=>{
  const {openSimilar,songSeed}=await import('../src/music-discover.js')
  const {host,S,act}=setup()
  const track=songSeed({media_title:'Song',media_artist:'Artist'})
  assert.deepEqual(track,songSeed({title:'Song',artists:[{name:'Artist'}]}))
  assert.deepEqual(track,songSeed({name:'Song',artist:'Artist'}))
  S.mpTab=''
  S.library=null
  await openSimilar(host,track)
  await act('up')
  assert.equal(S.mpTab,'')
  assert.equal(S.library,null)
})
