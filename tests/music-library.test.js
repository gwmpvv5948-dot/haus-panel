import test from 'node:test'
import assert from 'node:assert/strict'
import { linkMusic, libraryAction, libraryView } from '../src/music-library.js'
const id = 'media_player.wohnzimmer'
const entity = 'media_player.wohnzimmer_music'
function mock() {
  const players = { [id]: { sonos: true } }
  const registry = [
    { entity_id: id, platform: 'sonos', device_id: 'speaker' },
    { entity_id: entity, platform: 'music_assistant', device_id: 'player', config_entry_id: 'ma' },
  ]
  const devices = [
    { id: 'speaker', identifiers: [['sonos', 'RINCON_1']] },
    { id: 'player', identifiers: [['music_assistant', 'pl1']] },
  ]
  linkMusic(players, registry, devices, { [id]: 'pl1' })
  const calls = []
  const album = { name: 'Beispiel', uri: 'library://album/1', media_type: 'album' }
  const host = {
    detail: ['media', id],
    queue() {},
    $() {
      return { value: 'Lied' }
    },
    m: { C: { players }, S: { online: true }, attr: () => ({}), state: () => 'playing', missing: () => false, esc: String },
    hass: {
      async callWS(q) {
        calls.push(q)
        if (q.type === 'media_player/browse_media')
          return { children: [{ title: 'Lied', media_content_id: 'spotify://track/123' }] }
        if (q.service === 'search') return { response: { albums: [album] } }
        return { response: { items: [album] } }
      },
      async callService(...args) {
        calls.push(args)
      },
    },
  }
  return { host, calls }
}
test('library, album contents, queue and playback use the mapped player', async () => {
  const { host, calls } = mock()
  await libraryAction(host, 'open')
  assert.equal(calls[0].service_data.config_entry_id, 'ma')
  assert.equal(calls[0].service_data.limit, 120)
  await libraryAction(host, 'category', 'album')
  assert.match(libraryView(host.m), /Beispiel/)
  await libraryAction(host, 'browse', '0')
  assert.equal(calls.at(-1).entity_id, entity)
  assert.match(libraryView(host.m), /Lied/)
  for (const [action, enqueue] of [
    ['add', 'add'],
    ['next', 'next'],
    ['play', 'replace'],
  ]) {
    await libraryAction(host, action, '0')
    assert.deepEqual(calls.findLast(Array.isArray), [
      'music_assistant',
      'play_media',
      action === 'play'
        ? {
            entity_id: entity,
            media_id: 'library://album/1',
            start_item: 'spotify://track/123',
            shuffle: false,
            enqueue,
          }
        : { entity_id: entity, media_id: 'spotify://track/123', enqueue },
    ])
  }
})
test('search uses the catalog and offline players never redirect playback', async () => {
  const { host, calls } = mock()
  await libraryAction(host, 'open')
  await libraryAction(host, 'search')
  assert.equal(calls[1].service_data.name, 'Lied')
  assert.equal(calls[1].service, 'search')
  host.m.missing = (k) => k === entity
  await libraryAction(host, 'play', '0')
  assert.equal(calls.length, 2)
  assert.match(libraryView(host.m), /nicht erreichbar/)
})
test('liked songs opens the configured playlist directly before Playlists', async () => {
  const { host, calls } = mock()
  host.m.C.likedPlaylist = 'library://playlist/9'
  await libraryAction(host, 'open')
  assert.equal(calls[0].media_content_id, host.m.C.likedPlaylist)
  assert.equal(calls[0].entity_id, entity)
  assert.match(libraryView(host.m), /aria-label="Lieblingssongs"><svg .*fill="currentColor".*Playlists.*Lied/)
  await libraryAction(host, 'category', 'playlist')
  assert.equal(calls.at(-1).service_data.media_type, 'playlist')
})
test('albums use covers and songs stay in rows, including mixed search results', () => {
  const { host } = mock()
  const track = { media_type: 'track', name: 'Song' }
  const album = { media_type: 'album', name: 'Album' }
  const v = (host.m.S.library = { category: 'album', items: [album] })
  assert.match(libraryView(host.m), /ml-list ml-grid/)
  v.items = [track]
  v.collection = album
  assert.doesNotMatch(libraryView(host.m), /ml-grid/)
  v.collection = null
  for (const category of ['track', 'liked', 'queue']) {
    v.category = category
    assert.doesNotMatch(libraryView(host.m), /ml-grid/)
  }
  v.query = 'Test'
  v.items = [track, album]
  assert.match(libraryView(host.m), /<b>Song<\/b>.*ml-grid.*<b>Album<\/b>/)
})
test('liked songs start the ordered playlist at the selected track after paging', async () => {
  const { host, calls } = mock()
  host.m.C.likedPlaylist = 'library://playlist/9'
  host.hass.callWS = async () => ({
    children: Array.from({ length: 145 }, (_, i) => ({
      title: 'Song ' + i,
      media_content_id: 'spotify://track/' + i,
    })),
  })
  await libraryAction(host, 'open')
  assert.equal(host.m.S.library.items.length,120)
  assert.equal(host.m.S.library.more,true)
  await libraryAction(host, 'more')
  assert.equal(host.m.S.library.items.length,145)
  assert.equal(host.m.S.library.more,false)
  assert.equal(new Set(host.m.S.library.items.map(t=>t.uri)).size,145)
  for (const action of ['add', 'next']) {
    await libraryAction(host, action, '133')
    assert.deepEqual(calls.findLast(Array.isArray)[2], {
      entity_id: entity,
      media_id: 'spotify://track/133',
      enqueue: action,
    })
  }
  await libraryAction(host, 'play', '133')
  assert.deepEqual(calls.findLast(Array.isArray)[2], {
    entity_id: entity,
    media_id: 'library://playlist/9',
    enqueue: 'replace',
    start_item: 'spotify://track/133',
    shuffle: false,
  })
})
for (const type of ['album', 'playlist']) {
  test(type + ' starts at the selected track or plays all in order', async () => {
    const { host, calls } = mock()
    const uri = 'spotify://' + type + '/abc'
    host.hass.callWS = async (q) =>
      q.type === 'media_player/browse_media'
        ? {
            children: [1, 2, 3].map((n) => ({
              title: String(n),
              media_content_id: 'spotify://track/' + n,
            })),
          }
        : { response: { items: [{ name: 'Test', media_type: type, uri }] } }
    await libraryAction(host, 'open')
    await libraryAction(host, 'browse', '0')
    await libraryAction(host, 'play', '1')
    const all = { entity_id: entity, media_id: uri, shuffle: false, enqueue: 'replace' }
    assert.deepEqual(calls.findLast(Array.isArray)[2], { ...all, start_item: 'spotify://track/2' })
    await libraryAction(host, 'open')
    await libraryAction(host, 'browse', '0')
    await libraryAction(host, 'play', 'collection')
    assert.deepEqual(calls.findLast(Array.isArray)[2], all)
  })
}

test('queue starts at the active track, skipping history even on long playlists', async () => {
  const { host } = mock()
  const offsets = []
  host.hass.callWS = async ({service_data: {offset,limit}}) => {
    if (offset) assert.equal(limit,120)
    offsets.push(offset)
    return { response: { [entity]: {
      active: true, current_index: 151, items: 155,
      current_item: { media_item: {name: 'Jetzt'} },
      queue_items: offset ? [{media_item: {name: 'Eingereiht'}}, {name: 'Danach'}] : [],
    } } }
  }
  host.m.S.mpTab = 'library'
  host.m.S.library = { id, items: [] }
  await libraryAction(host, 'category', 'queue')
  assert.deepEqual(offsets, [undefined, 152])
  assert.match(libraryView(host.m), /aria-current="true".*<em>.*Jetzt.*Eingereiht.*Danach/s)
  host.m.state = () => 'paused'
  assert.match(libraryView(host.m), /q-paused.*Jetzt.*aria-label="Fortsetzen"/s)
  assert.doesNotMatch(libraryView(host.m), /aria-label="Pausieren"/)
  await libraryAction(host, 'more')
  assert.equal(offsets.at(-1), 154)
})

test('Liked Songs target the live Sonos Spotify queue when MA is only monitoring', async () => {
  const { host, calls } = mock()
  const track = '1vov3QUnYHaO7qqj76MUFW'
  host.m.C.likedPlaylist = 'library://playlist/9'
  host.m.attr = key => key === id ? { queue_position: 2, media_duration: 200 } : {active_queue: null}
  host.hass.services = { sonos: { get_queue: {} } }
  const rows = [{media_title:'Vorbei'}, {media_title:'Jetzt'}, {media_title:'Später'}]
  host.hass.callWS = async q => {
    if (q.type === 'media_player/browse_media')
      return {children:[{title:'Doves',media_content_id:'spotify--abc123://track/' + track}]}
    assert.equal(q.domain, 'sonos')
    return {response:{[id]:rows}}
  }
  host.hass.callService = async (...args) => {
    calls.push(args)
    rows.splice(args[2].enqueue === 'add' ? rows.length : 2, 0, {media_title:'Doves'})
  }
  await libraryAction(host, 'open')
  const request = libraryAction(host, 'next', '0')
  assert.match(libraryView(host.m), /ml:next:0"[^>]*><svg class="q-spinner"/)
  assert.equal(libraryView(host.m).match(/class="q-spinner"/g)?.length,1)
  await libraryAction(host,'next','0')
  await request
  assert.doesNotMatch(libraryView(host.m),/q-spinner/)
  assert.deepEqual(calls, [['media_player','play_media',{
    entity_id:id, media_content_type:'music', media_content_id:'https://open.spotify.com/track/' + track,
    enqueue:'next', extra:{title:'Doves'},
  }]])
  assert.match(libraryView(host.m), /ml:next:0"[^>]*><svg class="q-check"/)
  assert.equal(libraryView(host.m).match(/class="q-check"/g)?.length, 1)
  await libraryAction(host, 'add', '0')
  assert.equal(calls[1][2].enqueue, 'add')
  assert.match(libraryView(host.m), /ml:add:0"[^>]*><svg class="q-check"/)
  assert.equal(libraryView(host.m).match(/class="q-check"/g)?.length, 1)
  assert.match(libraryView(host.m), /Am Ende der Warteschlange hinzugefügt/)
  await libraryAction(host, 'category', 'queue')
  assert.match(libraryView(host.m), /Jetzt.*Doves.*Später.*Doves/s)
  assert.doesNotMatch(libraryView(host.m), /Vorbei/)
  assert.equal(host.m.S.mpQueue[2].media_title, 'Doves')
})
test('near-bottom scroll appends once, retains the view during playback and stops at the last page',async()=>{
  const {loadMoreMusic}=await import('../src/media-actions.js')
  const {host}=mock()
  const offsets=[]
  host.hass.callWS=async({service_data:{offset,limit}})=>{
    offsets.push(offset)
    return {response:{items:Array.from({length:offset ? 5 : limit},(_,i)=>({
      uri:'spotify://track/'+(offset+i),name:'Song '+(offset+i),media_type:'track'
    }))}}
  }
  host.m.S.demo=true
  await libraryAction(host,'open')
  const view=host.m.S.library
  const list={matches:q=>q==='.ml-list',scrollTop:300,scrollHeight:7200,clientHeight:500}
  await loadMoreMusic(host,list)
  assert.deepEqual(offsets,[0])
  list.scrollTop=6500
  await Promise.all([loadMoreMusic(host,list),loadMoreMusic(host,list),libraryAction(host,'play','111')])
  await loadMoreMusic(host,list)
  assert.deepEqual(offsets,[0,120])
  assert.equal(view.items.length,125)
  assert.equal(host.m.S.library,view)
  assert.equal(host.m.S.mpTab,'library')
})
test('failed automatic load retains rows and allows manual retry',async()=>{
  const {loadMoreMusic}=await import('../src/media-actions.js')
  const {host}=mock()
  await libraryAction(host,'open')
  const view=host.m.S.library
  view.more=true
  const list={matches:()=>true,scrollTop:500,scrollHeight:1100,clientHeight:480}
  let count=0
  host.hass.callWS=async()=>{if(++count===1)throw Error();return {response:{items:[]}}}
  await loadMoreMusic(host,list)
  await loadMoreMusic(host,list)
  assert.equal(count,1)
  assert.match(libraryView(host.m),/Erneut laden/)
  assert.equal(view.items.length,1)
  await libraryAction(host,'more')
  assert.equal(count,2)
  assert.equal(view.more,false)
})
test('automatic queue paging appends to current items without duplicate requests',async()=>{
  const {loadMoreMusic}=await import('../src/media-actions.js')
  const {host}=mock()
  const S=host.m.S
  Object.assign(S,{mpTab:'queue',mpQueue:[{name:'Jetzt'},{name:'A'}],mpQueueMore:true})
  const list={matches:()=>true,scrollTop:500,scrollHeight:1100,clientHeight:480}
  const offsets=[]
  host.hass.callWS=async({service_data:{offset}})=>{
    offsets.push(offset)
    return {response:{active:true,current_item:{name:'Jetzt'},current_index:0,items:3,queue_items:[{name:'B'}]}}
  }
  await Promise.all([loadMoreMusic(host,list),loadMoreMusic(host,list)])
  assert.deepEqual(offsets,[undefined,2])
  assert.deepEqual(S.mpQueue.map(t=>t.name),['Jetzt','A','B'])
  assert.equal(S.mpQueueMore,false)
})

test('list search finds later liked tracks and keeps original play index',async()=>{
  const {host,calls}=mock()
  const {filterMusic}=await import('../src/music-library.js')
  const {S,C}=host.m
  C.likedPlaylist='spotify://playlist/liked'
  const songs=Array.from({length:152},(_,i)=>({media_type:'track',uri:'spotify://track/'+i,name:'Song '+i,artists:[{name:i===151?'Björk':'Other'}]}))
  S.mpTab='library'
  S.library={id,category:'liked',items:songs.slice(0,120),songs,more:true,filterOpen:true}
  filterMusic(host,'bjork 151')
  const html=libraryView(host.m)
  assert.match(html,/ml:play:151/)
  assert.doesNotMatch(html,/Song 11/)
  await libraryAction(host,'play','151')
  assert.equal(calls[0][2].start_item,songs[151].uri)
})
test('album and playlist filter retain cover and browse index',()=>{
  const {host}=mock()
  for (const category of ['album','playlist']){
    host.m.S.library={category,id,filterOpen:true,filter:'licht',items:['Tag','Mondlicht'].map(name=>({name,media_type:category,uri:name}))}
    const html=libraryView(host.m)
    assert.match(html,/ml:browse:1/)
    assert.doesNotMatch(html,/ml:browse:0/)
    assert.match(html,/ml-grid/)
  }
})

test('list controls pause and resume the current track without replacing the queue',async()=>{
  const {mediaAction}=await import('../src/media-actions.js')
  const {flipCover}=await import('../src/album-flip.js')
  const {host,calls}=mock()
  const {m}=host
  const uri='spotify://track/'+'a'.repeat(22)
  const song={name:'Song',artists:[{name:'Band'}],uri,media_type:'track'}
  const queue=m.S.mpQueue=[song]
  const view=m.S.library={id,category:'track',items:[{...song,uri:uri.replace(/a{22}/,'b'.repeat(22))},song]}
  m.S.mpTab='library'
  let state='playing'
  m.attr=k=>k===entity?{active_queue:'q',media_content_id:uri}:{media_title:'Song',media_artist:'Band',media_album_name:'Album'}
  m.state=k=>k===entity?state:'playing'
  host.hass.callService=async(domain,service,data)=>{
    calls.push([domain,service,data])
    await Promise.resolve()
    state=service==='media_pause'?'paused':'playing'
  }
  assert.match(libraryView(m),/ml:play:0.*mp:play:media_player.wohnzimmer:pause/s)
  const pause=mediaAction(host,'play',id,'pause')
  assert.match(libraryView(m),/q-spinner/)
  await pause
  assert.match(libraryView(m),/mp:play:media_player.wohnzimmer:resume/)
  await mediaAction(host,'play',id,'pause')
  m.S.albumFlip={id,key:'Album',open:true,tracks:[{title:'Song',media_content_id:uri}]}
  assert.match(flipCover(m,id,'cover'),/mp:play:media_player.wohnzimmer:resume/)
  await mediaAction(host,'play',id,'resume')
  assert.match(flipCover(m,id,'cover'),/mp:play:media_player.wohnzimmer:pause/)
  assert.equal(m.S.library,view)
  assert.equal(m.S.mpQueue,queue)
  assert.deepEqual(calls,['media_pause','media_play'].map(s=>['media_player',s,{entity_id:entity}]))
})

test('MA multi-artist stream matches library titles with separate artist entries',()=>{
  const {host:{m}}=mock()
  m.attr=()=>({media_artist:'Peter Fox/2nd Movement',media_title:'Tilt !'})
  const t={media_type:'track',uri:'library://track/123',name:'Tilt !'}
  m.S.library={id,category:'track',items:[{...t,artists:[{name:'Other'}]},
    {...t,artists:[{name:'Peter Fox'},{name:'2nd Movement'}]}]}
  assert.match(libraryView(m),/ml:play:0.*mp:play:media_player.wohnzimmer:pause/s)
})
