import { icon } from './ui.js'
import { resolveSpotify, spotifyTrack } from './player-queue.js'
import { personalItems, accountReady, asUser } from './music-account.js'

const pause = ms => new Promise(resolve => setTimeout(resolve,ms))

// A Spotify library write is asynchronous. Only mark a heart after reading
// the track back from the user's playlist, never retry the write itself.
export async function saveSong(account,parent,track,active,wait=pause) {
  const {provider,call,liked} = account
  const id = await resolveSpotify(account,track.uri)
  if (!id || !provider || !liked) throw Error('track')
  const uri = provider+'://track/'+id
  let target = parent.songs ? liked : parent.collection?.uri
  let playlist
  if (target !== liked) {
    const [,source,item_id] = /^([^:]+):\/\/playlist\/(.+)$/.exec(target) || []
    if (!item_id || !['library','spotify',provider].includes(source)) throw Error('readonly')
    playlist = await call('music/get_library_item',{
      media_type:'playlist',item_id,provider_instance_id_or_domain:source==='spotify'?provider:source,
    })
    const mappings = playlist?.provider_mappings || []
    if (mappings.length !== 1 || mappings[0].provider_instance !== provider) throw Error('readonly')
    target = provider+'://playlist/'+mappings[0].item_id
    if (target !== liked && (!playlist.is_editable || !playlist.item_id)) throw Error('readonly')
  }
  if (!active()) return
  if (target === liked) {
    await call('music/library/add_item',{item:uri})
    await wait(1400)
  } else {
    let task = await call('music/playlists/add_playlist_tracks',{
      db_playlist_id:playlist.item_id,uris:[uri],
    })
    for (let i=0; i<10 && task?.id && ['pending','running'].includes(task.status); i++) {
      await wait(600)
      try { task = await call('tasks/get',{task_id:task.id}) }
      catch { await wait(1000); break }
    }
    if (['failed','cancelled'].includes(task?.status)) throw Error('failed')
  }
  const rows = await personalItems(account,target,true)
  const hit = rows.find(t=>t.uri?.split('://track/')[1]===id)
  if (!hit) throw Error('unconfirmed')
  if (parent.songs) {
    parent.songs = rows
    parent.items = rows.slice(0,parent.items.length+1)
    parent.more = rows.length > parent.items.length
  } else parent.items = rows
  track.saved = true
}

const clean = value => String(value || '').normalize('NFKC').trim().toLowerCase()
const songKey = a => spotifyTrack(a.media_content_id) ||
  JSON.stringify([a.media_title,a.media_artist,a.media_album_name])

export function rememberLikes(C,rows) {
  if (!C.account) return
  C.spotifyLikes = {provider:C.account.provider, ids:new Set(rows.map(t=>spotifyTrack(t.uri)).filter(Boolean))}
}

function isSaved(C,a) {
  const cache = C.spotifyLikes
  return !!cache && cache.provider===C.account?.provider &&
    (cache.ids.has(songKey(a)) || cache.current===songKey(a))
}

export function playerHeart(m,id,a) {
  const {C,S} = m
  if (!C.personalMusic || !C.players[id]?.music || !a.media_title || S.demo) return ''
  const pending = S.savingSong===songKey(a)
  const saved = isSaved(C,a)
  const label = pending ? 'Wird gespeichert' : saved ? 'In deinen Lieblingssongs' : 'Zu Spotify-Lieblingssongs hinzufügen'
  return `<button class="md-heart" data-action="mp:saveSong" data-saved="${saved}" aria-label="${label}" ${saved || S.savingSong ? 'disabled' : ''}>${pending?'…':icon('heart',23)}</button>`
}

// Prefer the exact Sonos URI or the current Music Assistant item. Never
// silently select the first Spotify result from a title-only search.
async function currentUri(host,id,a) {
  const {m,hass} = host
  if (spotifyTrack(a.media_content_id)) return a.media_content_id
  const queueItem = m.S.mpQueueMA && m.S.mpQueue?.[0]
  const matches = t => clean(t?.name)===clean(a.media_title) && !!a.media_artist &&
    [t.artists?.[0]?.name,t.artists?.map(x=>x.name).join(', ')].some(s=>clean(s)===clean(a.media_artist))
  if (queueItem?.uri && matches(queueItem) && (!a.media_album_name ||
    clean(queueItem.album?.name)===clean(a.media_album_name))) return queueItem.uri
  if (!a.media_artist) throw Error('track')
  const {response} = await hass.callWS({type:'call_service',domain:'music_assistant',service:'search',
    service_data:asUser(m,{config_entry_id:m.C.players[id].music.entry,name:a.media_title,
      artist:a.media_artist,media_type:['track'],library_only:false,limit:10}),return_response:true})
  const hits = response.tracks.filter(t=>matches(t) && (spotifyTrack(t.uri) || t.uri?.startsWith('library://track/')))
  const album = hits.filter(t=>a.media_album_name && clean(t.album?.name)===clean(a.media_album_name))
  const candidates = album.length ? album : hits
  if (new Set(candidates.map(t=>t.uri)).size !== 1) throw Error('track')
  return candidates[0].uri
}

export async function likeCurrent(host,id) {
  const {m} = host
  const {S,C} = m
  const a = {...m.attr(id)}
  if (!playerHeart(m,id,a) || S.savingSong || isSaved(C,a)) return
  S.savingSong = songKey(a)
  host.queue()
  try {
    if (!await accountReady(host)) throw Error('account')
    const account = C.account
    const active = () => host.m===m && host.hass.user?.id===account.id &&
      C.account?.provider===account.provider && host.detail?.[1]===id && songKey(m.attr(id))===songKey(a)
    if (!active()) return
    const track = {uri:await currentUri(host,id,a)}
    const parent = {songs:[],items:[]}
    if (!active()) return
    await saveSong(account,parent,track,active)
    if (!track.saved || C.account?.provider!==account.provider) return
    rememberLikes(C,parent.songs)
    C.spotifyLikes.current = songKey(a)
  } catch (e) {
    if (host.m===m) host.toast(e.message==='account' ? 'Bitte Spotify unter „Meine Musik“ verbinden.' :
      e.message==='track' ? 'Kein eindeutiger Spotify-Treffer für diesen Song.' :
      'Speichern nicht bestätigt. Bitte prüfe deine Lieblingssongs in Spotify.')
  } finally { S.savingSong = null; if (host.m===m) host.queue() }
}
