import { accountReady, asUser, defaultLikedPlayback } from './music-account.js'
import { likeCurrent } from './music-save.js'
import { movePair, loadQueueArt, removeSong, bindQueueSwipe } from './queue-order.js'
import { refreshQueue, queueKey, queueModePlayer } from './player-queue.js'
import { libraryAction } from './music-library.js'
import {
  needsPower,
  trackKey,
  group,
  levels,
  average,
  shift,
  limit,
  speakers,
  position,
  palette,
  steps,
} from './media.js'
const service = (host, id, action, data = {}, domain = id.split('.')[0]) =>
  host.hass.callService(domain, action, { entity_id: id, ...data })
function error(host) {
  const target = host.$('dialog[open] .mp-alert')
  if (!target) return host.toast('Sonos hat nicht reagiert')
  target.textContent = 'Sonos hat nicht reagiert'
  setTimeout(() => target.replaceChildren(), 3000)
}
async function send(host, id, action, data = {}, check, patch = {}, domain) {
  const m = host.m
  if (!m.S.online || m.missing(id)) return
  if (m.S.demo) {
    const e = m.entity(id)
    Object.assign(e.attributes, patch)
    if (patch.state) e.state = patch.state
    host.queue()
    return true
  }
  const pending = (host.mpPending ??= new Map()),
    key = id + action.replace(/^media_(pause|play)$/, 'transport')
  clearTimeout(pending.get(key))
  let done = false
  const timer = setTimeout(() => {
    host.mpChecks?.delete(key)
    if (done && (!check || check())) return pending.delete(key)
    pending.delete(key)
    host.queue()
    error(host)
  }, 5000)
  pending.set(key, timer)
  if (check) (host.mpChecks ??= new Map()).set(key, check)
  try {
    await service(host, id, action, data, domain)
    done = true
    if (pending.get(key) !== timer) return false
    if (!check || check()) {
      clearTimeout(timer)
      pending.delete(key)
      host.mpChecks?.delete(key)
    }
    return true
  } catch {
    if (pending.get(key) === timer) {
      clearTimeout(timer)
      pending.delete(key)
      host.mpChecks?.delete(key)
      error(host)
    }
    return false
  }
}
// Ask HA for the current artwork when direct loading or canvas access fails.
async function proxyCover(host, id) {
  const m = host.m,
    a = m.attr(id)
  if (
    !id ||
    m.S.demo ||
    m.missing(id) ||
    !host.hass.fetchWithAuth ||
    !/^media_player\.[a-z0-9_]+$/.test(id)
  )
    return
  if (!['playing', 'paused', 'buffering'].includes(m.state(id))) return
  const cache = (m.S.mpProxy ??= {})
  const key = trackKey(a)
  if (cache[id]?.key === key) return
  if (cache[id]?.url) URL.revokeObjectURL(cache[id].url)
  const entry = (cache[id] = { key })
  try {
    const response = await host.hass.fetchWithAuth('/api/media_player_proxy/' + id, {
      cache: 'no-store',
      signal: host.abort.signal,
    })
    if (!response.ok) return
    const blob = await response.blob()
    if (
      !blob.type.startsWith('image/') ||
      !blob.size ||
      cache[id] !== entry ||
      host.m !== m ||
      trackKey(m.attr(id)) !== key ||
      !host.isConnected
    )
      return
    entry.url = URL.createObjectURL(blob)
    host.queue()
  } catch {}
}
// Only an explicit player or group selection may start a hub activity.
async function wakeSpeaker(host,id,join=false) {
  const {m,hass} = host
  const {S,C} = m
  if (!S.online || S.demo || !needsPower(m,id)) return
  const option = C.players[id].wakeActivity
  if (S.speakerWake?.id === id) {
    S.speakerWake.join = join ? host.detail : null
    return
  }
  const selectors = Object.entries(hass.states || {}).filter(([key,state]) =>
    key.startsWith('select.') && key.endsWith('_activity') &&
    !['unknown','unavailable'].includes(state.state) && state.attributes?.options?.includes(option))
  if (selectors.length !== 1) {
    S.wakeError = 'SofaBaton-Aktivität nicht verfügbar.'
    host.queue()
    return
  }
  const wake = S.speakerWake = {id,join:join ? host.detail : null}
  S.wakeError = ''
  host.queue()
  function fail(message) {
    if (S.speakerWake !== wake) return
    clearTimeout(wake.timer)
    S.speakerWake = null
    if (host.m !== m || !needsPower(m,id)) return
    S.wakeError = message
    host.queue()
  }
  wake.timer = setTimeout(()=>fail('Lautsprecher ist noch offline. Bitte Steckdose und SofaBaton prüfen.'),90000)
  try {
    await hass.callService('select','select_option',{entity_id:selectors[0][0],option})
  } catch { fail('SofaBaton konnte den Lautsprecher nicht einschalten.') }
}

function finishWake(host) {
  const {m} = host
  const {S} = m
  const wake = S.speakerWake
  if (!wake || !S.online || needsPower(m,wake.id)) return
  clearTimeout(wake.timer)
  S.speakerWake = null
  const id = host.detail?.[1]
  if (host.detail?.[0] !== 'media') return
  if (id === wake.id && !S.mpTab) openPlayer(host,id)
  else if (wake.join === host.detail && S.mpTab === 'mix' && !group(m,id).includes(wake.id))
    void mediaAction(host,'join',wake.id)
}

export function syncMedia(host) {
  finishWake(host)
  const m = host.m
  const player = host.detail?.[0] === 'media' && host.detail[1]
  if (player && !m.S.demo && host.queueTrackKey !== queueKey(m, player)) {
    void refreshQueue(host, player)
    if (m.S.mpTab === 'library' && m.S.library?.category === 'queue' && !m.S.library.query)
      void libraryAction(host, 'category', 'queue')
  }
  for (const id of speakers(m)) {
    const a = m.attr(id)
    if (
      host.detail?.[0] === 'media' &&
      host.detail[1] === id &&
      !a.entity_picture &&
      !a.entity_picture_local
    )
      void proxyCover(host, id)
    if (a.media_title && !m.missing(id)) (m.S.mpLast ??= {})[id] = a.media_title
  }
  for (const [key, check] of host.mpChecks || [])
    if (check()) {
      clearTimeout(host.mpPending.get(key))
      host.mpPending.delete(key)
      host.mpChecks.delete(key)
    }
}
export async function loadFavorites(hass, id) {
  const browse = async (media_content_type, media_content_id) => {
    try {
      const result = await hass.callWS({
        type: 'media_player/browse_media',
        entity_id: id,
        ...(media_content_type ? { media_content_type, media_content_id } : {}),
      })
      return Array.isArray(result?.children) ? result.children : []
    } catch {
      return []
    }
  }
  let root = await browse('favorites', 'favorites')
  if (!root.length) {
    const menu = await browse()
    const folder = menu.find((t) => t.media_content_type === 'favorites')
    root = folder
      ? await browse(folder.media_content_type, folder.media_content_id)
      : menu.filter((t) => ['favorites_folder', 'favorite_item_id'].includes(t.media_content_type))
  }
  const folders = root.filter((t) => t.media_content_type === 'favorites_folder')
  const groups = await Promise.all(folders.map((t) => browse(t.media_content_type, t.media_content_id)))
  const items = [...root, ...groups.flat()].filter(
    (t) =>
      t.can_play !== false &&
      t.media_content_type !== 'favorites_folder' &&
      t.media_content_id &&
      t.media_content_type,
  )
  return [...new Map(items.map((t) => [t.media_content_id, t])).values()]
}
async function refreshFavorites(host, id) {
  const m = host.m,
    { S } = m
  if (S.loadingFav === id || S.demo) return
  S.loadingFav = id
  host.queue()
  try {
    for (const player of group(m, id)) {
      const list = await loadFavorites(host.hass, player)
      if (list.length) {
        ;(S.favorites ??= {})[id] = list
        break
      }
    }
  } finally {
    if (S.loadingFav === id) S.loadingFav = null
    if (host.m === m) host.queue()
  }
}
export function openPlayer(host, id) {
  const { S, C } = host.m
  S.albumFlip = null
  S.library = null
  S.mpTab = ''
  S.mpFavOpen = false
  S.mpTone = null
  S.mpQueueMA = S.mpQueueMore = false
  S.mpQueue = S.demo
    ? [
        { media_title: 'Golden Hour Drive', media_artist: 'Nordlicht Kollektiv' },
        { media_title: 'Slow Tide', media_artist: 'Nordlicht Kollektiv' },
      ]
    : []
  S.sleep ??= {}
  if (S.demo) {
    if (host.m.attr(id).media_channel) {
      S.mpQueue = []
      S.sleep[id] ??= Date.now() + 1800000
    }
    return
  }
  if (needsPower(host.m,id)) {
    void wakeSpeaker(host,id)
    return
  }
  if (!host.m.attr(id).entity_picture && !host.m.attr(id).entity_picture_local) void proxyCover(host, id)
  const hass = host.hass
  if (!C.players?.[id]?.sonos || host.m.missing(id)) return
  try {
    S.sleep[id] = Number(localStorage.getItem('haus:sleep:' + id)) || 0
  } catch {}
  const prior = S.sleep[id]
  if (!C.child && C.sleep_store)
    hass
      .callWS({ type: 'haus_panel/sleep' })
      .then((data) => {
        if (S.sleep[id] === prior) S.sleep[id] = data[id] || prior
        host.queue()
      })
      .catch(() => {})
  if (!C.child && (C.personalMusic || !C.media_options?.favorites?.length)) void refreshFavorites(host, id)
  queueMicrotask(() => refreshQueue(host, id))

}
export function setVolumes(host, rows, value) {
  const m = host.m
  for (const [id, v] of shift(rows, value, (id) => limit(m, id))) {
    send(
      host,
      id,
      'volume_set',
      { volume_level: v / 100 },
      () => Math.abs(m.attr(id).volume_level * 100 - v) < 1,
      { volume_level: v / 100 },
    )
  }
}
export async function mediaAction(host, action, arg) {
  const m = host.m,
    { S, C } = m
  const id = action === 'play' ? arg : host.detail?.[1]
  if (action === 'wake' && id) return wakeSpeaker(host,id)
  if (!id || !S.online || m.missing(id)) return
  if (action === 'join' && S.mpTab === 'mix' && needsPower(m,arg)) return wakeSpeaker(host,arg,true)
  const a = m.attr(id),
    ids = group(m, id)
  const run = (key, data, check, patch) => send(host, id, key, data, check, patch)
  if (action === 'saveSong') return likeCurrent(host,id)
  if (action === 'detach') {
    if (host.mpRoom !== id || !C.players[id]?.sonos || ids.length < 2) return
    if (S.demo) {
      const remaining = ids.filter((k) => k !== id)
      for (const k of remaining) m.attr(k).group_members = remaining
      a.group_members = [id]
      return host.queue()
    }
    if (!host.mpPending?.has(id + 'unjoin'))
      return run('unjoin', {}, () => group(m, id).length === 1)
    return
  }
  if (action === 'favorites') {
    S.mpFavOpen = !S.mpFavOpen
    return host.queue()
  }
  if (['remove','raise','lower'].includes(action)) {
    const removing = action === 'remove'
    const library = S.mpTab === 'library' && S.library?.category === 'queue' && !S.library.query
    if ((!library && S.mpTab !== 'queue') || S.moving) return
    const rows = library ? S.library.items : S.mpQueue
    const index = Number(arg), shift = action === 'raise' ? -1 : 1
    const row = rows[index], neighbor = rows[index+shift]
    if (!row?.order || (!removing && !neighbor?.order) || (!library && index <= (S.mpQueueMA ? 0 : Number(a.queue_position)-1))) return
    const detail = host.detail, view = S.library, tab = S.mpTab
    S.moving = true
    host.queue()
    let moved = false
    try {
      if (removing) await removeSong(host.hass,row)
      else await movePair(host.hass,row,neighbor,shift)
      moved = true
    } catch {}
    try {
      if (host.m !== m || host.detail !== detail || tab !== S.mpTab || S.library !== view) return
      if (library) {
        await libraryAction(host,'refreshQueue')
        void refreshQueue(host,id)
      }
      else await refreshQueue(host,id)
      if (host.m !== m || host.detail !== detail || S.mpTab !== tab) return
      const fresh = library ? S.library?.items : S.mpQueue
      const after = fresh?.[index+shift]?.order
      if (!moved || (removing ? !fresh || (row.order.item && fresh.some(r=>r.order?.item === row.order.item)) :
          !after || (row.order.item && row.order.item !== after.item)))
        host.toast('Titel bereits vorgeladen oder Liste geändert. Bitte erneut prüfen.')
    } finally {
      S.moving = false
      if (host.m === m) host.queue()
    }
    return
  }
  if (action === 'moreQueue') return loadMoreMusic(host)

  if (['mix', 'queue', 'sleep', 'back'].includes(action)) {
    S.mpTab = action === 'back' ? '' : action
    if (action === 'queue') void refreshQueue(host, id)
    S.mpTone = null
    return host.queue()
  }
  const transport = ['play','prev','next'].includes(action) ? queueModePlayer(m,id,'transport') : id
  if (action === 'play' && transport === id && defaultLikedPlayback(m,id)) {
    const pending = host.startingLikes ??= new Set()
    if (pending.has(id)) return
    pending.add(id)
    try {
      const ready = await accountReady(host)
      if (host.m !== m || !S.online || !defaultLikedPlayback(m,id)) return
      if (!ready || !C.account?.liked) return host.toast('Bitte Spotify unter „Meine Musik“ verbinden.')
      await host.hass.callService('music_assistant','play_media',asUser(m,{
        entity_id:C.players[id].music.entity,media_id:C.account.liked,enqueue:'replace',shuffle:false,
      }))
    } catch { host.toast('Lieblingssongs konnten nicht gestartet werden.') }
    finally { pending.delete(id) }
    return
  }
  if (action === 'play') {
    const playing = ['playing','buffering'].includes(m.state(transport))
    const state = playing ? 'paused' : 'playing'
    return send(host,transport,playing ? 'media_pause' : 'media_play', {}, () => m.state(transport) === state, {
      state,
      media_position: position(m.attr(transport), playing),
      media_position_updated_at: new Date().toISOString(),
    })
  }
  if (action === 'prev' || action === 'next') {
    const before = {...m.attr(transport)}
    return send(host,transport,
      action === 'prev' ? 'media_previous_track' : 'media_next_track',
      {},
      () => ['media_content_id','media_title','queue_position','media_position_updated_at']
        .some(key=>m.attr(transport)[key] !== before[key]),
      {
        media_title: action === 'next' ? 'Slow Tide' : 'Golden Hour Drive',
        media_position: 0,
        media_position_updated_at: new Date().toISOString(),
      },
    )
  }
  if (action === 'mute') {
    const muted = !ids.every((k) => m.attr(k).is_volume_muted)
    return Promise.all(
      ids
        .filter((k) => m.attr(k).supported_features & 8)
        .map((k) =>
          send(
            host,
            k,
            'volume_mute',
            { is_volume_muted: muted },
            () => !!m.attr(k).is_volume_muted === muted,
            { is_volume_muted: muted },
          ),
        ),
    )
  }
  if (action === 'shuffle' || action === 'repeat') {
    const target = queueModePlayer(m,id,action)
    const current = m.attr(target)[action]
    const value = action === 'shuffle' ? !current : ({ off:'all', all:'one', one:'off' }[current] || 'all')
    const patch = { [action]: value }
    return send(host,target,action + '_set',patch,()=>m.attr(target)[action] === value,patch)
  }
  if (action === 'timer') {
    const minutes = +arg
    if (minutes && !steps(m).includes(minutes)) return
    if (
      await send(
        host,
        id,
        minutes ? 'set_sleep_timer' : 'clear_sleep_timer',
        minutes ? { sleep_time: minutes * 60 } : {},
        null,
        {},
        'sonos',
      )
    ) {
      const end = minutes ? Date.now() + minutes * 60000 : 0
      ;(S.sleep ??= {})[id] = end
      if (!S.demo && C.sleep_store)
        host.hass.callWS({ type: 'haus_panel/sleep', entity_id: id, minutes }).catch(() => {})
      if (!S.demo)
        try {
          localStorage.setItem('haus:sleep:' + id, String(end))
        } catch {}
      S.mpTab = ''
      host.queue()
    }
    return
  }
  if (action === 'reloadFavorites') return refreshFavorites(host, id)
  if (action === 'fav') {
    const t = S.mpFav[+arg]
    if (!t) return
    const data = t.source
      ? { source: t.source }
      : { media_content_id: t.media_content_id, media_content_type: t.media_content_type }
    return run(
      t.source ? 'select_source' : 'play_media',
      data,
      () =>
        m.state(id) === 'playing' &&
        ((m.attr(id).source === t.source && !!t.source) || m.attr(id) !== a),
      { state: 'playing', source: t.title, media_channel: t.title, media_title: t.title },
    )
  }
  if (['tone', 'up', 'down'].includes(action) && Object.values(C.players[id].settings).includes(arg)) {
    if (arg.startsWith('switch.')) {
      const on = m.state(arg) !== 'on'
      return send(
        host,
        arg,
        on ? 'turn_on' : 'turn_off',
        {},
        () => m.state(arg) === (on ? 'on' : 'off'),
        { state: on ? 'on' : 'off' },
      )
    }
    if (action === 'tone') {
      S.mpTone = arg
      return host.queue()
    }
    const value = Math.min(10, Math.max(-10, Number(m.state(arg)) + (action === 'up' ? 1 : -1)))
    return send(host, arg, 'set_value', { value }, () => +m.state(arg) === value, {
      state: String(value),
    })
  }
  if (!['join', 'all', 'solo'].includes(action) || !C.players[id]?.sonos) return
  const all = speakers(m).filter((k) => C.players[k].sonos && !m.missing(k) && !needsPower(m,k))
  if (action === 'join' && !all.includes(arg)) return
  const remove = action === 'solo' ? ids.filter((k) => k !== id) : ids.includes(arg) ? [arg] : []
  const detail = host.detail
  const handoff = action === 'join' && arg === ids[0] && ids.length > 1
  const remaining = ids.slice(1)
  function followGroup() {
    if (host.m !== m || host.detail !== detail || S.mpTab !== 'mix') return true
    const online = remaining.filter(k => !m.missing(k))
    const next = online.find(k => {
      const members = group(m, k)
      return members[0] === k && !members.includes(arg) && online.every(n => members.includes(n))
    })
    if (!next) return false
    host.mpRoom = null
    host.detail = ['media', next]
    openPlayer(host, next)
    S.mpTab = 'mix'
    S.mpId = next
    host.queue()
    return true
  }
  if (handoff && host.mpPending?.has(arg + 'unjoin')) return
  const add =
    action === 'all'
      ? all.filter((k) => !ids.includes(k))
      : action === 'join' && !remove.length
        ? [arg]
        : []
  if (S.demo) {
    const updated = ids.filter((k) => !remove.includes(k)).concat(add)
    for (const k of all)
      m.attr(k).group_members = updated.includes(k)
        ? updated
        : remove.includes(k)
          ? [k]
          : group(m, k).filter((n) => !add.includes(n))
    if (handoff) {
      for (const k of remaining) {
        m.entity(k).state = m.state(arg)
        for (const [key, value] of Object.entries(m.attr(arg)))
          if (key.startsWith('media_') || key === 'entity_picture') m.attr(k)[key] = value
      }
      m.entity(arg).state = 'idle'
      followGroup()
    }
    return host.queue()
  }
  if (add.length)
    return run('join', { group_members: add }, () => add.every((k) => group(m, id).includes(k)))
  // Sonos transfers the queue itself. Wait for HA to report the new coordinator.
  if (handoff)
    return send(host, arg, 'unjoin', {}, () => group(m, arg).length === 1 && followGroup())
  for (const k of remove) await send(host, k, 'unjoin', {}, () => group(m, k).length === 1)
}
// Share the guard between automatic loading and the manual queue button.
export async function loadMoreMusic(host,list) {
  const {S} = host.m
  if (list && (list.scrollTop <= 0 || list.scrollHeight-list.clientHeight-list.scrollTop > 360)) return
  if (S.mpTab === 'library' && list?.matches('.ml-list')) {
    if (!S.library?.more || S.library.moreError || S.moving) return
    return libraryAction(host,'more')
  }
  if (S.mpTab !== 'queue' || !S.mpQueueMore || S.moving || host.loadingPlayerQueue) return
  if (list && (S.queueMoreError || !list.matches('.mp-body[data-key=queue]'))) return
  host.loadingPlayerQueue = true
  try { await refreshQueue(host,host.detail?.[1],true) }
  finally { host.loadingPlayerQueue = false }
}

export function bindPlayer(host, signal) {
  const root = host.shadowRoot
  const on = (key, fn, capture = false) => root.addEventListener(key, fn, { signal, capture })
  on('scroll', e => {
    if (e.target.matches?.('.ml-list,.mp-body[data-key=queue]')) {
      loadQueueArt(host)
      void loadMoreMusic(host,e.target)
    }
  }, true)
  bindQueueSwipe(host,on)
  let start, drag
  on('pointerdown', (e) => {
    const target = e.target.closest('.mp-mini,.mp')
    if (!target || e.target.closest('input,.mp-fav,.mp-faders,.ml,.mp-back,.q-swipe')) return
    start = { target, x: e.clientX, y: e.clientY }
  })
  on('pointerup', (e) => {
    const s = start
    start = null
    if (!s || Math.abs(e.clientX - s.x) < 55 || Math.abs(e.clientY - s.y) > 40) return
    const { S } = host.m
    if (s.target.matches('.mp-mini')) {
      const ids = S.mpIds
      S.mpId =
        ids[(ids.indexOf(S.mpId || ids[0]) + (e.clientX < s.x ? 1 : -1) + ids.length) % ids.length]
      host.queue()
    } else if (e.clientX > s.x && S.mpTab) mediaAction(host, 'back')
    else return
    host.mpSwipe = Date.now()
  })
  on(
    'click',
    (e) => {
      if (Date.now() - host.mpSwipe < 300 && e.target.closest('.mp,.mp-mini') && !e.target.closest('.q-remove'))
        e.stopImmediatePropagation()
    },
    true,
  )
  on('pointercancel', () => {
    start = null
    drag = null
    host.mpDrag = false
    host.queue()
  })
  function slide(e, end) {
    const input = e.target,
      key = input.dataset?.mp
    if (!key) return
    const m = host.m,
      id = host.detail?.[1]
    if (!id || host.detail[0] !== 'media') return
    if (drag?.input !== input)
      drag = { input, rows: levels(m, key === 'all' ? group(m, id) : [key]), last: -Infinity }
    host.mpDrag = !end
    const v = +input.value
    if (key === 'seek') {
      input.style.setProperty('--pos', (v / input.max) * 100 + '%')
      const fmt = (n) => Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0')
      input.nextElementSibling.textContent = fmt(v)
      input.parentNode.lastElementChild.textContent = '-' + fmt(Math.floor(input.max - v))
      if (end)
        send(
          host,
          id,
          'media_seek',
          { seek_position: v },
          () => Math.abs(position(m.attr(id), m.state(id) === 'playing') - v) < 7,
          { media_position: v, media_position_updated_at: new Date().toISOString() },
        )
    } else {
      const value = average(shift(drag.rows, v, (id) => limit(m, id)))
      input.parentNode.style.setProperty('--v', value + '%')
      input.previousElementSibling.textContent =
        value + (input.parentNode.matches('.vertical') ? '' : ' %')
      if (end || performance.now() - drag.last >= 250) {
        drag.last = performance.now()
        setVolumes(host, drag.rows, v)
      }
    }
    if (end) {
      drag = null
      host.queue()
    }
  }
  on('input', (e) => slide(e, false))
  on('change', (e) => slide(e, true))
  on(
    'error',
    (e) => {
      if (!e.target.matches?.('[data-art]')) return
      const failed = (host.m.S.badArt ??= new Set())
      if (failed.size >= 50) failed.delete(failed.values().next().value)
      failed.add(e.target.src)
      if (e.target.dataset.art) void proxyCover(host, e.target.dataset.art)
      host.queue()
    },
    true,
  )
  on(
    'load',
    (e) => {
      const img = e.target,
        m = host.m
      if (
        !img.matches?.('[data-art]') ||
        img.closest('.mp-fav') ||
        m.C.media_options?.cover_colors === false
      )
        return
      const url = img.getAttribute('src')
      if (m.S.art?.has(url)) return
      try {
        const ctx = document.createElement('canvas').getContext('2d')
        ctx.drawImage(img, 0, 0, 32, 32)
        const cache = (m.S.art ??= new Map())
        if (cache.size >= 30) cache.delete(cache.keys().next().value)
        cache.set(url, palette(url, ctx.getImageData(0, 0, 32, 32).data))
        host.queue()
      } catch {
        if (img.dataset.art) void proxyCover(host, img.dataset.art)
      }
    },
    true,
  )
  const interval = setInterval(() => {
    if (document.hidden || host.detail?.[0] !== 'media' || drag) return
    const id = host.detail[1]
    if ((host.m.state(id) === 'playing' && host.m.attr(id).media_duration) || host.m.S.sleep?.[id])
      host.queue()
  }, 1000)
  signal.addEventListener('abort', () => {
    clearInterval(interval)
    if (host.m?.S.speakerWake) {
      clearTimeout(host.m.S.speakerWake.timer)
      host.m.S.speakerWake = null
    }
    for (const entry of Object.values(host.m?.S.mpProxy || {}))
      if (entry.url) URL.revokeObjectURL(entry.url)
    for (const timer of host.mpPending?.values() || []) clearTimeout(timer)
    host.mpPending?.clear()
    host.mpChecks?.clear()
  })
}
