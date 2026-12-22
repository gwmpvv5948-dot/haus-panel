import { albumTitle, albumYear, fillAlbumYears, fillAlbumYear } from './album-year.js'
import { artistLinks, openArtist } from './music-artist.js'
import { rememberLikes } from './music-save.js'
import { loadLast, lastSeed, openSimilar, hasLast, canDiscover, discoverAction, discoveryHeader, feedback } from './music-discover.js'
import { setupAction, setupView, pendingSetup } from './spotify-setup.js'
import { clearQueueButton, queueGrip, queueArt, swipeRow } from './queue-order.js'
import { accountReady, asUser, personalItems } from './music-account.js'
import { musicPageSize as pageSize, spotifyTrack, beats, libraryQueue, enqueueTrack, refreshQueue, nativeQueue, nativeHint, tick, checkmark } from './player-queue.js'
import { btn, icon } from './ui.js'

const categories = { playlist: 'Playlists', album: 'Alben', track: 'Songs', artist: 'Künstler' }

// Match physical speakers across both integrations, never guess from the room order.
export function linkMusic(players, registry, devices, mapping = {}) {
  const hardware = new Map(devices.map((d) => [d.id, d]))
  const candidates = registry.filter(
    (e) =>
      e.platform === 'music_assistant' &&
      e.entity_id.startsWith('media_player.') &&
      !e.disabled_by &&
      !e.hidden_by,
  )
  for (const [id, player] of Object.entries(players)) {
    if (!player.sonos) continue
    const device = hardware.get(registry.find((e) => e.entity_id === id)?.device_id)
    if (!device && !mapping[id]) continue
    const uid = mapping[id] || device.identifiers?.find(([domain]) => domain === 'sonos')?.[1]
    const matches = candidates.filter((e) => {
      const other = hardware.get(e.device_id)
      if (!other) return false
      return (
        uid &&
        other.identifiers?.some(
          ([domain, key]) =>
            domain === 'music_assistant' && key.toLowerCase() === uid.toLowerCase(),
        )
      )
    })
    // New MA versions assign a local player ID, even to native Sonos devices.
    if (!matches.length && !mapping[id] && device?.name) {
      for (const e of candidates) {
        const other = hardware.get(e.device_id)
        if (
          other?.name === device.name &&
          other.manufacturer === 'Sonos' &&
          other.model &&
          other.model === device.model
        )
          matches.push(e)
      }
    }
    if (matches.length === 1) {
      const e = matches[0]
      player.music = { entity: e.entity_id, entry: e.config_entry_id }
      const playerId=hardware.get(e.device_id)?.identifiers?.find(([domain])=>domain==='music_assistant')?.[1]
      if (playerId) player.music.playerId=playerId
    }
  }
}

const normalized = text => String(text ?? '').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('ß','ss')
const filterable = v => !v.discover && !v.query && !v.artist && !v.setup && v.category!=='queue' &&
  (!!v.collection || ['liked','track','playlist','album'].includes(v.category))

export function filterMusic(host,text) {
  const {S}=host.m, v=S.library
  if (!v || !filterable(v)) return
  v.filter=text
  const list=host.$('.ml-list')
  if (list) list.scrollTop=0
  host.queue()
  clearTimeout(v.filterTimer)
  if (text.trim() && v.more && !v.songs)
    v.filterTimer=setTimeout(async()=>{
      while (S.library===v && S.mpTab==='library' && v.filter===text && v.more && !v.moreError && !v.appending) {
        const before=v.items.length
        await libraryAction(host,'more')
        if (v.items.length===before) break
      }
    },250)
}

export async function prepareLikes(host,wake) {
  const {m} = host
  try {
    if (!await accountReady(host,true) || m.S.speakerWake !== wake || host.m !== m) return
    const account = m.C.account
    const rows = await personalItems(account,account.liked)
    if (m.S.speakerWake === wake && host.m === m && m.C.account === account)
      wake.likes = {account,rows}
  } catch { /* Opening the library retries normally. */ }
}

export function preparedRows(likes,account) {
  const a = likes?.account
  return a && account && a.id === account.id && a.provider === account.provider &&
    a.liked === account.liked && a.expires > Date.now() ? likes.rows : undefined
}

export async function libraryAction(host, action, arg) {
  if (action==='filter') {
    const v=host.m.S.library
    if (!v || !filterable(v)) return
    v.filterOpen=!v.filterOpen
    filterMusic(host,'')
    const field=host.$('.ml-filter')
    if (field) {
      field.hidden=!v.filterOpen
      field.value=''
      if (v.filterOpen) field.focus()
    }
    return
  }
  if (action !== 'more') return performLibraryAction(host,action,arg)
  const view = host.m.S.library
  if (!view?.more || view.loading || view.appending) return
  view.appending = true
  try { await performLibraryAction(host,action,arg,view) }
  finally { view.appending = false }
}

async function performLibraryAction(host, action, arg, source) {
  const { m } = host,
    { S } = m,
    id = host.detail?.[1]
  const target = m.C.players?.[id]?.music
  if (!target || !S.online || m.missing(id)) return
  if (m.C.personalMusic) {
    const reopen = () => libraryAction(host,'open')
    if (action === 'spotify') return setupAction(host,arg,reopen)
    const detail = host.detail, tab = S.mpTab, origin = S.library
    if (action === 'open') {
      S.mpTab = 'library'
      S.library = { id, items:[], loading:true }
      host.queue()
    }
    const ready = await accountReady(host, action === 'open')
    if (host.m !== m || host.detail !== detail || (action === 'artist' ? S.mpTab !== tab || S.library !== origin : S.mpTab !== 'library')) return
    if (source && S.library !== source) return
    if (!ready) {
      S.mpTab = 'library'
      S.library = { id, items:[], setup:true }
      if (pendingSetup(m.C.musicUser)) return setupAction(host,'resume',reopen)
      return host.queue()
    }
  }
  if (action === 'artist' && m.C.personalMusic) {
    const [name,uri] = JSON.parse(decodeURIComponent(arg))
    return openArtist(host,id,{name,uri})
  }
  if (action === 'open' && m.C.personalMusic) void loadLast(host)
  const previous = S.library
  const item = arg === 'collection' ? previous?.collection : (previous?.songs || previous?.items)?.[Number(arg)]
  if (action === 'open') S.mpTab = 'library'
  else if (S.mpTab !== 'library' || previous?.id !== id) return
  if (previous?.sending && action !== 'more') return
  if (action === 'browse' && item?.media_type === 'artist' && m.C.personalMusic)
    return openArtist(host,id,item)
  if (action === 'up' && previous.artist && !previous.parent) {
    S.mpTab = previous.backTab
    S.library = null
    return host.queue()
  }
  if (action==='lastSeed' || action==='last') {
    if (previous.listTab===action || previous.saving) return
    if (action==='lastSeed') return openSimilar(host,lastSeed(m),true)
    return discoverAction(host,previous,action,arg)
  }
  if (['discover','mode','refreshMode','saveSong','like','dislike'].includes(action)) return discoverAction(host, previous, action, arg)
  if (['play', 'add', 'next'].includes(action)) {
    if (!item?.uri || previous.loading) return
    if (m.missing(target.entity)) {
      previous.error = 'Lautsprecher in Music Assistant nicht erreichbar.'
      return host.queue()
    }
    if (item.media_type !== 'track' && action !== 'play' && m.C.personalMusic && nativeQueue(m, id)) {
      previous.error = nativeHint
      return host.queue()
    }
    previous.sending = true
    previous.note = ''
    previous.error = ''
    host.queue()
    try {
      // Send the collection and starting track so playback continues beyond the visible page.
      const collection = previous.artist ? null : previous.songs ? m.C.likedPlaylist : previous.collection?.uri
      const fromTrack = action === 'play' && item.media_type === 'track' && collection
      const suggestions = action === 'play' && (previous.discover || (previous.artist && item.media_type === 'track'))
        ? previous.items.slice(Number(arg),previous.trackCount).map(track => track.uri)
        : null
      const playAll = action === 'play' && ['album', 'playlist'].includes(item.media_type)
      const enqueue = action === 'play' ? 'replace' : action
      if (action !== 'play' && item.media_type === 'track')
        await enqueueTrack(host, id, item.uri, item.name, enqueue)
      else await host.hass.callService('music_assistant', 'play_media', asUser(m, {
        entity_id: target.entity,
        media_id: suggestions || (fromTrack ? collection : item.uri),
        ...(fromTrack ? { start_item: item.uri } : {}),
        ...(suggestions || fromTrack || playAll ? { shuffle: false } : {}),
        enqueue,
      }))
      void refreshQueue(host, id)
      if (S.library !== previous || S.mpTab !== 'library') return
      if (action === 'next' || action === 'add') tick(host, previous, arg, action)
      if (action === 'play') {
        if (item.media_type === 'track') tick(host,previous,arg,'play')
        else S.mpTab = ''
      }
      else if (previous.category === 'queue' && !previous.query) {
        previous.sending = false
        return libraryAction(host, 'category', 'queue')
      } else
        previous.note = enqueue === 'next' ? 'Spielt als Nächstes' : 'Am Ende der Warteschlange hinzugefügt'
    } catch (error) {
      previous.error = error.message === 'native-account' ? nativeHint :
        error.message === 'not-confirmed' ? 'Einreihen noch nicht bestätigt. Bitte Warteschlange prüfen.' : 'Wiedergabe fehlgeschlagen. Prüfe den Lautsprecher in Music Assistant.'
    } finally {
      previous.sending = false
      host.queue()
    }
    return
  }
  if (action==='up' && previous.seed && !previous.parent) {
    S.mpTab=previous.backTab || ''
    S.library=null
    return host.queue()
  }
  if (action === 'up' && previous.parent) {
    S.library = previous.parent
    S.library.restoreScroll = true
    return host.queue()
  }
  if (action === 'browse' && !item?.uri) return
  if (action === 'browse') previous.scroll = host.$('.ml-list')?.scrollTop || 0
  const more = action === 'more'
  const reorder = action === 'refreshQueue' && previous.category === 'queue'
  const savedScroll = reorder ? host.$('.ml-list')?.scrollTop : 0
  const defaultCategory = m.C.likedPlaylist ? 'liked' : 'playlist'
  const view = more ? previous : (S.library = {
    id,
    items: reorder ? previous.items : [],
    current: reorder ? previous.current : null,
    loading: true,
    category:
      action === 'open'
        ? defaultCategory
        : action === 'category'
          ? arg || defaultCategory
          : previous.category || defaultCategory,
    local: action === 'scope' ? !previous.local : action === 'search' && !!previous.local,
    query:
      action === 'scope'
        ? previous.query
        : action === 'search'
          ? host.$('.ml-input').value.trim()
          : '',
    parent: action === 'browse' ? previous : null,
    collection: action === 'browse' ? item : null,
  })
  host.queue()
  const call = async (service, data) =>
    (
      await host.hass.callWS({
        type: 'call_service',
        domain: 'music_assistant',
        service,
        service_data: asUser(m, data),
        return_response: true,
      })
    ).response
  try {
    let rows
    const liked = view.category === 'liked' && !view.query && !view.collection
    if (liked && more) {
      rows = view.songs.slice(view.items.length, view.items.length + pageSize)
      view.more = view.items.length + rows.length < view.songs.length
    } else if (view.collection || liked) {
      if (m.C.personalMusic) {
        if (view.collection?.media_type === 'album') void fillAlbumYear(host,item)
        const prepared = liked && action === 'open' ? preparedRows(arg,m.C.account) : undefined
        rows = prepared ?? await personalItems(m.C.account, liked ? m.C.likedPlaylist : item.uri)
      } else {
      const listing = await host.hass.callWS({
        type: 'media_player/browse_media',
        entity_id: target.entity,
        media_content_id: liked ? m.C.likedPlaylist : item.uri,
        media_content_type: 'music',
      })
      rows = listing.children.map((t) => ({
        uri: t.media_content_id,
        name: t.title,
        image: t.thumbnail,
        media_type: t.can_expand ? 'album' : 'track',
      }))
      }
      if (liked) {
        rememberLikes(m.C,rows)
        view.songs = rows
        view.more = rows.length > pageSize
        rows = rows.slice(0, pageSize)
      }
    } else if (view.category === 'queue' && !view.query) {
      view.queueMA = !nativeQueue(m, id)
      const page = await libraryQueue(host, id, reorder ? 0 : view.items.length, reorder ? Math.max(pageSize, view.items.length) : pageSize)
      if (!page) throw new Error('No active queue')
      if (reorder) {
        view.items = []
        view.scroll = savedScroll
        view.restoreScroll = true
      }
      view.current = page.current
      rows = page.upcoming
      view.more = page.more
    } else if (view.query) {
      const result = await call('search', {
        config_entry_id: target.entry,
        name: view.query,
        library_only: view.local,
        media_type: Object.keys(categories),
        limit: 48,
      })
      rows = ['tracks', 'albums', 'playlists', 'artists'].flatMap((k) => result[k] || [])
    } else {
      const result = await call('get_library', {
        config_entry_id: target.entry,
        media_type: view.category,
        limit: pageSize,
        offset: view.items.length,
      })
      rows = result.items
      view.more = rows.length === pageSize
    }
    if (m.C.personalMusic && !view.collection && (view.query || view.category === 'album'))
      void fillAlbumYears(host,view,rows,view.items.length)
    view.items = view.items.concat(rows)
    view.moreError = false
  } catch {
    if (more) {
      view.moreError = true
      return
    }
    view.error =
      view.category === 'queue'
        ? 'Keine aktive Music-Assistant-Warteschlange.'
        : 'Musik konnte nicht geladen werden. Prüfe die Verbindung zu Music Assistant.'
  } finally {
    view.loading = false
    if (m === host.m && S.library === view) host.queue()
  }
}

// Match the live player, including after automatic advances and external skips.
function playingSuggestion(m, v) {
  if (v.current || m.state?.(v.id) !== 'playing') return -1
  const a = m.attr(v.id)
  const id = spotifyTrack(a.media_content_id)
  if (id) {
    const exact = v.items.findIndex(t => spotifyTrack(t.uri) === id)
    if (exact >= 0) return exact
  }
  const clean = s => String(s || '').trim().normalize('NFKC').toLowerCase()
  const title = clean(a.media_title)
  const artist = clean(a.media_artist)
  const current = m.S.mpQueueMA && m.S.mpQueue?.[0]
  if (current?.uri && (!title || clean(current.name) === title)) {
    const index = v.items.findIndex(t => t.uri === current.uri)
    if (index >= 0) return index
  }
  if (!title || !artist) return -1
  return v.items.findIndex(t => t.media_type === 'track' && (!id || !spotifyTrack(t.uri)) && clean(t.name) === title &&
    [t.artists?.[0]?.name, t.artists?.map(x=>x.name).join(', ')].some(name => clean(name) === artist))
}

function discoverySearch(message) {
  const bars = Array.from({length:32},(_,i)=>
    `<i style="--spin:${i*11.25}deg;--delay:-${(i*137)%920}ms;--beat:${640+i%5*80}ms;--tone:${170+Math.round(165*(1-Math.cos(i*Math.PI/16))/2)}"></i>`).join('')
  return `<div class="md-search" role="status">
    <div class="md-orbit" aria-hidden="true">
      <div class="md-spectrum">${bars}</div>
      <div class="md-vinyl"></div>
      <div class="md-label">${icon('music',24)}</div>
      <div class="md-stars"><span>✦</span><span>✧</span><span>✦</span></div>
    </div>
    <div>${message}</div>
  </div>`
}

export function libraryView(m) {
  const v = m.S.library,
    esc = m.esc
  if (v.setup) return setupView(m)
  const tabs = {
    ...(m.C.likedPlaylist ? { liked: 'Lieblingssongs' } : {}),
    ...(hasLast(m) ? {last:'✨ Letzte Vorschläge'} : {}),
    ...(lastSeed(m) ? {lastSeed:'✨ Ähnliche Songs'} : {}),
    ...categories,
    queue: 'Warteschlange',
  }
  const toolbar = v.query
    ? btn('ml:scope', v.local ? 'Nur Bibliothek ✓' : 'Nur Bibliothek', '', 'ml-scope')
    : ''
  const header = v.discover && !v.listTab ? discoveryHeader(v,esc) : v.collection
    ? '<div class="ml-album">' +
      btn('ml:up', '‹', 'Zurück zur Auswahl', 'chip') +
      '<b>' +
      esc(v.collection.media_type === 'album' ? albumTitle(v.collection) : v.collection.name) +
      '</b>' +
      (v.collection.media_type === 'artist'
        ? toolbar
        : btn('ml:play:collection', icon('play', 16) + ' Alle', 'Alle abspielen', 'ml-all')) +
      '</div>'
    : '<div class="ml-find"><input type="search" class="ml-input" placeholder="Titel, Album oder Künstler" aria-label="Musik suchen" value="' +
      esc(v.query || '') +
      '">' +
      btn('ml:search', 'Suchen') +
      '</div>' +
      '<div class="ml-bar"><div class="ml-tabs">' +
      Object.entries(tabs)
        .map(([k, label]) =>
          btn(
            k === 'last' || k === 'lastSeed' ? 'ml:'+k : 'ml:category:' + k,
            k === 'liked' ? icon('heart', 20) : label,
            k === 'liked' ? label : '',
            !v.query && (v.listTab || v.category) === k ? 'current' : '',
          ),
        )
        .join('') +
      '</div>' +
      toolbar +
      '</div>'
  // Search returns tracks first, then albums, playlists and artists.
  const gridStart = v.artist ? -1 : v.query
    ? v.items.findIndex((t) => t.media_type !== 'track')
    : (
          v.collection
            ? v.collection.media_type === 'artist'
            : ['album', 'playlist', 'artist'].includes(v.category)
        )
      ? 0
      : -1
  const words=normalized(v.filter).trim().split(/\s+/).filter(Boolean)
  const rows=words.length && v.songs ? v.songs : v.items
  const playing = playingSuggestion(m,rows===v.items?v:{...v,items:rows})
  const items = rows
    .map((t, i) => {
      if (words.length) {
        const haystack=normalized([t.name,t.album?.name,t.year,...(t.artists||[]).map(a=>a.name)].join(' '))
        if (!words.every(word=>haystack.includes(word))) return ''
      }
      const year = t.media_type === 'album' && albumYear(t)
      const release = v.artist && i >= v.trackCount
      const section = release && (i === v.trackCount || t.single !== v.items[i-1].single)
      const label = esc(t.name),
        subtitle = artistLinks(m,t.artists) || esc(tabs[t.media_type] || '')
      if (v.current) return swipeRow(m,t,i,label,`<div class="mp-song" data-similar="list:${i}">${queueArt(m,t)}<div class="q-title">${t.uri ? btn('ml:play:'+i,'<b>'+label+'</b>',label+' abspielen') : '<b>'+label+'</b>'}<small>${subtitle}</small></div>${queueGrip(m, v.items, i, label)}</div>`)
      const cover = /^(https?:\/\/|\/[^/])/i.test(t.image || '')
        ? '<img loading="lazy" referrerpolicy="no-referrer" alt="" src="' + esc(t.image) + '">'
        : icon('music', 22)
      const browse = ['album', 'artist', 'playlist'].includes(t.media_type)
      const play = t.uri && t.media_type !== 'artist'
      const title =
        (i === playing ? '<span class="ml-cover md-playing" aria-current="true">' : '<span class="ml-cover">') +
        cover + (i === playing ? beats : '') +
        '</span><span><b>' +
        label +
        '</b>' + (browse ? '' : '<small>' + subtitle + '</small>') + '</span>'
      return (
        (section ? (i > v.trackCount ? '</div>' : '') +
          '<h3 class="ma-heading">' + (t.single ? 'Singles &amp; EPs' : 'Alben') + '</h3><div class="ml-grid">' : '') +
        (i === gridStart && i > 0 ? '<div class="ml-grid">' : '') +
        '<div class="ml-row"'+(browse?'':' data-similar="list:'+i+'"')+'>' +
        (browse
          ? btn('ml:browse:' + i, title, label, 'ml-name') + '<small>' +
            (year ? '<time>' + year + '</time> · ' : '') + subtitle + '</small>'
          : '<div class="ml-name">' + title + '</div>') +
        (play
          ? btn('ml:play:' + i, v.ack?.index === i && v.ack.action === 'play' ? checkmark : icon('play', 18), label + ' abspielen') +
            btn('ml:next:' + i, v.ack?.index === i && v.ack.action === 'next' ? checkmark : icon('trackNext', 16), label + ' als Nächstes') +
            btn('ml:add:' + i, v.ack?.index === i && v.ack.action === 'add' ? checkmark : '+', label + ' am Ende der Warteschlange hinzufügen')
          : '') +
        '</div>' + (v.discover ? feedback(t,i,esc,v) : '')
      )
    })
    .join('')
  return (
    '<div class="ml">' +
    header +
    (v.listTab ? discoveryHeader(v,esc) : '') +
    (filterable(v) ? '<div class="ml-tools">'+
      (canDiscover(v) ? btn('ml:discover','✨ Entdecken','',v.filterOpen?'md-start ml-hide':'md-start') : '')+
      '<input class="ml-filter" type="search" enterkeyhint="done" aria-label="In Liste suchen" placeholder="In dieser Liste suchen" value="'+esc(v.filter||'')+'" '+(v.filterOpen?'':'hidden')+'>'+
      btn('ml:filter',v.filterOpen?'×':icon('magnify',17)+(canDiscover(v)?'':' Liste filtern'),v.filterOpen?'Filter schließen':'In Liste suchen','ml-toggle')+'</div>' :
      canDiscover(v) ? btn('ml:discover','✨ Entdecken','','md-start') : '') +
    '<div role="status" class="' + (v.note && !v.error ? 'mp-confirm' : '') + '">' +
    esc(v.error || v.note || '') +
    '</div>' +
    '<div class="ml-list' +
    (gridStart === 0 ? ' ml-grid' : '') +
    '" data-key="' +
    esc(v.discover ? (v.listTab || 'discover')+'-'+v.mode : v.collection?.uri || (v.query ? 'search-' + v.local + v.query : v.category)) +
    '">' +
    (v.current && v.category === 'queue' && !v.query ? clearQueueButton(m,v.items.length>0) : '') +
    (v.current ? `<div class="ml-row" data-similar="current" aria-current="true">${queueArt(m,v.current,m.attr(v.id).entity_picture)}${m.state(v.id) === 'playing' ? beats : icon('pause', 18)}<div class="ml-name"><span><b>${esc(v.current.name)}</b><small>${artistLinks(m,v.current.artists)}</small></span></div></div>` : '') +
    (v.artist && v.trackCount ? '<h3 class="ma-heading">' + (v.ranked ? 'Top-Songs' : 'Songs') + '</h3>' : '') +
    items +
    (v.artist && v.items.length > v.trackCount ? '</div>' : '') +
    (v.discover && v.mode != null && !v.loading ? btn('ml:refreshMode','↻ Neue Vorschläge','','md-start') : '') +
    (gridStart > 0 ? '</div>' : '') +
    (v.loading
      ? (v.discover ? discoverySearch(esc(v.progress)) : '<p role="status">Musik wird geladen …</p>')
      : words.length && (v.songs || !v.more) && !items && !v.error
        ? '<p>Keine Treffer in dieser Liste.</p>'
      : words.length && v.more && !v.moreError
        ? (v.songs ? '' : '<p>Durchsuche weitere Einträge …</p>')
      : v.more
        ? btn('ml:more', v.moreError ? 'Erneut laden' : 'Mehr laden', '', 'chip')
        : !items && !v.discover && !v.current && !v.error
          ? '<p>' +
            (v.query
              ? 'Keine Treffer'
              : v.category === 'queue' ? 'Warteschlange leer' : 'Noch keine Einträge. Prüfe die Synchronisierung in Music Assistant.') +
            '</p>'
          : '') +
    '</div></div>'
  )
}
