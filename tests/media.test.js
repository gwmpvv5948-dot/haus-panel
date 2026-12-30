import test from 'node:test'
import assert from 'node:assert/strict'
import { content, position, average, shift, palette, players, group, limit } from '../src/media.js'
import { mediaAction, openPlayer, syncMedia } from '../src/media-actions.js'
import { mediaView, mini } from '../src/media-view.js'
import { model } from '../src/model.js'
import { demo } from '../src/demo.js'
import config from '../src/config.js'
function fixture() {
  const m = model(structuredClone(config))
  demo(m)
  m.S.online = true
  const ids = Object.keys(m.C.players)
  const host = { m, detail: ['media', ids[0]], queue() {} }
  openPlayer(host, ids[0])
  return { host, m, ids }
}
test('Radio and music identification and progress', () => {
  for (const sep of [' • ', ' - '])
    assert.deepEqual(
      content(
        { media_channel: 'radioeins', media_title: 'radioeins' + sep + 'radioeins ab vier' },
        'paused',
      ),
      { kind: 'radio', station: 'radioeins', title: 'radioeins ab vier' },
    )
  const a = {
    media_duration: 80,
    media_position: 7,
    media_position_updated_at: new Date(1000).toISOString(),
    source: 'Radio',
  }
  assert.equal(content(a, 'playing').kind, 'music')
  assert.equal(position(a, true, 4000), 10)
  assert.equal(position(a, false, 4000), 7)
  assert.equal(position(a, true, 100000), 80)
  assert.equal(content({ source: 'TV' }, 'playing').kind, 'tv')
  assert.equal(content({ source: 'Radio' }, 'idle').kind, 'idle')
})
test('group offsets and maximum', () => {
  const rows = [
    ['a', 14],
    ['b', 9],
  ]
  assert.equal(average(rows), 11)
  assert.deepEqual(shift(rows, 21, 60), [
    ['a', 24],
    ['b', 19],
  ])
  assert.deepEqual(shift(rows, 99, 100), [
    ['a', 100],
    ['b', 97],
  ])
  assert.deepEqual(shift(rows, 0, 60), [
    ['a', 3],
    ['b', 0],
  ])
  assert.deepEqual(shift(rows, 100, 60), [
    ['a', 60],
    ['b', 60],
  ])
  assert.equal(limit(fixture().m), 60)
})
test('only enabled Sonos sound settings on matching device', () => {
  const id = 'media_player.a'
  const row = { device_id: 'd', platform: 'sonos' }
  const list = [id, 'number.bass', 'switch.loudness'].map((entity_id) => ({
    ...row,
    entity_id,
    entity_category: 'config',
  }))
  const p = players(
    [{ extras: [id], name: 'Küche' }],
    list,
    { 'number.bass': {}, 'switch.loudness': {} },
    [],
  )
  assert.deepEqual(p[id].settings, { Bässe: 'number.bass', Loudness: 'switch.loudness' })
})
test('color samples and repeatable fallback', () => {
  assert.deepEqual(palette('test'), palette('test', [128, 128, 128, 255]))
  assert.equal(palette('test', [240, 70, 20, 255])[0], 'rgb(240,70,20)')
})
test('group actions and timer without sending commands from demo', async () => {
  const { host, m, ids } = fixture()
  const [a, b, c] = ids
  assert.doesNotMatch(mediaView(host, a), /mp:next/)
  await mediaAction(host, 'join', c)
  assert.deepEqual(group(m, a), [a, b, c])
  await mediaAction(host, 'join', b)
  assert.deepEqual(group(m, a), [a, c])
  await mediaAction(host, 'all')
  assert.equal(group(m, a).length, 4)
  await mediaAction(host, 'solo')
  assert.deepEqual(group(m, a), [a])
  await mediaAction(host, 'timer', '45')
  assert.match(mediaView(host, a), /Aus in 45 min/)
  await mediaAction(host, 'timer', '0')
  assert.doesNotMatch(mediaView(host, a), /Aus in/)
  m.entity(a).state = 'unavailable'
  assert.doesNotMatch(mediaView(host, a), /data-mp=/)
})
test('Sonos hides favorites in both radio and music views', () => {
  const {m,host,ids}=fixture()
  for (const id of [ids[0],ids[2]]) {
    m.S.mpFavOpen=true
    assert.doesNotMatch(mediaView(host,id),/Favoriten|mp:fav|mp:reloadFavorites/)
  }
})
test('paused Sonos hides profile and live favorites', async () => {
  const { configureHousehold } = await import('../src/household.js')
  const { m, host, ids } = fixture()
  const id = ids[0]
  m.C.media_options.favorites = []
  m.entity(id).state = 'paused'
  Object.assign(m.attr(id), { media_duration: 232, source_list: [], supported_features: 0 })
  const sonosFavorites = Array.from({ length: 14 }, (_, i) => ({
    title: 'Item ' + i,
    media_content_id: 'FV:2/' + i,
    media_content_type: 'favorite_item_id',
  }))
  configureHousehold(m.C, { sonosFavorites })
  assert.doesNotMatch(mediaView(host,id),/Favoriten|mp:fav/)
  m.S.favorites = { [id]: [sonosFavorites[2]] }
  await mediaAction(host, 'favorites')
  assert.doesNotMatch(mediaView(host,id),/Favoriten|mp:fav/)
})

test('queue uses HA titles and artists and never renders objects', async () => {
  const { host, m, ids } = fixture()
  host.detail = ['media', ids[2]]
  m.S.mpQueue = [
    { media_title: 'Current' },
    { media_title: 'A & B', media_artist: 'Artist' },
    { title: {} },
  ]
  m.attr(ids[2]).queue_position = 1
  assert.match(mediaView(host, ids[2]), /Als Nächstes: A &#38; B/)
  await mediaAction(host, 'queue')
  const html = mediaView(host, ids[2])
  assert.match(html, /Artist/)
  assert.match(html, /Unbekannter Titel/)
  assert.doesNotMatch(html, /object Object/)
})

test('room player separates only the selected Sonos before independent playback', async () => {
  const { host, m, ids: [leader, office, other] } = fixture()
  for (const k of [leader, office, other]) m.attr(k).group_members = [leader, office, other]
  m.C.players[office].name = 'Arbeitszimmer'
  host.detail = ['media', office]
  host.mpRoom = office
  openPlayer(host, office)
  const html = mediaView(host, office)
  assert.match(html, /Nur Arbeitszimmer/)
  assert.match(html, /Gruppe steuern/)
  assert.doesNotMatch(html, /mp:play:/)
  assert.deepEqual(group(m, leader), [leader, office, other])
  await mediaAction(host, 'detach')
  assert.deepEqual(group(m, office), [office])
  assert.deepEqual(group(m, leader), [leader, other])
  assert.match(mediaView(host, office), new RegExp('mp:play:' + office))
  await mediaAction(host, 'play', office)
  assert.equal(m.state(office), 'playing')
  assert.equal(m.state(leader), 'paused')
})

test('optional Sonos appears in the mixer while online even without a room tile', async () => {
  const { host, m, ids: [leader, , living] } = fixture()
  Object.assign(m.C.players, players([], [{ entity_id: living, platform: 'sonos' }], {}, [], {
    [living]: 'Wohnzimmer',
  }))
  await mediaAction(host, 'mix')
  for (const state of ['unavailable', 'idle', 'playing', 'unknown', 'paused']) {
    m.entity(living).state = state
    const html = mediaView(host, leader)
    assert.equal(html.includes('roomPlayer:' + living), !m.missing(living))
    assert.equal(html.includes('mp:join:' + living), !m.missing(living))
  }
})

test('individual volume limits apply to single speakers and mixed groups', () => {
  const { m } = fixture()
  const living = 'media_player.wohnzimmer', dining = 'media_player.esszimmer'
  m.C.volumeLimits = { [living]: 100 }
  const cap = id => limit(m, id)
  assert.deepEqual(shift([[living, 10]], 100, cap), [[living, 100]])
  assert.deepEqual(shift([[living, 20], [dining, 20]], 90, cap), [[living, 90], [dining, 60]])
})
test('Puls shows playing groups first and preserves swipes until playback changes', () => {
  const { m, ids: [kitchen, dining, living] } = fixture()
  assert.ok(mini(m).includes('data-action="media:' + living + '"'))
  assert.deepEqual(m.S.mpIds, [living, kitchen])
  m.S.mpId = kitchen
  assert.ok(mini(m).includes('data-action="media:' + kitchen + '"'))
  m.entity(kitchen).state = m.entity(dining).state = 'playing'
  m.entity(living).state = 'paused'
  mini(m)
  assert.deepEqual(m.S.mpIds, [kitchen, living])
  m.S.mpId = kitchen
  m.entity(kitchen).state = m.entity(dining).state = 'paused'
  m.entity(living).state = 'playing'
  assert.ok(mini(m).includes('data-action="media:' + living + '"'))
})
test('speaker mixer remains open across room grouping, removal and temporary unavailability', async () => {
  const { host, m, ids: [leader, member, third] } = fixture()
  host.mpRoom = leader
  await mediaAction(host, 'mix')
  await mediaAction(host, 'join', third)
  assert.match(mediaView(host, leader), /mp-faders/)
  await mediaAction(host, 'join', member)
  const html = mediaView(host, leader)
  assert.match(html, /mp-faders/)
  assert.doesNotMatch(html, /mp:detach/)
  assert.deepEqual(group(m, leader), [leader, third])
  await mediaAction(host, 'join', third)
  assert.deepEqual(group(m, leader), [leader])
  assert.match(mediaView(host, leader), /mp-faders/)
  m.entity(leader).state = 'unavailable'
  assert.match(mediaView(host, leader), /mp-faders/)
  assert.equal(m.S.mpTab, 'mix')
})
test('removing the coordinator keeps playback and the mixer on the remaining speaker', async () => {
  const { host, m, ids: [leader, member] } = fixture()
  m.entity(leader).state = 'playing'
  host.mpRoom = leader
  await mediaAction(host, 'mix')
  await mediaAction(host, 'join', leader)
  assert.deepEqual(host.detail, ['media', member])
  assert.equal(host.mpRoom, null)
  assert.equal(m.state(member), 'playing')
  assert.equal(m.state(leader), 'idle')
  assert.match(mediaView(host, member), /mp-faders/)
  assert.ok(mini(m).includes('data-action="media:' + member + '"'))
})
test('waits for the Sonos elected coordinator after delayed group updates', async () => {
  const { host, m, ids: [leader, member, third] } = fixture()
  await mediaAction(host, 'mix')
  await mediaAction(host, 'join', third)
  m.S.demo = false
  const calls = []
  host.hass = {
    async callService(...args) { calls.push(args) },
    async callWS() { return {} },
  }
  await mediaAction(host, 'join', leader)
  m.attr(leader).group_members = [leader]
  syncMedia(host)
  assert.equal(host.detail[1], leader)
  m.attr(third).group_members = m.attr(member).group_members = [third, member]
  syncMedia(host)
  assert.equal(host.detail[1], third)
  assert.equal(m.S.mpTab, 'mix')
  assert.deepEqual(calls, [['media_player', 'unjoin', { entity_id: leader }]])
  assert.equal(host.mpPending.size, 0)
})

test('album back adds just the selected song next and stays open', async () => {
  const { albumAction, flipCover } = await import('../src/album-flip.js')
  const { host, m, ids: [id] } = fixture()
  m.C.players[id].music = { entity: 'media_player.ma' }
  m.attr(id).media_album_name = 'Album'
  m.S.albumFlip = { id, key: 'Album', open: true, album: {uri: 'album/1'},
    tracks: [{title: 'Song', media_content_id: 'track/1'}] }
  const calls = []
  host.hass = { async callService(...args) { calls.push(args) } }
  assert.match(flipCover(m, id, 'cover'), /album:next:0/)
  await albumAction(host, 'next', '0')
  assert.deepEqual(calls, [['music_assistant', 'play_media', {
    entity_id: 'media_player.ma', media_id: 'track/1', enqueue: 'next',
  }]])
  assert.equal(m.S.albumFlip.open, true)
  assert.match(flipCover(m, id, 'cover'), /Spielt als Nächstes/)
})
test('player queue hides played tracks and animates the active song', async () => {
  const { host, m, ids: [id] } = fixture()
  m.entity(id).state = 'playing'
  Object.assign(m.attr(id), {media_title: 'Jetzt', queue_position: 2})
  m.S.mpQueue = ['Vorbei', 'Jetzt', 'Danach']
  await mediaAction(host, 'queue')
  const html = mediaView(host, id)
  assert.match(html, /aria-current="true".*Jetzt.*<em>.*Danach/s)
  assert.doesNotMatch(html, /Vorbei/)
})

test('shuffle follows Music Assistant while Sonos is streaming its queue, including confirmation and button', async()=>{
  const {host,m,ids}=fixture()
  const id=ids[0], ma=ids[1]
  m.C.players[id].music={entity:ma}
  m.S.demo=false
  for(const key of [id,ma]){
    m.entity(key).state='playing'
    Object.assign(m.attr(key),{media_duration:180,shuffle:false,group_members:[key],queue_position:1,supported_features:32768})
  }
  m.attr(ma).active_queue='music'
  const calls=[]
  host.hass={services:{},callService:async(domain,service,data)=>{
    calls.push([domain,service,data])
    m.attr(data.entity_id).shuffle=data.shuffle
  }}
  await mediaAction(host,'shuffle')
  assert.deepEqual(calls[0],['media_player','shuffle_set',{entity_id:ma,shuffle:true}])
  assert.equal(host.mpPending.size,0)
  assert.match(mediaView(host,id),/class="on" data-action="mp:shuffle"/)
  await mediaAction(host,'shuffle')
  assert.deepEqual(calls[1][2],{entity_id:ma,shuffle:false})
  delete m.attr(ma).active_queue
  await mediaAction(host,'shuffle')
  assert.deepEqual(calls[2][2],{entity_id:id,shuffle:true})
  m.attr(ma).active_queue='stale'
  m.entity(ma).state='idle'
  await mediaAction(host,'shuffle')
  assert.deepEqual(calls[3][2],{entity_id:id,shuffle:false})
})

test('repeat follows the active MA queue through all modes and falls back to the Sonos group leader', async()=>{
  const {host,m,ids}=fixture()
  const [id,ma,leader]=ids
  m.S.demo=false
  m.C.players[leader].music={entity:ma}
  for(const key of [id,ma,leader]){
    m.entity(key).state='playing'
    Object.assign(m.attr(key),{media_duration:180,repeat:'off',group_members:[leader,id],supported_features:0})
  }
  Object.assign(m.attr(ma),{active_queue:'music',supported_features:262144})
  m.entity(ma).state='paused'
  m.attr(id).repeat='one'
  const calls=[]
  host.hass={services:{},callService:async(domain,service,data)=>{
    calls.push([domain,service,data])
    m.attr(data.entity_id).repeat=data.repeat
  }}
  for(const [repeat,cls] of [['all','on'],['one','on one'],['off','']]){
    await mediaAction(host,'repeat')
    assert.deepEqual(calls.at(-1),['media_player','repeat_set',{entity_id:ma,repeat}])
    assert.equal(host.mpPending.size,0)
    assert.ok(mediaView(host,id).includes(`class="${cls}" data-action="mp:repeat"`))
  }
  delete m.attr(ma).active_queue
  await mediaAction(host,'repeat')
  assert.deepEqual(calls.at(-1)[2],{entity_id:leader,repeat:'all'})
})

test('transport buttons and confirmation follow the active MA player, then native Sonos', async()=>{
  const {host,m,ids}=fixture()
  const [id,ma]=ids
  m.S.demo=false
  m.C.players[id].music={entity:ma}
  for (const k of [id,ma]) {
    m.entity(k).state='playing'
    Object.assign(m.attr(k),{media_duration:180,group_members:[k],supported_features:0})
  }
  Object.assign(m.attr(ma),{active_queue:'q',supported_features:16384|1|16|32})
  const calls=[]
  host.hass={services:{},callService:async(domain,service,{entity_id:key})=>{
    calls.push([service,key])
    if(service==='media_pause') m.entity(key).state='paused'
    else if(service==='media_play') m.entity(key).state='playing'
    else m.attr(key).media_content_id=service
  }}
  assert.match(mediaView(host,id),/mp:prev.*mp:play:.*mp:next/s)
  await mediaAction(host,'play',id)
  assert.match(mediaView(host,id),/aria-label="Abspielen"/)
  await mediaAction(host,'play',id)
  await mediaAction(host,'next')
  await mediaAction(host,'prev')
  delete m.attr(ma).active_queue
  await mediaAction(host,'play',id)
  assert.deepEqual(calls,[['media_pause',ma],['media_play',ma],['media_next_track',ma],['media_previous_track',ma],['media_pause',id]])
  assert.equal(host.mpPending.size,0)
})

function switchedSpeaker(){
  const {host,m,ids:[id]}=fixture()
  const living='media_player.wohnzimmer'
  Object.assign(m.C.players,players([],[{entity_id:living,platform:'sonos'}],{},[],{[living]:'Wohnzimmer'},{[living]:'Demo Audio'}))
  m.S.entities[living]={state:'unavailable',attributes:{}}
  m.S.demo=false
  const calls=[]
  host.hass={services:{},states:{'select.hub_activity':{state:'Powered Off',attributes:{options:['Powered Off','Demo Audio']}}},
    callService:async(...args)=>{calls.push(args)}}
  host.toast=()=>{}
  return {host,m,id,living,calls}
}
test('Wohnzimmer remains visible offline, opening it starts SofaBaton once and waits for Sonos',async()=>{
  const {host,m,id,living,calls}=switchedSpeaker()
  await mediaAction(host,'mix')
  assert.match(mediaView(host,id),/roomPlayer:media_player.wohnzimmer/)
  mini(m)
  assert.ok(m.S.mpIds.includes(living))
  assert.equal(calls.length,0)
  host.detail=['media',living]
  openPlayer(host,living)
  try {
    await mediaAction(host,'wake')
    assert.deepEqual(calls,[['select','select_option',{entity_id:'select.hub_activity',option:'Demo Audio'}]])
    assert.match(mediaView(host,living),/Wohnzimmer startet/)
    m.entity(living).state='idle'
    syncMedia(host)
    assert.equal(m.S.speakerWake,null)
    assert.doesNotMatch(mediaView(host,living),/Wohnzimmer startet|Lautsprecher nicht erreichbar/)
    assert.equal(calls.length,1)
  } finally {clearTimeout(m.S.speakerWake?.timer)}
})
test('Wohnzimmer joins only after becoming available and only while the same mixer is open',async()=>{
  for (const leave of [true,false]){
    const {host,m,id,living,calls}=switchedSpeaker()
    await mediaAction(host,'mix')
    await mediaAction(host,'join',living)
    try {
      assert.equal(calls.length,1)
      if (leave) m.S.mpTab=''
      m.entity(living).state='idle'
      syncMedia(host)
      assert.equal(calls.length,leave?1:2)
      if(!leave) assert.deepEqual(calls[1],['media_player','join',{entity_id:id,group_members:[living]}])
    } finally {clearTimeout(m.S.speakerWake?.timer); for(const t of host.mpPending?.values()||[]) clearTimeout(t)}
  }
})
test('offline speaker can retry after missing SofaBaton activity and never powers an online speaker',()=>{
  const {host,m,living,calls}=switchedSpeaker()
  host.hass.states={}
  openPlayer(host,living)
  assert.match(mediaView(host,living),/mp:wake/)
  m.entity(living).state='idle'
  openPlayer(host,living)
  assert.equal(calls.length,0)
})

test('Linked Music Assistant playback ends the wake even without a native Sonos queue', async () => {
  const {host,m,living,calls}=switchedSpeaker()
  const ma=living+'_2'
  m.C.players[living].music={entity:ma}
  m.S.entities[ma]={state:'idle',attributes:{media_title:'Test Radio',source:'Radio',supported_features:1}}
  host.detail=['media',living]
  openPlayer(host,living)
  try {
    assert.match(mediaView(host,living),/Warte auf Sonos/)
    m.S.entities[ma].state='playing'
    syncMedia(host)
    assert.equal(m.S.speakerWake,null)
    assert.doesNotMatch(mediaView(host,living),/Warte auf Sonos|ist offline/)
    assert.match(mediaView(host,living),/Test Radio/)
    await mediaAction(host,'play',living)
    assert.deepEqual(calls.at(-1),['media_player','media_pause',{entity_id:ma}])
    m.S.entities[ma].state='paused'
    syncMedia(host)
    assert.equal(m.state(living),'paused')
    m.S.entities[living].state='playing'
    assert.equal(m.playbackId(living),living)
    assert.equal(calls.length,2)
  } finally {clearTimeout(m.S.speakerWake?.timer)}
})

test('music library keeps a pause control in reach when the playing row is outside the list',()=>{
  const {host,m,ids:[id]}=fixture()
  m.entity(id).state='playing'
  m.attr(id).media_title='Now'
  m.S.mpTab='library'
  m.S.library={id,category:'track',items:[]}
  assert.match(mediaView(host,id),/class="q-transport"[^>]+:pause"[^>]+Pausieren.*<\/header>/s)
  m.entity(id).state='paused'
  assert.match(mediaView(host,id),/:resume"[^>]+Fortsetzen.*<\/header>/s)
})
