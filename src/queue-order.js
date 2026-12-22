import { connect } from './music-account.js'
import { icon } from './ui.js'

async function native(hass, room, mode, start = 0, shift = 0, version = -1, current = -1) {
  const {response} = await hass.callWS({
    type:'call_service', domain:'shell_command', service:'haus_sonos_queue', return_response:true,
    service_data:{room,mode,start,shift,version,current},
  })
  if (response.returncode !== 0) throw Error('Sonos')
  return JSON.parse(response.stdout)
}

export async function nativeRows(hass, id, rooms = []) {
  const room = rooms.indexOf(id)
  if (room < 0 || !hass.services?.shell_command?.haus_sonos_queue) return
  const {rows,version,current} = await native(hass,room,0)
  return rows.map((row,index) => ({...row, order:{room,version,current,index}}))
}

export function queueArt(m, item, fallback) {
  const o = item?.order
  const key = o?.room != null ? [o.room,o.version,o.index].join(':') : ''
  const image = item?.image || fallback
  const cached = m.S.queueImages?.get(key)
  const src = cached || (/^(https?:\/\/|\/[^/])/i.test(image || '') ? image : '')
  return `<span class="ml-cover queue-art" ${key && !src ? 'data-thumb="'+key+'"' : ''}>${src ?
    '<img loading="lazy" decoding="async" referrerpolicy="no-referrer" alt="" src="'+m.esc(src)+'">' : icon('music',19)}</span>`
}

// Limit Sonos artwork requests to the visible part of the list.
export function loadQueueArt(host) {
  const m = host.m
  if (!m || m.S.coverBatch) return
  const list = host.$('.mp-body[data-key=queue],.mp.library .ml-list')
  if (!list) return
  const bounds = list.getBoundingClientRect()
  const cache = m.S.queueImages ??= new Map()
  const el = Array.from(list.querySelectorAll('[data-thumb]')).find(node => {
    if (cache.has(node.dataset.thumb)) return false
    const box = node.getBoundingClientRect()
    return box.bottom >= bounds.top && box.top <= bounds.bottom + 50
  })
  if (!el) return
  const [room,version,start] = el.dataset.thumb.split(':').map(Number)
  m.S.coverBatch = true
  native(host.hass,room,1,start,0,version).then(({images}) => {
    for (let i=0;i<8;i++) {
      const key = [room,version,start+i].join(':')
      cache.set(key,images?.[i] ? 'data:image/jpeg;base64,'+images[i] : '')
    }
    while (cache.size > 200) cache.delete(cache.keys().next().value)
  }).catch(() => cache.set(el.dataset.thumb,'')).finally(() => {
    m.S.coverBatch = false
    if (host.m === m) host.queue()
  })
}

export async function keepPlaying(hass, order) {
  if (order?.room != null) {
    const result = await native(hass,order.room,4,0,0,order.version,order.current)
    if (!result.trimmed) throw Error('stale')
  } else {
    if (!order?.queue) throw Error('stale')
    const call = await connect(hass)
    const result = await call('player_queues/clear',{queue_id:order.queue,skip_stop:true})
    if (result?.error || result?.error_code) throw Error('clear')
  }
}

export function clearQueueButton(m,canClear=true) {
  if (m.S.demo || m.C.child) return ''
  const save=m.C.personalMusic ? `<button data-action="mp:saveQueue" aria-label="Als Spotify-Playlist speichern" ${m.S.moving||m.S.playlistBusy?'disabled':''}>＋ Speichern</button>` : ''
  const clear=canClear ? `<button class="q-clear" data-action="mp:clearQueue" aria-label="Warteschlange leeren" ${m.S.moving?'disabled':''}>Leeren</button>` : ''
  return save || clear ? '<div class="q-tools">'+save+clear+'</div>' : ''
}

export function queueGrip(m, rows, index, label) {
  if (!rows[index]?.order || (!rows[index-1]?.order && !rows[index+1]?.order)) return ''
  return `<button type="button" class="q-grip" aria-label="${label} verschieben" aria-keyshortcuts="ArrowUp ArrowDown" ${m.S.moving?'disabled':''}>
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>`
}

export async function moveSong(hass, row, neighbor, shift) {
  const a = row?.order, b = neighbor?.order
  if (!a || !b || !Number.isInteger(shift) || !shift || a.index+shift !== b.index) throw Error('stale')
  if (a.room != null) {
    if (a.room !== b.room || a.version !== b.version || a.current !== b.current || Math.min(a.index,b.index)<a.current)
      throw Error('stale')
    const result = await native(hass,a.room,2,a.index,shift,a.version,a.current)
    if (!result.moved) throw Error('stale')
  } else {
    if (!a.queue || a.queue !== b.queue || !a.item || !b.item) throw Error('stale')
    const call = await connect(hass)
    await call('player_queues/move_item',{queue_id:a.queue,queue_item_id:a.item,pos_shift:shift})
  }
}

export async function removeSong(hass, row) {
  const a = row?.order
  if (!a) throw Error('stale')
  if (a.room != null) {
    if (a.index < a.current) throw Error('stale')
    const result = await native(hass,a.room,3,a.index,0,a.version,a.current)
    if (!result.removed) throw Error('stale')
  } else {
    if (!a.queue || !a.item) throw Error('stale')
    const call = await connect(hass)
    await call('player_queues/delete_item',{queue_id:a.queue,item_id_or_index:a.item})
  }
}

export function swipeRow(m, row, index, label, html) {
  const o = row?.order
  if (!o) return html
  const key = m.esc(JSON.stringify(o))
  return `<div class="q-swipe" data-order="${key}" data-index="${index}"><button class="q-remove" aria-label="${label} entfernen" data-action="mp:remove:${index}" ${m.S.moving?'disabled':''}>Entfernen</button>${html}</div>`
}

export function bindQueueSwipe(host, on) {
  let drag
  const close = row => {
    row?.classList.remove('revealed','sliding')
    row?.style.removeProperty('--slide')
  }
  on('pointerdown', e => {
    const row = e.target.closest('.q-swipe')
    const open = host.$('.q-swipe.revealed')
    if (open && open !== row) close(open)
    if (!row || !e.isPrimary || e.button !== 0 || e.target.closest('.q-remove,.q-grip') || host.m.S.moving) return
    drag = {row, x:e.clientX, y:e.clientY, key:row.dataset.order, pointer:e.pointerId,
      offset:row.classList.contains('revealed') ? 96 : 0}
  })
  on('pointermove', e => {
    if (!drag || drag.pointer !== e.pointerId) return
    const {row,x,y,offset} = drag
    const dx = x - e.clientX
    if (!drag.active) {
      if (Math.abs(dx)<10 && Math.abs(y-e.clientY)<10) return
      if (Math.abs(dx)<1.4*Math.abs(y-e.clientY) || (dx<0 && !offset)) { drag=null; return }
      drag.active = true
      row.setPointerCapture(e.pointerId)
      row.classList.add('sliding')
      host.mpDrag = true
    }
    drag.distance = Math.max(0, Math.min(row.clientWidth, offset+dx))
    row.style.setProperty('--slide',-drag.distance+'px')
  })
  function end(e) {
    if (!drag || e.pointerId !== drag.pointer || (e.type === 'lostpointercapture' && e.target !== drag.row)) return
    const {row,key,active,distance,offset} = drag
    drag = null
    if (!active) return
    host.mpDrag = false
    host.mpSwipe = Date.now()
    close(row)
    if (e.type !== 'pointerup' || row.dataset.order !== key || !row.isConnected) return
    if (distance-offset > row.clientWidth*.55) {
      const S = host.m.S
      const rows = S.mpTab === 'queue' ? S.mpQueue : S.library?.items
      if (JSON.stringify(rows?.[row.dataset.index]?.order) === key)
        void host.action('mp:remove:'+row.dataset.index)
    } else if (distance >= 44) row.classList.add('revealed')
  }
  on('pointerup',end)
  on('pointercancel',end)
  on('lostpointercapture',end)
}

// Capture only the grip. The rest of the row keeps native scrolling and swipe-to-remove.
export function bindQueueSort(host, on, signal) {
  let drag
  function move(from, to) {
    const {S} = host.m
    const items = S.mpTab === 'queue' ? S.mpQueue : S.library?.items
    for (const row of [from,to]) {
      if (!row?.isConnected || JSON.stringify(items?.[row.dataset.index]?.order) !== row.dataset.order) return
    }
    if (from !== to) host.action('mp:move:'+from.dataset.index+':'+to.dataset.index)
  }
  on('keydown', e => {
    if (!e.target.closest('.q-grip') || !['ArrowUp','ArrowDown'].includes(e.key) || drag) return
    e.preventDefault()
    const row = e.target.closest('.q-swipe')
    move(row, e.key === 'ArrowUp' ? row.previousElementSibling : row.nextElementSibling)
  })
  on('pointerdown', e => {
    const grip = e.target.closest('.q-grip')
    if (!grip || grip.disabled || drag || !e.isPrimary || e.button !== 0 || host.m.S.moving) return
    const row = grip.closest('.q-swipe'), list = row.closest('.mp-body,.ml-list')
    if (!list) return
    e.preventDefault()
    row.classList.remove('revealed')
    grip.setPointerCapture(e.pointerId)
    const rows = [...list.querySelectorAll('.q-swipe')]
    const boxes = rows.map(r => r.getBoundingClientRect())
    const start = rows.indexOf(row)
    drag = {grip,row,list,rows,boxes,start,target:start,pointer:e.pointerId,
      y:e.clientY,origin:e.clientY,scroll:list.scrollTop,model:host.m,detail:host.detail}
    host.mpDrag = true
  })
  function update() {
    const d = drag
    if (!d || !d.row.isConnected || d.model !== host.m || d.detail !== host.detail) return finish()
    const {list,rows,boxes,start,y} = d
    const bounds = list.getBoundingClientRect()
    const speed = Math.min(12, Math.max(0, y-bounds.bottom+44)*.25) -
      Math.min(12, Math.max(0, bounds.top+44-y)*.25)
    const before = list.scrollTop
    if (speed) list.scrollTop += speed
    const dy = y-d.origin+list.scrollTop-d.scroll
    const center = boxes[start].top+boxes[start].height/2+dy
    let target = 0
    while (target+1 < rows.length && center >= (boxes[target].bottom+boxes[target+1].top)/2) target++
    if (target !== d.target) {
      rows.forEach((row,i) => {
        if (i===start) return
        const shift = i>start && i<=target ? boxes[start].top-boxes[start+1].top :
          i<start && i>=target ? boxes[start].bottom-boxes[start-1].bottom : 0
        row.classList.add('q-shift')
        row.style.transform = 'translateY('+shift+'px)'
      })
      d.target = target
    }
    d.row.style.transform = 'translateY('+Math.max(bounds.top-boxes[start].top+list.scrollTop-d.scroll,
      Math.min(dy,bounds.bottom-boxes[start].bottom+list.scrollTop-d.scroll))+'px)'
    d.frame = list.scrollTop !== before ? requestAnimationFrame(update) : 0
  }
  on('pointermove', e => {
    if (!drag || drag.pointer !== e.pointerId) return
    drag.y = e.clientY
    if (!drag.active && Math.abs(drag.y-drag.origin)<5) return
    drag.active = true
    drag.row.classList.add('q-lift')
    if (!drag.frame) drag.frame = requestAnimationFrame(update)
  })
  function finish(e) {
    const d = drag
    if (!d || (e && (d.pointer!==e.pointerId || (e.type==='lostpointercapture' && e.target!==d.grip)))) return
    if (e?.type === 'pointerup' && d.active && d.row.isConnected && d.model===host.m && d.detail===host.detail) {
      cancelAnimationFrame(d.frame)
      d.y = e.clientY
      update()
    }
    drag = null
    cancelAnimationFrame(d.frame)
    for (const row of d.rows) {
      row.classList.remove('q-lift','q-shift')
      row.style.removeProperty('transform')
    }
    host.mpDrag = false
    host.mpSwipe = Date.now()
    if (e?.type==='pointerup' && d.active && d.model===host.m && d.detail===host.detail)
      move(d.row,d.rows[d.target])
    host.queue()
  }
  for (const name of ['pointerup','pointercancel','lostpointercapture']) on(name,finish)
  signal.addEventListener('abort',()=>finish(),{once:true})
}
