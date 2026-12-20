import { albumYear } from './album-year.js'
import { btn } from './ui.js'

const norm = text => String(text || '').normalize('NFKC').trim().toLowerCase()

export function artistLinks(m,artists) {
  return (artists || []).filter(a=>a?.name).map(a=>{
    const name = m.esc(a.name)
    const current = m.S.mpTab === 'library' && m.S.library
    if (!m.C.personalMusic || (current?.artist && norm(current.collection.name)===norm(a.name))) return name
    const arg = encodeURIComponent(JSON.stringify([a.name,a.uri || '']))
    return btn('ml:artist:'+arg,name,'Künstler öffnen · '+name,'ma-link')
  }).join(', ')
}

function artistId(artist,provider) {
  const match = /^([^:]+):\/\/artist\/([a-zA-Z0-9]+)$/.exec(artist.uri)
  if (match && [provider,'spotify'].includes(match[1])) return match[2]
  return artist.provider_mappings?.find(p=>p.provider_instance===provider)?.item_id
}

const row = item => ({
  name:item.name,uri:item.uri,media_type:item.media_type,artists:item.artists,
  image:item.metadata?.images?.find(i=>i.type==='thumb')?.path || item.album?.metadata?.images?.find(i=>i.type==='thumb')?.path,
})

export async function artistPage(account,artist) {
  const {call,provider} = account
  const search = (type,limit) => call('music/search',{search_query:artist.name,
    media_types:[type],providers:[provider],limit})
  let id = artistId(artist,provider)
  if (!id && artist.uri?.startsWith('library://artist/')) {
    const item = await call('music/get_library_item',{media_type:'artist',
      item_id:artist.uri.split('/').pop(),provider_instance_id_or_domain:'library'}).catch(()=>null)
    if (item) id = artistId(item,provider)
  }
  if (!id) {
    const {artists} = await search('artist',10)
    const matches = artists.filter(a=>norm(a.name)===norm(artist.name))
    if (matches.length!==1) throw Error('artist')
    id = artistId(matches[0],provider)
  }
  if (!id) throw Error('artist')
  const args = {item_id:id,provider_instance_id_or_domain:provider}
  const [top,albums] = await Promise.all([
    call('music/artists/top_tracks',{...args,limit:10}).catch(()=>[]),
    call('music/artists/artist_albums',{...args,limit:null}).catch(()=>[]),
  ])
  let songs = top || []
  const ranked = !!songs.length
  if (!ranked) {
    const result = await search('track',30).catch(()=>null)
    songs = result?.tracks?.filter(t=>t.artists?.some(a=>artistId(a,provider)===id ||
      (!artistId(a,provider) && norm(a.name)===norm(artist.name)))) || []
  }
  const tracks = songs.filter(t=>t.uri).slice(0,10).map(row)
  const releases = (albums || []).filter(t=>t.uri).map(album=>{
    const single = ['single','ep'].includes(norm(album.album_type))
    return {...row(album),single,year:albumYear(album)}
  }).sort((a,b)=>Number(a.single)-Number(b.single) || (b.year || 0)-(a.year || 0))
  if (!tracks.length && !releases.length) throw Error('empty')
  return {items:[...tracks,...releases],trackCount:tracks.length,ranked}
}

export async function openArtist(host,id,artist) {
  const {m} = host
  const {S,C} = m
  const parent = S.mpTab==='library' ? S.library : null
  if (parent) parent.scroll = host.$('.ml-list')?.scrollTop || 0
  const view = {id,items:[],category:'track',artist:true,parent,backTab:S.mpTab || '',
    collection:{name:artist.name,uri:artist.uri || 'artist:'+artist.name,media_type:'artist'},loading:true}
  S.library = view
  S.mpTab = 'library'
  host.queue()
  try { Object.assign(view,await artistPage(C.account,artist)) }
  catch { view.error = 'Für diesen Künstler wurden keine eindeutigen Spotify-Daten gefunden.' }
  finally {
    view.loading = false
    if (host.m===m && S.library===view) host.queue()
  }
}
