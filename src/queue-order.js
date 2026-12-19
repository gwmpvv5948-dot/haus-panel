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

export function arrows(m, rows, index, label, base = 0) {
  const row = rows[index]
  if (!row?.order) return ''
  return '<div class="q-arrows">' + [-1,1].map(shift => {
    const dir = shift < 0 ? 'oben' : 'unten'
    const disabled = m.S.moving || !rows[index+shift]?.order
    return `<button data-action="mp:${shift < 0 ? 'raise' : 'lower'}:${index+base}" aria-label="${label} nach ${dir}" ${disabled?'disabled':''}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="${shift<0?'M5 15l7-7 7 7':'M5 9l7 7 7-7'}"/></svg></button>`
  }).join('') + '</div>'
}

export async function movePair(hass, row, neighbor, shift) {
  const a = row?.order, b = neighbor?.order
  if (!a || !b || Math.abs(shift)!==1 || a.index+shift !== b.index) throw Error('stale')
  if (a.room != null) {
    if (a.room !== b.room || a.version !== b.version || Math.min(a.index,b.index)<a.current)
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
    if (!row || !e.isPrimary || e.button !== 0 || e.target.closest('.q-remove') || host.m.S.moving) return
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
