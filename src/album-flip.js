import { albumTitle, fillAlbumYear } from './album-year.js'
import { accountReady, asUser, personalItems } from './music-account.js'
import { libraryAction } from './music-library.js'
import { listPlayback, spotifyTrack, refreshQueue, enqueueTrack, nativeHint, tick, songIcon, songRequest } from './player-queue.js'
import { icon } from './ui.js'

const norm = (value) =>
  String(value || '')
    .trim()
    .toLowerCase()
const key = (a) => a.media_album_name || a.media_title

async function resolveAlbum(hass, target, a, m) {
  const request = async (service, service_data) =>
    (
      await hass.callWS({
        type: 'call_service',
        domain: 'music_assistant',
        service,
        service_data: asUser(m, service_data),
        return_response: true,
      })
    ).response
  const result = await request('get_queue', { entity_id: target.entity }).catch(() => null)
  const queue = result?.[target.entity] || result
  const current = queue?.current_item?.media_item
  if (
    queue?.active &&
    current?.album?.uri &&
    norm(current.name) === norm(a.media_title) &&
    (!a.media_album_name || norm(current.album.name) === norm(a.media_album_name))
  )
    return current.album
  if (!a.media_album_name || !a.media_artist) return
  const { albums } = await request('search', {
    config_entry_id: target.entry,
    name: a.media_album_name,
    media_type: ['album'],
    limit: 20,
  })
  const matches = albums.filter(
    (album) =>
      norm(album.name) === norm(a.media_album_name) &&
      album.artists?.some((artist) => norm(artist.name) === norm(a.media_artist)),
  )
  return matches.find((album) => album.uri.startsWith('library://')) || matches[0]
}

export async function albumAction(host, action, index) {
  const view=host.m.S.albumFlip
  if (action==='play' || action==='next')
    return songRequest(host,view,action,index,()=>performAlbumAction(host,action,index,view))
  return performAlbumAction(host,action,index)
}

async function performAlbumAction(host, action, index, source) {
  const { m, detail, hass } = host,
    { S } = m,
    id = detail?.[1]
  const target = m.C.players?.[id]?.music
  if (detail?.[0] !== 'media' || !target || S.mpTab || !S.online || m.missing(id)) return
  if (m.C.personalMusic && action !== 'close') {
    const ready = await accountReady(host)
    if (host.m !== m || host.detail !== detail || S.mpTab) return
    if (!ready) return libraryAction(host,'open')
  }
  const a = m.attr(id)
  if (action === 'open') {
    const view = (S.albumFlip = { id, key: key(a), open: true, loading: true, tracks: [] })
    host.queue()
    try {
      const album = await resolveAlbum(hass, target, a, m)
      if (!album?.uri) {
        view.error = 'Kein eindeutiges Album gefunden.'
        return
      }
      if (S.albumFlip !== view || !view.open) return
      view.album = album
      if (m.C.personalMusic) void fillAlbumYear(host,album)
      if (m.C.personalMusic) {
        const songs = await personalItems(m.C.account, album.uri)
        view.tracks = songs.map(t => ({title:t.name,media_content_id:t.uri,artists:t.artists}))
      } else {
      const result = await hass.callWS({
        type: 'media_player/browse_media',
        entity_id: target.entity,
        media_content_type: 'music',
        media_content_id: album.uri,
      })
      view.tracks = result.children.filter((t) => t.can_play !== false && t.media_content_id)
      }
      if (!view.tracks.length) view.error = 'Keine Titel verfügbar.'
    } catch {
      view.error = 'Album konnte nicht geladen werden.'
    } finally {
      view.loading = false
      if (S.albumFlip === view) host.queue()
    }
    return
  }
  const view = S.albumFlip
  if ((source && source!==view) || !view?.open || view.id !== id || view.key !== key(a)) return
  if (action === 'close') {
    view.open = false
    host.queue()
    return
  }
  const track = view.tracks[Number(index)]
  if (!['play', 'next'].includes(action) || !track || view.sending) return
  view.sending = true
  view.note = view.error = ''
  host.queue()
  try {
    if (action === 'next') await enqueueTrack(host, id, track.media_content_id, track.title)
    else await hass.callService('music_assistant', 'play_media', asUser(m, {
      entity_id: target.entity,
      media_id: view.album.uri,
      start_item: track.media_content_id,
      enqueue: 'replace',
      shuffle: false,
    }))
    if (action === 'next') { tick(host,view,index); view.note = 'Spielt als Nächstes' }
    void refreshQueue(host, id)
  } catch (error) {
    view.error = error.message === 'native-account' ? nativeHint : error.message === 'not-confirmed' ? 'Einreihen noch nicht bestätigt.' : 'Wiedergabe fehlgeschlagen.'
  } finally {
    view.sending = false
    if (S.albumFlip === view) host.queue()
  }
}

export function flipCover(m, id, art) {
  if (!art || !m.C.players?.[id]?.music) return art
  const { S, esc } = m,
    a = m.attr(id),
    v = S.albumFlip
  const view = v?.id === id && v.key === key(a) ? v : null
  const open = view?.open
  const name = esc(albumTitle(view?.album) || a.media_album_name || 'Album')
  const playback=listPlayback(m,id,view?.tracks)
  const rows =
    view?.tracks
      .map((t, i) => {
        const raw = t.title || 'Titel ' + (i + 1)
        const prefix = a.media_artist + ' - '
        const title = a.media_artist && raw.startsWith(prefix) ? raw.slice(prefix.length) : raw
        const current = playback.index===i || (playback.action && playback.index<0 &&
          !(playback.spotify && spotifyTrack(t.media_content_id)) && !t.artists?.length &&
          (norm(title) === norm(a.media_title) || norm(title).endsWith(' - ' + norm(a.media_title))))
        return `<div class="mp-album-row" data-similar="album:${i}"><button data-action="${current?playback.action:'album:play:'+i}" aria-label="${esc(title)} ${current?playback.verb:'abspielen'}" ${current ? 'aria-current="true"' : ''} ${view.sending ? 'disabled' : ''}><span>${current ? icon('music', 16) : i + 1}</span><b>${esc(title)}</b>${current?playback.glyph(16):songIcon(view,i,'play',icon('play', 13))}</button><button data-action="album:next:${i}" aria-label="${esc(title)} als Nächstes spielen" ${view.sending ? 'disabled' : ''}>${songIcon(view,i,'next',icon('trackNext', 17))}</button></div>`
      })
      .join('') || ''
  return `<div class="mp-flip ${open ? 'turned' : ''}">
    <button class="mp-front" data-action="album:open" aria-label="Albumtitel anzeigen" ${open ? 'inert' : ''}>${art}</button>
    <div class="mp-back" ${open ? '' : 'inert'}>
      <button data-action="album:close" aria-label="Zurück zum Cover"><span>‹</span><b>${name}</b></button>
      <div role="status" class="${view?.note && !view.error && !view.loading ? 'mp-confirm' : ''}">${view?.loading ? 'Titel werden geladen …' : view?.error || view?.note || ''}</div>
      <div class="mp-album-list" data-key="${name}">${rows}</div>
    </div></div>`
}
