import { startStage, startingRoom, startProgress } from './speaker-start.js'
import { lyricsView } from './live-lyrics.js'
import { partyView } from './music-party.js'
import { defaultLikedPlayback } from './music-account.js'
import { albumTitle, albumYear } from './album-year.js'
import { artistLinks } from './music-artist.js'
import { playerHeart } from './music-save.js'
import { playlistView } from './queue-playlist.js'
import { clearQueueButton, queueGrip, queueArt, swipeRow } from './queue-order.js'
import { beats, listPlayback, queueTransport, queueModePlayer } from './player-queue.js'
import { flipCover } from './album-flip.js'
import { libraryView } from './music-library.js'
import { btn, icon } from './ui.js'
import {
  needsPower,
  trackKey,
  content,
  room,
  group,
  levels,
  average,
  position,
  palette,
  speakers,
  steps,
} from './media.js'
const scrollText = (tag, text, key = text) =>
  `<${tag} class="mp-scroll"><span data-key="${key}">${text}</span></${tag}>`
const time = (v) => Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0')
const control = (key, path, label, cls = '') =>
  btn('mp:' + key, icon(path, cls === 'main' ? 30 : 22), label, cls)
function imageKey(url) {
  if (!url) return ''
  try {
    return new URL(url, location.origin).href
  } catch {
    return ''
  }
}
function image(m, url, id = '') {
  if (!url) return ''
  try {
    const u = new URL(url, location.origin)
    if (m.S.badArt?.has(u.href)) return ''
    if (
      (u.origin === location.origin && ['http:', 'https:', 'blob:'].includes(u.protocol)) ||
      u.protocol === 'https:' ||
      (m.S.demo && url.startsWith('data:image/svg+xml,'))
    )
      return `<img data-art="${m.esc(id)}" alt="" src="${m.esc(u.href)}" referrerpolicy="no-referrer">`
  } catch {}
  return ''
}
function info(m, id) {
  const a = m.attr(id),
    transport = queueModePlayer(m,id,'transport'),
    features = m.attr(transport).supported_features ?? a.supported_features ?? 0,
    state = m.state(transport),
    ids = group(m, id),
    playing = state === 'playing' || state === 'buffering'
  const { kind, title, station } = content(a, state)
  const seed = kind === 'radio' ? station : a.media_album_name || title
  const proxy = m.S.mpProxy?.[id]
  const favorite =
    kind === 'radio' &&
    favorites(m, id).find((t) => String(t.title).toLowerCase() === String(station).toLowerCase())
  const candidates = [
    proxy?.key === trackKey(a) && proxy.url,
    a.entity_picture_local,
    a.entity_picture,
    a.media_image_url,
    a.album_art_uri,
    ...ids
      .filter((k) => k !== id && m.attr(k).media_title === a.media_title)
      .map((k) => m.attr(k).entity_picture),
    favorite?.thumbnail,
  ]
  const url = candidates.find((u) => u && image(m, u, id))
  const sampled = m.C.media_options?.cover_colors !== false && m.S.art?.get(imageKey(url))
  const colors = sampled || (/^radioeins$/i.test(seed) ? ['#e74b72', '#812b98'] : palette(seed))
  const style = `--a:${colors[0]};--b:${colors[1]}`
  const art =
    kind === 'tv'
      ? '<span class="mp-art">' + icon('tv', 80) + '</span>'
      : url
        ? `<span class="mp-art" data-key="${m.esc(imageKey(url))}">${image(m, url, id)}</span>`
        : ''
  const name = m.esc(ids.map((k) => room(m, k)).join(' + '))
  const play =
    !m.missing(id) && features & (playing ? 1 : 16384)
      ? control('play:' + id, playing ? 'pause' : 'play', playing ? 'Pause' : 'Abspielen', 'main')
      : ''
  return { a, ids, kind, playing, features, style, art, sampled, name, play, title: m.esc(title), station }
}
export function mini(m) {
  const ids = [
    ...new Set(
      [...(m.C.radioGroup || []), ...speakers(m)]
        .filter((k) => ['playing', 'paused'].includes(m.state(k)))
        .map((k) => group(m, k)[0]),
    ),
  ]
  if (m.C.child) {
    const allowed = m.C.child.speakers || []
    const rooms = allowed.filter(k => !m.missing(k) && group(m, k)[0] === k)
    ids.splice(0, ids.length, ...rooms)
  }
  if (!ids.length && m.C.radioGroup?.length) ids.push(m.C.radioGroup[0])
  if (!m.C.child) for (const k of speakers(m)) {
    if (m.C.players[k].wakeActivity && !ids.includes(k) && group(m,k)[0]===k) ids.push(k)
  }
  const playing = ids.filter(k => m.state(k) === 'playing')
  const active = playing.join(',')
  // Keep a deliberate swipe until playback moves to another speaker.
  if (!ids.includes(m.S.mpId) || (playing.length && active !== m.S.mpActive && !playing.includes(m.S.mpId))) m.S.mpId = null
  m.S.mpActive = active
  const priority=k=>m.state(k)==='playing' ? (m.attr(k).media_title ? 2 : 1) : 0
  ids.sort((a,b)=>priority(b)-priority(a))
  if (!ids.length) return ''
  const id = m.S.mpId || ids[0]
  m.S.mpIds = ids
  const x = info(m, id)
  const standby = m.C.players[id]?.wakeActivity && (needsPower(m,id) || x.kind === 'idle')
  const stage = startStage(m,id)
  const readyLabel = m.C.players[id]?.start ? 'Sonos bereit' : 'Player öffnen'
  const standbyLabel = stage ? startingRoom(m,id) ? stage + ' …' :
    stage === 'Steckdose' ? 'Aus · Einschalten' : stage + ' fehlt' : needsPower(m,id) ? m.S.speakerWake?.id===id ? 'Startet …' : 'Einschalten' : readyLabel
  return `<div class="glass row player mp-mini" style="${x.style}"><button class="row track" data-action="media:${id}">${stage ? '' : x.art}<span>${scrollText('b', standby ? standbyLabel : x.kind === 'idle' ? m.C.child ? 'Meine Musik' : 'Radioeins' : x.title)}<small>${x.name}</small></span></button>${standby ? btn('roomPlayer:'+id,icon('speaker'),standbyLabel,'play') : x.kind === 'idle' && !m.C.child ? btn('radio', icon('play'), 'Radioeins starten', 'play') : x.kind === 'tv' ? '' : x.play}${ids.length > 1 ? '<div class="mp-dots">' + ids.map((k) => `<i class="${id === k ? 'active' : ''}"></i>`).join('') + '</div>' : ''}</div>`
}
export function favorites(m, id) {
  // Native Spotify favorites are tied to the account registered on Sonos.
  if (m.C.personalMusic) return (m.S.favorites?.[id] || []).filter(t =>
    t.media_class === 'genre' || (m.C.stationFavorite && t.media_content_id === m.C.stationFavorite))
  const own = m.C.media_options?.favorites
  if (Array.isArray(own) && own.length)
    return own.filter((t) => t?.title && (t.source || (t.media_content_type && t.media_content_id)))
  if (m.S.favorites?.[id]?.length) return m.S.favorites[id]
  if (m.C.sonosFavorites?.length && (m.C.players?.[id]?.sonos || m.C.radioGroup?.includes(id)))
    return m.C.sonosFavorites
  const list = (m.attr(id).source_list || []).map((source) => ({ title: source, source }))
  if (m.C.stationFavorite && m.C.radioGroup?.includes(id) && !list.some((x) => x.title === 'radioeins'))
    list.unshift({
      title: 'radioeins',
      media_content_id: m.C.stationFavorite,
      media_content_type: 'favorite_item_id',
    })
  return list
}
function volume(m, ids, key = 'all', vertical = false) {
  const rows = levels(m, ids),
    v = average(rows)
  const label = key === 'all' ? 'Lautstärke' : m.esc(room(m, key))
  return `<label class="mp-vol ${vertical ? 'vertical' : ''}" style="--v:${v}%">${vertical ? '' : '<span>' + icon('speaker', 18) + ' Lautstärke</span>'}<output>${v}${vertical ? '' : ' %'}</output><input type="range" min="0" max="100" value="${v}" data-mp="${key}" aria-label="${label}" ${rows.length ? '' : 'disabled'}></label>`
}
function tone(m, id, tv) {
  const items = Object.entries(m.C.players?.[id]?.settings || {}).filter(
    ([name, k]) => !m.missing(k) && (!tv || ['Nachtmodus', 'Sprachverbesserung'].includes(name)),
  )
  if (!items.length) return ''
  return (
    '<h3>Klang · ' +
    m.esc(room(m, id)) +
    '</h3><div class="mp-tones">' +
    items
      .map(([name, k]) => {
        const v = m.state(k),
          num = k.startsWith('number.')
        return num && m.S.mpTone === k
          ? `<div>${btn('mp:down:' + k, '−', name + ' senken')}${+v}${btn('mp:up:' + k, '+', name + ' erhöhen')}</div>`
          : btn(
              'mp:tone:' + k,
              `<small>${name}</small><b>${num ? (+v > 0 ? '+' : '') + +v : v === 'on' ? 'An' : 'Aus'}</b>`,
            )
      })
      .join('') +
    '</div>'
  )
}
function mixer(m, id, x) {
  const all = speakers(m).filter((k) => m.C.players[k].sonos)
  if (!all.includes(id)) all.splice(0, all.length, id)
  const faders = ['all', ...all].map((k) => {
    const master = k === 'all',
      inside = master || x.ids.includes(k)
    const name = master ? 'Alle' : m.esc(room(m, k))
    const wake = !master && needsPower(m,k)
    const starting = wake && m.S.speakerWake?.id === k
    const player = master || (m.missing(k) && !wake) ? '' :
      btn('roomPlayer:' + k, 'Player', name + ' · Player öffnen', 'mp-open')
    return `<div class="${inside ? '' : 'apart'}">${volume(m, master ? x.ids : [k], k, true)}<button data-action="mp:join:${k}" ${master || starting || (m.missing(k) && !wake) ? 'disabled' : ''}><b class="${name.length > 9 ? 'wide-name' : ''}">${name}</b>${master ? 'Gruppe' : starting ? 'Startet …' : wake ? 'Ein + dazu' : m.missing(k) ? 'Offline' : inside ? '✓ dabei' : '+ dazu'}</button>${player}</div>`
  })
  return `<div class="mp-group">Gruppe · <b>${x.name}</b></div><div class="mp-faders">${faders.join('')}</div>${m.S.wakeError && all.some(k=>needsPower(m,k)) ? '<small role="status">'+m.esc(m.S.wakeError)+'</small>' : ''}${all.length > 1 ? '<div class="mp-foot">' + btn('mp:all', 'Überall abspielen') + btn('mp:solo', 'Nur ' + m.esc(room(m, id))) + '</div>' : ''}${tone(m, id)}<small>„Alle“ verschiebt die Gruppe gemeinsam. „Player“ öffnet den Raum. Der Raumname ändert die Gruppe.</small>`
}
function queueText(...values) {
  return values.find((v) => typeof v === 'string' && v.trim())?.trim() || ''
}
function queueTrack(item) {
  return {
    title: queueText(item?.media_title, item?.title, item?.name, item) || 'Unbekannter Titel',
    artist: queueText(item?.media_artist, item?.artist, item?.creator, item?.artists?.map(a => a.name).join(', ')),
  }
}
export function mediaView(host, id) {
  const m = host.m,
    { S, C, esc } = m,
    x = info(m, id),
    { a, ids, kind, playing, style, art, name, play, title, station } = x
  const artistText = (name,artists) => C.players?.[id]?.music && name
    ? artistLinks(m,artists?.length ? artists : [{name}]) : esc(name || '')
  const f = a.supported_features || 0,
    sonos = C.players?.[id]?.sonos
  if (S.mpTab !== 'mix' && host.mpRoom === id && sonos && ids.length > 1) {
    const target = esc(room(m, id))
    return `<section class="mp mix"><header><div><h2 id="heading">${target}</h2><small>Sonos-Gruppe</small></div>${btn('close', icon('close'), 'Schließen', 'glass')}</header>
      <div class="mp-body"><div class="mp-group">${name}</div>
      <p>Für eigene Musik wird ${target} aus der Gruppe getrennt.</p>
      <div class="mp-foot">${btn('mp:detach', 'Nur ' + target)}${btn('media:' + id, 'Gruppe steuern')}</div></div>
      <div class="mp-alert" role="status"></div></section>`
  }
  const live = kind === 'radio',
    music = kind === 'music',
    offline = m.missing(id) || needsPower(m,id) || !S.online
  const tab = offline && S.mpTab !== 'mix' ? '' : S.mpTab
  const date = Date.parse(m.entity(id).last_changed)
  const since = Number.isFinite(date)
    ? ' · seit ' + new Date(date).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
    : ''
  const status = playing ? 'Spielt' : m.state(id) === 'paused' ? 'Pausiert' : 'Bereit'
  const source = a.source || (/^spotify/i.test(a.media_content_id) ? 'Spotify' : sonos ? 'Sonos' : '')
  const header =
    tab === 'saveQueue' ? 'Spotify-Playlist' : tab === 'lyrics' ? 'Live-Lyrics' : tab === 'karaoke' ? 'Karaoke' : tab === 'party' ? 'Party' : tab === 'library' ? 'Meine Musik' : tab === 'mix'
      ? 'Lautsprecher'
      : tab === 'queue'
        ? 'Warteschlange'
        : tab === 'sleep'
          ? 'Schlaf-Timer'
          : name
  const sub = tab === 'library' ? name : offline
    ? S.speakerWake?.id === id ? 'Wird eingeschaltet …' : 'Nicht erreichbar'
    : tab
      ? esc(station) + ' · ' + status
      : ids.length > 1
        ? ids.length + ' Lautsprecher · Sonos'
        : status + (source ? ' · ' + esc(source) : '')
  const remaining = Math.max(0, Math.ceil(((S.sleep?.[id] || 0) - Date.now()) / 60000))
  const timer = !C.child && sonos && (S.demo || host.hass.services?.sonos?.set_sleep_timer)
  const mute =
    f & 8
      ? control(
          'mute',
          a.is_volume_muted ? 'muted' : 'speaker',
          a.is_volume_muted ? 'Ton an' : 'Stumm',
          a.is_volume_muted ? 'on' : 'glass',
        )
      : ''
  const vol = levels(m, ids).length ? volume(m, ids) : ''
  const queue = S.mpQueue || []
  const current = S.mpQueueMA ? 0 :
    Number(a.queue_position) > 0
      ? Number(a.queue_position) - 1
      : queue.findIndex((item) => queueTrack(item).title === a.media_title)
  const isSonos = sonos || C.radioGroup?.includes(id)
  const fav = C.child || isSonos ? [] : favorites(m, id).filter(
    t => t.source ? f & 2048 : f & 512,
  )
  S.mpFav = fav
  const tiles = fav.length
    ? `<button class="mp-fold" data-action="mp:favorites" aria-expanded="${!!S.mpFavOpen}">Favoriten · ${fav.length}<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2"/></svg></button>` +
      (!S.mpFavOpen
        ? ''
        : '<div class="mp-fav">' +
          fav
            .map((t, i) => {
              const [a1, b] = [
                ['#df4569', '#862f98'],
                ['#355fc7', '#1d3576'],
                ['#f5a331', '#c0432b'],
                ['#36c1a8', '#296fcf'],
                ['#9971d7', '#3c327b'],
              ][i % 5]
              return btn(
                'mp:fav:' + i,
                `<span class="mp-art" style="--a:${a1};--b:${b}">${image(m, t.thumbnail) || icon('music', 26)}</span><span class="mp-fav-title">${esc(t.title)}</span>`,
                esc(t.title),
                t.title === station || t.title === a.source ? 'selected' : '',
              )
            })
            .join('') +
          '</div>')
    : ''
  const old = esc(S.mpLast?.[id] || a.media_title || '')
  let body = ''
  if (offline && S.online && needsPower(m,id) && tab !== 'mix') {
    const starting = startingRoom(m,id)
    const stage = startStage(m,id)
    const hint = stage ? (starting ? 'Warte auf ' + stage : stage + ' nicht bereit') : ''
    if (starting && C.players[id].start)
      body = '<div role="status" class="wz-start"><h2>' + esc(C.players[id].name) +
        ' startet …</h2>' + startProgress(m,id) + '</div>'
    else body = '<div role="status">' + icon('speaker',48) + '<h2>' +
      esc(C.players[id].name) + (starting ? ' startet …' : ' ist offline') + '</h2><p>' +
      (starting ? hint || 'SofaBaton · Warte auf Sonos' : esc(S.wakeError || hint || 'Über SofaBaton einschalten')) + '</p></div>' +
      (starting ? '' : btn('mp:wake','Einschalten','','ml-open'))
  } else if (offline && tab !== 'mix')
    body = `<p class="mp-error">Lautsprecher nicht erreichbar${since}</p><div style="filter:grayscale(1)">${art}<b>${old}</b></div>`
  else if (tab === 'lyrics' || tab === 'karaoke') body = lyricsView(m,id,play)
  else if (tab === 'party' && host.hass.user?.is_admin) body = partyView(m,id)
  else if (tab === 'saveQueue') body = playlistView(m)
  else if (tab === 'library') body = libraryView(m)
  else if (tab === 'mix') body = mixer(m, id, x)
  else if (tab === 'queue') {
    const now = S.mpQueueMA ? queue[0] : a.media_title ? {...a,order:queue[current]?.order} : queue[current]
    const rows = queue.slice(current + 1)
    if (now) rows.unshift(now)
    const upcoming = queue.slice(current+1)
    body = (queue.length ? clearQueueButton(m,upcoming.length>0) : '') + rows.map((item, i) => {
        const track = queueTrack(item)
        const active = now && i === 0
        const index = i - (now ? 1 : 0)
        const controls = active ? (listPlayback(m,id).indicator || '') + queueTransport(m,id) :
          queueGrip(m, upcoming, index, esc(track.title))
        const html = `<div class="mp-song" data-similar="${active && !S.mpQueueMA ? 'player' : 'queue:'+(active?0:current+1+index)}" ${active ? 'aria-current="true"' : ''}>${queueArt(m,item,active && (a.entity_picture_local || a.entity_picture))}<div class="q-title"><b>${esc(track.title)}</b>${track.artist ? '<small>' + artistText(track.artist,item.artists) + '</small>' : ''}</div>${controls}</div>`
        return active ? html : swipeRow(m,item,current+1+index,esc(track.title),html)
      }).join('') + (S.mpQueueMore ? btn('mp:moreQueue', 'Mehr laden', '', 'chip') : '')
  }
  else if (tab === 'sleep')
    body = `<div class="mp-ring"><b>${remaining ? remaining + ' min' : 'Aus'}</b>${steps(m)
      .map((v, i, list) =>
        btn('mp:timer:' + v, String(v), v + ' Minuten').replace(
          '<button',
          `<button style="--angle:${(360 * i) / list.length}deg"`,
        ),
      )
      .join('')}</div>${remaining ? btn('mp:timer:0', 'Timer löschen', '', 'chip') : ''}`
  else if (kind === 'tv') body = art + '<b>' + esc(a.source) + '</b>' + vol + mute + tone(m, id, true)
  else {
    if (live)
      body =
        art +
        `<div>${esc(station) !== title ? scrollText('small', esc(station)) : ''}${scrollText('h2', title)}<small><strong>LIVE</strong> ${playing ? 'Läuft' : status + since}</small></div><div class="mp-controls">${timer ? control('sleep', 'moon', 'Schlaf-Timer', 'glass') : ''}${play}${mute}</div>` +
        vol +
        tiles
    else if (music) {
      const p = position(a, playing)
      const shuffle = m.attr(queueModePlayer(m,id))
      const repeat = m.attr(queueModePlayer(m,id,'repeat'))
      const now = S.mpQueueMA && S.mpQueue?.[0]
      const artists = now?.name === a.media_title ? now.artists : null
      const album = [now?.name === a.media_title && now.album, S.albumFlip?.id === id && S.albumFlip.album]
        .find(item=>item?.name === a.media_album_name && albumYear(item))
      const albumLabel = albumTitle(album) || a.media_album_name || ''
      body =
        flipCover(m,id,art) +
        `<div class="mp-track">${playerHeart(m,id,a)}${C.personalMusic && !C.child && !S.demo && C.players[id]?.music && a.media_artist && a.media_title ? btn('mp:similar',icon('spark',22),'Ähnliche Songs','mp-similar'):''}${playing ? beats : ''}${scrollText('h2', title)}${scrollText('small', [artistText(a.media_artist,artists),esc(albumLabel)].filter(Boolean).join(' · '),esc([a.media_artist,albumLabel].join(' · ')))}</div>` +
        (a.media_duration > 0
          ? `<div class="mp-seek"><input type="range" data-mp="seek" style="--pos:${(p / a.media_duration) * 100}%" aria-label="Position" max="${+a.media_duration}" value="${p}" ${f & 2 ? '' : 'disabled'}><small>${time(p)}</small><small>-${time(Math.floor(a.media_duration - p))}</small></div>`
          : '') +
        '<div class="mp-controls">' +
        ((shuffle.supported_features ?? f) & 32768 ? control('shuffle', 'shuffle', 'Zufall', shuffle.shuffle ? 'on' : '') : '') +
        (x.features & 16 ? control('prev', 'trackBack', 'Zurück', 'glass') : '') +
        play +
        (x.features & 32 ? control('next', 'trackNext', 'Weiter', 'glass') : '') +
        ((repeat.supported_features ?? f) & 262144
          ? control(
              'repeat',
              'repeat',
              'Wiederholen',
              repeat.repeat === 'one' ? 'on one' : repeat.repeat === 'all' ? 'on' : '',
            )
          : '') +
        '</div>' +
        vol +
        tiles
    } else if (defaultLikedPlayback(m,id))
      body = btn('mp:play:' + id, icon('heart',18) + ' Lieblingssongs abspielen', '', 'ml-open') + tiles
    else body = (old && play ? btn('mp:play:' + id, 'Weiterhören · ' + old, '', 'chip') : play) + tiles
    const next = queue[current + 1]
    body += `<div class="mp-foot">${next ? btn('mp:queue', 'Als Nächstes: ' + esc(queueTrack(next).title)) : queue.length || (music && C.players?.[id]?.music) ? btn('mp:queue', 'Warteschlange') : ''}${C.child ? '' : btn('mp:mix', icon('speaker', 16) + (ids.length > 1 ? name.replaceAll(' + ', ' · ') + ' ›' : '+ Räume'))}${timer && (!next || remaining) ? btn('mp:sleep', icon('moon', 15) + (remaining ? 'Aus in ' + remaining + ' min' : 'Timer')) : ''}</div>`
  }
  if (!tab && !offline && C.players?.[id]?.music) {
    if (C.players[id].start && !C.child && kind === 'idle' && !playing) {
      body = '<small>Steckdose an · Sonos Connect bereit</small>' +
        btn('mp:spotifyStart','Spotify auswählen','','ml-open') + body
    }
    const extra = !C.child && !S.demo
    const lyrics = extra && a.media_title ? btn('mp:lyrics',icon('mic',17)+' Lyrics','Live-Lyrics','ml-open') : ''
    const party = extra && host.hass.user?.is_admin ? btn('mp:party',icon('confetti',17)+' Party','Party','ml-open') : ''
    body = '<div class="mp-apps">'+btn('ml:open', icon('music', 17) + (lyrics || party ? ' Meine Musik' : ' Meine Musik · Suche  ›'), 'Meine Musik öffnen', 'ml-open') + lyrics + party + '</div>' + body
  }
  return `<section class="mp ${kind} ${tab || ''} ${x.sampled ? 'sampled' : ''} ${art ? '' : 'text-only'}" style="${style}"><header>${tab ? btn('mp:back', '‹', 'Zurück', 'glass') : ''}<div><h2 id="heading">${header}</h2><small>${sub}</small></div>${tab==='library' && !S.library?.setup && !S.library?.current && a.media_title ? queueTransport(m,id) : ''}${btn('close', icon('close'), 'Schließen', 'glass')}</header><div class="mp-body" data-key="${tab || kind}">${body}</div><div class="mp-alert" role="status"></div></section>`
}
