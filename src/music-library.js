import { arrows, queueArt, swipeRow } from './queue-order.js'
import { accountReady, asUser, personalItems, musicSetup } from './music-account.js'
import { beats, libraryQueue, enqueueTrack, refreshQueue, nativeQueue, nativeHint, tick, checkmark } from './player-queue.js'
import { btn, icon } from './ui.js'

const categories = { playlist: 'Playlists', album: 'Alben', track: 'Songs', artist: 'Künstler' }
const pageSize = 60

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
    }
  }
}

export async function libraryAction(host, action, arg) {
  const { m } = host,
    { S } = m,
    id = host.detail?.[1]
  const target = m.C.players?.[id]?.music
  if (!target || !S.online || m.missing(id)) return
  if (m.C.personalMusic) {
    const detail = host.detail
    if (action === 'open') {
      S.mpTab = 'library'
      S.library = { id, items:[], loading:true }
      host.queue()
    }
    const ready = await accountReady(host, action === 'open')
    if (host.m !== m || host.detail !== detail || S.mpTab !== 'library') return
    if (!ready) {
      S.library = { id, items:[], setup:true }
      return host.queue()
    }
  }
  const previous = S.library
  const item = arg === 'collection' ? previous?.collection : previous?.items[Number(arg)]
  if (action === 'open') S.mpTab = 'library'
  else if (S.mpTab !== 'library' || previous?.id !== id) return
  if (previous?.sending) return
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
      const collection = previous.songs ? m.C.likedPlaylist : previous.collection?.uri
      const fromTrack = action === 'play' && item.media_type === 'track' && collection
      const playAll = action === 'play' && ['album', 'playlist'].includes(item.media_type)
      const enqueue = action === 'play' ? 'replace' : action
      if (action !== 'play' && item.media_type === 'track')
        await enqueueTrack(host, id, item.uri, item.name, enqueue)
      else await host.hass.callService('music_assistant', 'play_media', asUser(m, {
        entity_id: target.entity,
        media_id: fromTrack ? collection : item.uri,
        ...(fromTrack ? { start_item: item.uri } : {}),
        ...(fromTrack || playAll ? { shuffle: false } : {}),
        enqueue,
      }))
      void refreshQueue(host, id)
      if (S.library !== previous || S.mpTab !== 'library') return
      if (action === 'next') tick(host, previous, arg)
      if (action === 'play') S.mpTab = ''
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
  const view = (S.library = {
    id,
    items: more || reorder ? previous.items : [],
    current: more || reorder ? previous.current : null,
    loading: true,
    category:
      action === 'open'
        ? m.C.likedPlaylist
          ? 'liked'
          : 'playlist'
        : action === 'category'
          ? arg
          : previous.category,
    local: action === 'scope' ? !previous.local : action === 'search' && !!previous.local,
    query:
      action === 'scope'
        ? previous.query
        : action === 'search'
          ? host.$('.ml-input').value.trim()
          : more
            ? previous.query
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
      view.songs = previous.songs
      rows = view.songs.slice(view.items.length, view.items.length + pageSize)
      view.more = view.items.length + rows.length < view.songs.length
    } else if (view.collection || liked) {
      if (m.C.personalMusic) {
        rows = await personalItems(m.C.account, liked ? m.C.likedPlaylist : item.uri)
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
        view.songs = rows
        view.more = rows.length > pageSize
        rows = rows.slice(0, pageSize)
      }
    } else if (view.category === 'queue' && !view.query) {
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
        limit: 24,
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
    view.items = view.items.concat(rows)
  } catch {
    view.error =
      view.category === 'queue'
        ? 'Keine aktive Music-Assistant-Warteschlange.'
        : 'Musik konnte nicht geladen werden. Prüfe die Verbindung zu Music Assistant.'
  } finally {
    view.loading = false
    if (m === host.m && S.library === view) host.queue()
  }
}

export function libraryView(m) {
  const v = m.S.library,
    esc = m.esc
  if (v.setup) return `<div class="ml"><p>Für dieses HA-Konto konnte kein eigenes privates Spotify-Konto bestätigt werden.</p><p>Öffne Music Assistant und wähle Einstellungen → Musik → Füge eine Musikquelle hinzu → Spotify. Stelle den Zugang auf „Nur ich“.</p><a class="chip" href="${musicSetup}" target="_blank" rel="noopener">Music Assistant öffnen</a>${btn('ml:open','Erneut prüfen','','chip')}</div>`
  const tabs = {
    ...(m.C.likedPlaylist ? { liked: 'Lieblingssongs' } : {}),
    ...categories,
    queue: 'Warteschlange',
  }
  const toolbar = v.query
    ? btn('ml:scope', v.local ? 'Nur Bibliothek ✓' : 'Nur Bibliothek', '', 'ml-scope')
    : ''
  const header = v.collection
    ? '<div class="ml-album">' +
      btn('ml:up', '‹', 'Zurück zur Auswahl', 'chip') +
      '<b>' +
      esc(v.collection.name) +
      '</b>' +
      (v.collection.media_type === 'artist'
        ? toolbar
        : btn('ml:play:collection', icon('play', 16) + ' Alle', 'Alle abspielen', 'ml-all')) +
      '</div>'
    : '<div class="ml-find"><input type="search" class="ml-input" placeholder="Titel, Album oder Künstler" aria-label="Musik suchen" value="' +
      esc(v.query) +
      '">' +
      btn('ml:search', 'Suchen') +
      '</div>' +
      '<div class="ml-bar"><div class="ml-tabs">' +
      Object.entries(tabs)
        .map(([k, label]) =>
          btn(
            'ml:category:' + k,
            k === 'liked' ? icon('heart', 20) : label,
            k === 'liked' ? label : '',
            !v.query && v.category === k ? 'current' : '',
          ),
        )
        .join('') +
      '</div>' +
      toolbar +
      '</div>'
  // Search returns tracks first, then albums, playlists and artists.
  const gridStart = v.query
    ? v.items.findIndex((t) => t.media_type !== 'track')
    : (
          v.collection
            ? v.collection.media_type === 'artist'
            : ['album', 'playlist', 'artist'].includes(v.category)
        )
      ? 0
      : -1
  const items = v.items
    .map((t, i) => {
      const label = esc(t.name),
        subtitle = esc(t.artists?.map((a) => a.name).join(', ') || tabs[t.media_type] || '')
      if (v.current) return swipeRow(m,t,i,label,`<div class="mp-song">${queueArt(m,t)}<div class="q-title">${t.uri ? btn('ml:play:'+i,'<b>'+label+'</b>',label+' abspielen') : '<b>'+label+'</b>'}<small>${subtitle}</small></div>${arrows(m,v.items,i,label)}</div>`)
      const cover = /^(https?:\/\/|\/[^/])/i.test(t.image || '')
        ? '<img loading="lazy" referrerpolicy="no-referrer" alt="" src="' + esc(t.image) + '">'
        : icon('music', 22)
      const browse = ['album', 'artist', 'playlist'].includes(t.media_type)
      const play = t.uri && t.media_type !== 'artist'
      const title =
        '<span class="ml-cover">' +
        cover +
        '</span><span><b>' +
        label +
        '</b><small>' +
        subtitle +
        '</small></span>'
      return (
        (i === gridStart && i > 0 ? '<div class="ml-grid">' : '') +
        '<div class="ml-row">' +
        (browse
          ? btn('ml:browse:' + i, title, label, 'ml-name')
          : '<div class="ml-name">' + title + '</div>') +
        (play
          ? btn('ml:play:' + i, icon('play', 18), label + ' abspielen') +
            btn('ml:next:' + i, v.ack?.index === i ? checkmark : icon('trackNext', 16), label + ' als Nächstes') +
            btn('ml:add:' + i, '+', label + ' am Ende der Warteschlange hinzufügen')
          : '') +
        '</div>'
      )
    })
    .join('')
  return (
    '<div class="ml">' +
    header +
    '<div role="status">' +
    esc(v.error || v.note || '') +
    '</div>' +
    '<div class="ml-list' +
    (gridStart === 0 ? ' ml-grid' : '') +
    '" data-key="' +
    esc(v.collection?.uri || (v.query ? 'search-' + v.local + v.query : v.category)) +
    '">' +
    (v.current ? `<div class="ml-row" aria-current="true">${queueArt(m,v.current,m.attr(v.id).entity_picture)}${m.state(v.id) === 'playing' ? beats : icon('pause', 18)}<div class="ml-name"><span><b>${esc(v.current.name)}</b><small>${esc(v.current.artists?.map(a => a.name).join(', ') || '')}</small></span></div></div>` : '') +
    items +
    (gridStart > 0 ? '</div>' : '') +
    (v.loading
      ? '<p>Musik wird geladen …</p>'
      : v.more
        ? btn('ml:more', 'Mehr laden', '', 'chip')
        : !items && !v.current && !v.error
          ? '<p>' +
            (v.query
              ? 'Keine Treffer'
              : 'Noch keine Einträge. Prüfe die Synchronisierung in Music Assistant.') +
            '</p>'
          : '') +
    '</div></div>'
  )
}
