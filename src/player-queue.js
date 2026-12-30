import { btn, icon } from './ui.js'
import { nativeRows } from './queue-order.js'
import { asUser } from './music-account.js'
export const musicPageSize = 120
export const beats = '<i aria-hidden="true"><em></em><em></em><em></em><em></em></i>'

export async function readQueue(hass, entity, skip = 0, limit = musicPageSize, username, tail = false) {
  async function get(params) {
    const { response } = await hass.callWS({
      type: 'call_service', domain: 'music_assistant', service: 'get_queue',
      service_data: { entity_id: entity, ...(username ? {username} : {}), ...params }, return_response: true,
    })
    return response[entity] || response
  }
  // The cache-only request locates the current track even deep inside a playlist.
  const info = await get({})
  if (!info.active || !info.current_item) return null
  const offset = tail ? Math.max(0, info.items - 1) : (info.current_index ?? 0) + 1 + skip
  const q = offset < info.items ? await get({ offset, limit }) : info
  const rows = q.queue_items || []
  const item = t => ({ name: t.name, ...t.media_item })
  return {
    current: item(info.current_item),
    upcoming: rows.map((t,i) => ({...item(t), order: info.queue_id && t.queue_item_id ?
      {queue:info.queue_id,item:t.queue_item_id,index:offset+i} : null})),
    more: rows.length > 0 && offset + rows.length < info.items,
  }
}

// Sonos may have a transport queue even when Music Assistant controls order.
export function queueModePlayer(m,id,mode = 'shuffle') {
  const members = m.attr(id).group_members
  const leader = members?.includes(id) && m.C.players?.[members[0]] && !m.missing(members[0]) ? members[0] : id
  for (const speaker of new Set([leader,id])) {
    const entity = m.C.players?.[speaker]?.music?.entity
    if (!entity || m.missing(entity)) continue
    const a = m.attr(entity)
    const available = mode === 'transport' || (mode === 'repeat' ? ['off','all','one'].includes(a.repeat) : typeof a.shuffle === 'boolean')
    if (a.active_queue && available &&
        ['playing','paused','buffering'].includes(m.state(entity))) return entity
  }
  return leader
}

export function queueKey(m, id) {
  const a = m.attr(id)
  return JSON.stringify([id, a.media_title, a.media_artist, a.queue_position, a.queue_size, m.attr(queueModePlayer(m,id)).shuffle, m.attr(m.C.players?.[id]?.music?.entity)?.active_queue])
}

export async function refreshQueue(host, id, more = false) {
  const { m, hass } = host
  const { S, C } = m
  if (S.demo || host.detail?.[1] !== id || !hass?.callWS) return
  const request = host.queueRequest = {}
  host.queueTrackKey = queueKey(m, id)
  const target = C.players?.[id]?.music
  const skip = more ? S.mpQueue.length - 1 : 0
  let rows, page
  if (target && !nativeQueue(m, id) && !m.missing(target.entity)) {
    page = await readQueue(hass, target.entity, skip, musicPageSize, C.account?.username).catch(() => null)
    if (page) rows = [...(more ? S.mpQueue : [page.current]), ...page.upcoming]
  }
  if (more && !page) {
    if (host.queueRequest === request && host.m === m && host.detail?.[1] === id) {
      S.queueMoreError = true
      host.toast('Warteschlange konnte nicht nachgeladen werden.')
    }
    return
  }
  if (!rows && hass.services?.sonos?.get_queue && m.attr(id).media_duration) {
    try {
      rows = await sonosRows(hass, id, S.mpTab === 'queue', C.queuePlayers)
    } catch {}
  }
  if (host.queueRequest !== request || host.m !== m || host.detail?.[1] !== id) return
  S.queueMoreError = false
  S.mpQueue = Array.isArray(rows) ? rows : []
  S.mpQueueMA = !!page
  S.mpQueueMore = !!page?.more
  host.queue()
}

// A Sonos Spotify session can be visible in MA without being controlled by MA.
export function nativeQueue(m, id) {
  const target = m.C.players?.[id]?.music
  return !!target && m.attr(id).queue_position > 0 && !m.attr(target.entity).active_queue
}

export function spotifyTrack(uri) {
  return String(uri || '').replace(/%3a/ig, ':')
    .match(/^(?:x-sonos-spotify:)?spotify(?:--[\w-]+)?(?::\/\/track\/|:track:)([a-zA-Z0-9]{22})(?:[?#]|$)/i)?.[1]
}

export const nativeHint = 'Starte zuerst einen Song über „Meine Musik“. Die Sonos-Warteschlange hat kein bestätigtes Spotify-Konto.'

// Native playback requires an explicitly mapped owner and Sonos service number.
export function ownsNative(host, id) {
  const {m,hass} = host
  const account = m.C.account
  const source = m.attr(id).media_content_id || ''
  const mapping = m.C.nativeSpotify
  const serial = /[?&]sn=(\d+)(?:&|$)/.exec(source)?.[1]
  return !!account?.username && account.username === mapping?.username &&
    Number.isSafeInteger(mapping.serial) && serial === String(mapping.serial) &&
    account.id === m.C.musicUser &&
    hass.user?.id === account.id && hass.user.is_owner === true &&
    /^x-sonos-spotify:/i.test(source)
}

export async function resolveSpotify(account, uri) {
  const track = spotifyTrack(uri)
  if (track) return track
  const libraryId = /^library:\/\/track\/(\d+)$/.exec(uri)?.[1]
  if (!libraryId || !account) return
  const song = await account.call('music/tracks/get', {
    item_id:libraryId,provider_instance_id_or_domain:'library',allow_update_metadata:false,
  })
  return song.provider_mappings?.find(p => p.provider_instance === account.provider &&
    /^[a-zA-Z0-9]{22}$/.test(p.item_id))?.item_id
}

const spinner = '<svg class="q-spinner" viewBox="0 0 24 24" role="status" aria-label="Wird verarbeitet">'+
  Array.from({length:10},(_,i)=>`<path transform="rotate(${i*36} 12 12)" opacity="${(i+1)/10}" d="M12 2v4.5"/>`).join('')+'</svg>'

export function songIcon(view,index,action,normal) {
  const match=state=>state?.index===index && state.action===action
  return match(view.pendingSong) ? spinner : match(view.ack) ? checkmark : normal
}

// Show feedback before even the account check, including on slow connections.
export async function songRequest(host,view,action,arg,send) {
  if (!view || view.pendingSong || view.sending || view.loading) return
  view.pendingSong={index:arg==='collection'?arg:Number(arg),action}
  view.ack=null
  host.queue()
  try { return await send() }
  finally {
    view.pendingSong=null
    if (host.m?.S.library===view || host.m?.S.albumFlip===view) host.queue()
  }
}

export function tick(host, view, index, action = 'next') {
  const ack = view.ack = {index:Number(index), action}
  host.queue()
  setTimeout(() => {
    if (view.ack !== ack) return
    view.ack = null
    if (host.m?.S.library === view || host.m?.S.albumFlip === view) host.queue()
  },950)
}
export const checkmark = '<svg class="q-check" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11"/><path d="M6.5 12l3.6 3.6L18 8"/></svg>'

export async function enqueueTrack(host, id, uri, title, enqueue = 'next') {
  if (!['next','add'].includes(enqueue)) throw Error('Invalid queue action')
  const {m,hass} = host
  const native = nativeQueue(m,id)
  const entity = m.C.players[id].music.entity
  let track
  if (native) {
    if (m.C.personalMusic && !ownsNative(host,id)) throw Error('native-account')
    track = await resolveSpotify(m.C.account,uri)
    if (!track || host.m !== m || (m.C.personalMusic && !ownsNative(host,id))) throw Error('native-account')
    await hass.callService('media_player','play_media',{
      entity_id:id,media_content_type:'music',
      media_content_id:'https://open.spotify.com/track/'+track,
      enqueue,extra:{title},
    })
  } else {
    await hass.callService('music_assistant','play_media',asUser(m,{
      entity_id:entity,media_id:uri,enqueue,
    }))
  }
  if (!m.C.personalMusic || !hass.callWS) return
  // Only retry the read. A second write would duplicate the song.
  for (const delay of [0,300,700,1200]) {
    if (delay) await new Promise(resolve=>setTimeout(resolve,delay))
    if (host.m !== m || host.detail?.[1] !== id) return
    if (native) {
      const rows = await sonosRows(hass,id,false).catch(()=>[])
      const selected = enqueue === 'add' ? rows?.at(-1) : rows?.[Number(m.attr(id).queue_position)]
      if (spotifyTrack(selected?.media_content_id) === track) return
    } else {
      const page = await readQueue(hass,entity,0,1,m.C.account.username,enqueue === 'add').catch(()=>null)
      const next = page?.upcoming[0]
      if (next && (next.uri === uri || (spotifyTrack(uri) && spotifyTrack(next.uri) === spotifyTrack(uri)) ||
        next.name === title || title?.endsWith(' - '+next.name))) return
    }
  }
  throw Error('not-confirmed')
}

async function sonosRows(hass, id, details = true, rooms) {
  if (details) {
    const rows = await nativeRows(hass, id, rooms).catch(() => null)
    if (rows) return rows
  }
  const { response } = await hass.callWS({
    type: 'call_service', domain: 'sonos', service: 'get_queue',
    service_data: { entity_id: id }, return_response: true,
  })
  const result = response?.[id] || response
  return result?.queue || result?.items || result
}

export async function libraryQueue(host, id, skip, limit) {
  const { m, hass } = host
  if (!nativeQueue(m, id))
    return readQueue(hass, m.C.players[id].music.entity, skip, limit, m.C.account?.username)
  const rows = await sonosRows(hass, id, true, m.C.queuePlayers)
  const position = Number(m.attr(id).queue_position)
  const start = position + skip
  const item = row => ({
    name: row.media_title || 'Unbekannter Titel',
    order: row.order,
    artists: row.media_artist ? [{ name: row.media_artist }] : [],
    media_type: 'track',
  })
  return {
    current: item(rows[position - 1] || m.attr(id)),
    upcoming: rows.slice(start, start + limit).map(item),
    more: rows.length > start + limit,
  }
}

// Use the same transport as the player. Upcoming queue duplicates stay separate.
export function listPlayback(m,id,rows=[]) {
  if (!m.state || !m.attr || !id) return {index:-1}
  const target=queueModePlayer(m,id,'transport')
  const state=m.state(target)
  const paused=state==='paused'
  if (!paused && !['playing','buffering'].includes(state)) return {index:-1}
  const a=m.attr(id), source=m.attr(target)
  const clean=s=>String(s || '').trim().normalize('NFKC').toLowerCase()
  const title=clean(source.media_title || a.media_title)
  const artist=clean(source.media_artist || a.media_artist)
  const current=m.S.mpQueueMA && m.S.mpQueue?.[0]
  const uri=t=>t.uri || t.media_content_id
  const track=t=>!t.media_type || t.media_type==='track'
  const spotify=spotifyTrack(source.media_content_id) || spotifyTrack(a.media_content_id)
  let index=spotify ? rows.findIndex(t=>track(t) && spotifyTrack(uri(t))===spotify) : -1
  const compatible=t=>track(t) && (!spotify || !spotifyTrack(uri(t)))
  const artistKey=s=>clean(s).replace(/\s*(?:,|\/|;|&|\bfeat\.?|\bft\.?)\s*/g,'|')
  const sameArtist=t=>{
    const names=(t.artists || []).map(x=>x.name || x).filter(Boolean)
    const key=artistKey(artist)
    return names.length>0 && (artistKey(names.join(','))===key ||
      (names.length===1 && artistKey(names[0])===key.split('|')[0]) ||
      (!key.includes('|') && artistKey(names[0])===key))
  }
  if (index<0 && current?.uri && (!title || clean(current.name)===title))
    index=rows.findIndex(t=>compatible(t) && uri(t)===current.uri)
  if (index<0 && title && artist)
    index=rows.findIndex(t=>compatible(t) && clean(t.name || t.title)===title &&
      sameArtist(t))
  const action='mp:play:'+id+':'+(paused?'resume':'pause')
  return {index,spotify,action,paused,verb:paused?'fortsetzen':'pausieren',
    indicator:paused?beats.replace('<i ','<i class="q-paused" '):beats,
    glyph:size=>m.S.listPending===action ? spinner : icon(paused?'play':'pause',size)}
}

export function queueTransport(m,id) {
  const p=listPlayback(m,id)
  return p.action ? btn(p.action,p.glyph(18),p.paused?'Fortsetzen':'Pausieren','q-transport') : ''
}
