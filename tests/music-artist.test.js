import test from 'node:test'
import assert from 'node:assert/strict'
import {artistPage,artistLinks} from '../src/music-artist.js'
import {libraryAction,libraryView} from '../src/music-library.js'

const artist = {name:'Artist & Band',uri:'spotify://artist/123',media_type:'artist'}
const item = (media_type,name)=>({name,uri:'spotify://'+media_type+'/'+name,artists:[artist],media_type})
function fixture() {
  const calls=[]
  const account={id:'one',provider:'spotify--one',username:'a',expires:Infinity,call:async(cmd,args)=>{
    calls.push([cmd,args])
    if(cmd==='music/search')return {artists:[artist]}
    if(cmd.endsWith('/top_tracks'))return [item('track','First'),item('track','Second')]
    if(cmd.endsWith('/artist_albums'))return [item('album','Album')]
    if(cmd.endsWith('/album_tracks'))return [item('track','Last')]
    throw Error(cmd)
  }}
  const S={online:true,mpTab:'',demo:true}
  const C={players:{room:{music:{entity:'ma'}}},personalMusic:true,musicUser:'one',account}
  const m={S,C,esc:String,missing:()=>false,attr:()=>({})}
  const host={m,hass:{user:{id:'one'}},detail:['media','room'],queue(){},$:()=>({scrollTop:90})}
  return {m,S,account,calls,host,act:(a,b)=>libraryAction(host,a,b)}
}
test('artist from player, tracks in order, album grid and back to player',async()=>{
  const {m,S,calls,host,act}=fixture()
  const arg=artistLinks(m,[{name:artist.name}]).match(/ml:artist:([^"]+)/)[1]
  await act('artist',arg)
  assert.equal(S.mpTab,'library')
  assert.equal(calls[1][1].provider_instance_id_or_domain,'spotify--one')
  assert.match(libraryView(m),/Top-Songs.*First.*Second.*Alben.*ml-grid.*Album/)
  let data
  host.hass.callService=async(d,s,p)=>{data=p}
  await act('play','1')
  assert.deepEqual(data.media_id,['spotify://track/Second'])
  await act('browse','2')
  assert.match(libraryView(m),/Last/)
  await act('up')
  assert.equal(S.library.scroll,90)
  await act('up')
  assert.equal(S.mpTab,'')
})
test('unranked fallback only includes the requested artist and survives missing albums',async()=>{
  const page=await artistPage({provider:'spotify--one',call:async cmd=>{
    if(cmd==='music/search')return {tracks:[item('track','Yes'),{...item('track','No'),artists:[{name:'Another'}]}]}
    throw Error('unavailable')
  }},artist)
  assert.equal(page.ranked,false)
  assert.deepEqual(page.items.map(t=>t.name),['Yes'])
})
test('do not guess between identically named artists',async()=>{
  await assert.rejects(artistPage({provider:'p',call:async()=>({artists:[artist,artist]})},{name:artist.name}),/artist/)
})
test('artist releases group albums before singles and EPs, newest first with missing years last',async()=>{
  const {m,account,act}=fixture()
  const albums=[['Older','album',2002],['Hit','single',2010],['Unknown','album',null],['EP','ep',2024],['Latest','album','2020']]
  account.call=async cmd=>cmd.endsWith('/artist_albums') ? albums.map(([name,album_type,year])=>({...item('album',name),album_type,year})) : []
  await act('artist',encodeURIComponent(JSON.stringify([artist.name,artist.uri])))
  const html=libraryView(m)
  assert.deepEqual(m.S.library.items.map(t=>t.name),['Latest','Older','Unknown','EP','Hit'])
  assert.match(html,/Alben<.*Latest.*2002.*Unknown.*Singles &amp; EPs<.*2024.*2010/)
  assert.equal(html.match(/<time>/g).length,4)
  assert.equal(html.match(/class="ml-grid"/g).length,2)
  await act('browse','3')
  assert.equal(m.S.library.collection.name,'EP')
})
