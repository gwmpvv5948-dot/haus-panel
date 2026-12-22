// Use HA's authenticated ingress for the calling user. Never persist an MA login.
export const musicSlug = 'd5369777_music_assistant'
export const musicSetup = '/app/' + musicSlug

export function linkedUser(id, user, links) {
  return !!(id && user?.enabled && user.username && user.user_id &&
    links.some(l => l.provider_type === 'homeassistant' &&
      l.provider_user_id === id && l.user_id === user.user_id))
}

export function selectAccount(id, user, links, sources) {
  if (!linkedUser(id,user,links)) return null
  const own = sources.filter(p => p.domain === 'spotify' && p.enabled &&
    p.access?.owner === user.user_id && p.access.sharing === 'private')
  if (own.length !== 1 || !own[0].instance_id) return null
  const provider = own[0].instance_id
  return { id, username: user.username, provider,
    liked: provider + '://playlist/liked_songs-' + provider }
}

export async function connect(hass) {
  const request = type => hass.callWS({type:'supervisor/ingress/' + type, slug:musicSlug})
  const [{ingress_url}, {session}] = await Promise.all([request('info'), request('session')])
  if (!session || !/^\/api\/hassio_ingress\/[\w-]+\//.test(ingress_url)) throw Error('Ingress')
  document.cookie = 'ingress_session=' + session + ';path=/api/hassio_ingress/;SameSite=Strict' +
    (location.protocol === 'https:' ? ';Secure' : '')
  const url = ingress_url.match(/^\/api\/hassio_ingress\/[\w-]+\//)[0] + 'api'
  return async (command, args = {}) => {
    const response = await fetch(url, {method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({command,args,message_id:'music'}), cache:'no-store',
      redirect:'error', signal:AbortSignal.timeout(15000)})
    if (!response.ok) throw Error(command)
    return response.json()
  }
}

export async function accountReady(host, force = false) {
  const {m, hass} = host
  const {C} = m
  if (!C.personalMusic) return true
  const id = hass.user?.id
  if (!id || id !== C.musicUser) return false
  if (!force && C.account?.id === id && Date.now() < C.account.expires) return true
  if (!C.checkMusic) C.checkMusic = (async () => {
    try {
      const call = await connect(hass)
      const user = await call('auth/me')
      const links = await call('auth/user/providers')
      const sources = await call('config/providers', {provider_domain:'spotify'})
      const account = selectAccount(id, user, links, sources)
      if (!account || host.m !== m || host.hass.user?.id !== id) throw Error('Account')
      C.account = {...account, call, expires:Date.now()+60000}
      C.likedPlaylist = account.liked
      return true
    } catch {
      C.account = C.likedPlaylist = null
      return false
    } finally { C.checkMusic = null }
  })()
  return C.checkMusic
}

export function asUser(m, args) {
  if (!m.C.personalMusic) return args
  const account = m.C.account
  if (!account || account.id !== m.C.musicUser) throw Error('Account')
  return {...args, username:account.username}
}

export async function personalItems(account, uri, refresh = false) {
  const match = /^([^:]+):\/\/(playlist|album|artist)\/(.+)$/.exec(uri)
  if (!match) throw Error('Collection')
  const [, provider, type, item_id] = match
  const command = type === 'artist' ? 'music/artists/artist_albums' :
    type === 'album' ? 'music/albums/album_tracks' : 'music/playlists/playlist_tracks'
  const rows = await account.call(command, {item_id,provider_instance_id_or_domain:provider,limit:null,
    ...(refresh && type === 'playlist' ? {force_refresh:true,strict_provider_instance:true} : {})})
  return rows.map(t => ({
    name:t.name, uri:t.uri, media_type:t.media_type, artists:t.artists,
    ...(t.added_at ? {added_at:t.added_at} : {}),
    image:t.metadata?.images?.find(i => i.type === 'thumb')?.path,
  }))
}

// An idle Sonos can still hold a queue, station or paused group source.
export function defaultLikedPlayback(m,id) {
  const {C,S} = m
  const player = C.players?.[id]
  if (!C.personalMusic || S.demo || !player?.sonos || !player.music?.entity ||
      !['idle','off'].includes(m.state(id)) || m.missing(id) || m.missing(player.music.entity)) return false
  const a = m.attr(id)
  if (a.group_members?.length && a.group_members[0] !== id) return false
  if (a.media_content_id || a.media_title || a.media_channel || a.media_playlist ||
      a.queue_size > 0 || a.queue_position > 0 || a.source && !/^sonos$/i.test(a.source)) return false
  const ma = m.attr(player.music.entity)
  return !ma.media_content_id && !ma.media_title && !ma.media_playlist &&
    !ma.active_queue && !['playing','paused','buffering'].includes(m.state(player.music.entity))
}
