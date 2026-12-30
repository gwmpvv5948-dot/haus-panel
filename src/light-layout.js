import { btn, icon } from './ui.js'

const type = 'haus_panel/light_layout'
const rank = (order, key) => {
  const i = order?.indexOf(key) ?? -1
  return i < 0 ? Infinity : i
}
const admin = host => host.hass?.user?.is_admin === true && !host.m.C.child && !host.m.S.demo

// Keep the room model used by automations, locks and the room screen untouched.
export function layoutRooms(c, layout = {}, edit = false) {
  const rooms = c.lightDefaults.map(r => ({...r, lights:[]}))
  const byId = new Map(rooms.map(r => [r.id,r]))
  for (const [id, source] of Object.entries(c.lightSources)) {
    if ((!edit || source.pickerOnly) && !visible(c,layout,id)) continue
    const target = byId.get(layout.rooms?.[id]) || byId.get(source.room)
    target?.lights.push(id)
  }
  for (const r of rooms)
    r.lights.sort((a,b) => rank(layout.devices,a)-rank(layout.devices,b))
  return rooms.filter(r => r.lights.length || r.covers.length)
    .sort((a,b) => a.level-b.level || rank(layout.order,a.id)-rank(layout.order,b.id))
}

function visible(c,layout,id) {
  return c.lightSources[id].defaultOn ? !layout.hidden?.includes(id) : !!layout.shown?.includes(id)
}

export function applyLayout(c, result) {
  if (!result || c.child || !c.lightDefaults || result.revision < c.lightRevision) return
  c.lightRevision = result.revision
  c.lightLayout = result.layout
  c.lightRooms = layoutRooms(c, result.layout)
}

// Refresh on open and when another family member saves. Never replace an active draft.
export async function refreshLayout(host, reopen) {
  const m = host.m
  if (!m?.C.lightDefaults || m.S.demo || m.C.child || !host.hass?.callWS) return
  try {
    const data = await host.hass.callWS({type})
    if (m !== host.m || !data || data.revision <= m.C.lightRevision || host.lightSheet?.editor) return
    applyLayout(m.C, data)
    if (host.lightSheet && !host.lightSheet.busy && !host.lsDrag) reopen(host,host.lightSheet.current?.id)
    host.queue()
  } catch { /* Keep the last confirmed layout while disconnected. */ }
}

export function editButton(host) {
  return admin(host) && host.m.C.lightDefaults ?
    btn('ls:edit',icon('gear',20),'Lichtübersicht bearbeiten','ls-close') : ''
}

const grip = (key,label) => `<button class="le-grip" data-grip="${key}" aria-label="${label} verschieben" aria-keyshortcuts="ArrowUp ArrowDown"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>`

function lightPicker(m, d) {
  const {C, esc, attr} = m
  const {query, target, selected, domain} = d.picker
  const words = query.toLowerCase().trim().split(/\s+/)
  const names = new Map(C.lightDefaults.map(r => [r.id, r.name]))
  const available = Object.keys(C.lightSources).filter(id => id.startsWith(domain+'.') && !visible(C,d.layout,id))
  const options = available.map(id => {
    const original = attr(id).friendly_name || id
    const name = d.layout.aliases?.[id] || C.lighting?.aliases?.[id] || original
    const room = names.get(d.layout.rooms?.[id]) || names.get(C.lightSources[id].room)
    return {id, name, room, text:[name,original,id,room].join(' ').toLowerCase()}
  }).filter(item => words.every(word => item.text.includes(word)))
    .sort((a,b) => a.name.localeCompare(b.name,'de',{numeric:true}))
  return `<div class="ls le" data-key="light-picker">
    <div class="le-head">${btn('ls:discardPick','‹ Zurück')}
      <button data-action="ls:addPicked" ${selected.size ? '' : 'disabled'}>Hinzufügen${selected.size ? ' ('+selected.size+')' : ''}</button></div>
    <h2 id="heading" tabindex="-1">Licht hinzufügen</h2>
    <div class="le-types" role="group" aria-label="Gerätetyp">
      <button data-action="ls:domain:light" aria-pressed="${domain==='light'}">Leuchten</button>
      <button data-action="ls:domain:switch" aria-pressed="${domain==='switch'}">Schalter</button>
    </div>
    <small>${domain==='switch' ? 'Nur Lichtschalter auswählen. „Raum an/aus“ und „Alles aus“ schalten sie mit.' : 'Wähle die Leuchten für die gemeinsame Übersicht aus.'}</small>
    <div class="le-fields le-search">
      <input type="search" data-key="search-${domain}" data-light-search aria-label="${domain==='switch'?'Schalter':'Leuchten'} suchen" placeholder="Name, Raum oder Entitäts-ID" value="${esc(query)}" autocomplete="off" autocapitalize="none" spellcheck="false">
      <label>Zielraum<select data-light-target><option value="">Bisherige Zuordnung behalten</option>
      ${C.lightDefaults.map(r=>`<option value="${esc(r.id)}" ${target===r.id?'selected':''}>${esc(r.name)} · ${esc(r.floor)}</option>`).join('')}</select></label>
    </div>
    <section class="ls-body" data-key="pick-list">${options.map(({id,name,room})=>
      `<button class="le-item le-line le-choice" data-key="${esc(id)}" data-action="ls:pick:${esc(id)}" aria-pressed="${selected.has(id)}">
        <span class="le-title"><b>${esc(name)}</b><small>${esc(room)} · ${esc(id)}</small></span><span aria-hidden="true">${selected.has(id)?'✓':'＋'}</span>
      </button>`).join('') || `<p>${available.length?'Keine Treffer für diese Suche.':domain==='switch'?'Keine weiteren Schalter verfügbar.':'Alle verfügbaren Leuchten sind bereits sichtbar.'}</p>`}</section>
  </div>`
}

function addPicked(C,d) {
  const {selected,target} = d.picker
  if (!selected.size) return
  const shown = new Set(d.layout.shown)
  const hidden = new Set(d.layout.hidden)
  for (const id of selected) {
    if (C.lightSources[id].defaultOn) hidden.delete(id)
    else shown.add(id)
    if (target) {
      d.layout.rooms ??= {}
      d.layout.rooms[id] = target
    }
  }
  d.layout.shown = [...shown]
  d.layout.hidden = [...hidden]
  const first = selected.values().next().value
  const destination = target || d.layout.rooms?.[first] || C.lightSources[first].room
  d.floor = C.lightDefaults.find(r=>r.id===destination)?.floor
  d.room = target || null
  d.message = (selected.size===1?'1 Licht':selected.size+' Lichter')+' hinzugefügt. Zum Übernehmen speichern.'
  delete d.picker
}

export function editorView(host) {
  const {C,esc,attr} = host.m, d = host.lightSheet.editor
  if (!admin(host)) return ''
  if (d.picker) return lightPicker(host.m,d)
  const rooms = layoutRooms(C,d.layout,true)
  const room = rooms.find(r => r.id === d.room)
  const floors = [...new Set(rooms.map(r=>r.floor))]
  const floor = floors.includes(d.floor) ? d.floor : floors[0]
  const group = rooms.filter(r => r.floor === floor)
  const name = id => d.layout.aliases?.[id] || C.lighting?.aliases?.[id] || attr(id).friendly_name || id
  const tiles = room ? room.lights.map(id => {
    const label = esc(name(id)), on = visible(C,d.layout,id)
    return `<div class="le-item" data-key="${id}">
      <div class="le-line"><button class="le-check" role="switch" aria-label="${label} anzeigen" aria-checked="${on}" data-action="ls:visible:${id}">${on?'✓':''}</button>
      <button class="le-title" data-action="ls:details:${id}" aria-expanded="${id===d.detail}"><b>${label}</b><small>${esc(id)}</small></button>
      ${grip(id,label)}</div>
      ${id===d.detail ? `<div class="le-fields"><label>Anzeigename<input data-alias="${id}" autocomplete="off" maxlength="48" placeholder="${esc(C.lighting?.aliases?.[id] || attr(id).friendly_name || id)}" value="${esc(d.layout.aliases?.[id] || '')}"></label>
      <label>Raum<select data-place="${id}">${C.lightDefaults.map(r=>`<option value="${esc(r.id)}" ${r.id===room.id?'selected':''}>${esc(r.name)} · ${esc(r.floor)}</option>`).join('')}</select></label></div>` : ''}
    </div>`
  }).join('') : group.map(r => {
    const n = r.lights.filter(id => visible(C,d.layout,id)).length
    return `<div class="le-item" data-key="${esc(r.id)}"><div class="le-line">
      ${btn('ls:choose:'+C.lightDefaults.findIndex(x=>x.id===r.id),'<b>'+esc(r.name)+' ›</b><small>'+n+' von '+r.lights.length+' Leuchten sichtbar</small>','','le-title')}
      ${grip(esc(r.id),esc(r.name))}</div></div>`
  }).join('')
  return `<div class="ls le" data-key="editor">
    <div class="le-head">${btn(room?'ls:rooms':'ls:cancel',room?'‹ Räume':'Abbrechen')}
    <b>Für alle</b><button data-action="ls:commit" ${d.saving || !host.m.S.online?'disabled':''}>${d.saving?'Speichert …':'Speichern'}</button></div>
    <h2 id="heading" tabindex="-1">${room?esc(room.name):'Lichtübersicht'}</h2>
    <small>${room?'Häkchen für Sichtbarkeit. Namen antippen zum Bearbeiten.':'Raum antippen oder am Griff rechts verschieben.'}</small>
    ${btn('ls:add','＋ Licht hinzufügen','','le-add')}
    ${!room && floors.length>1 ? '<div class="ls-floors">'+floors.map((f,i)=>`<button aria-pressed="${f===floor}" data-action="ls:level:${i}">${esc(f)}</button>`).join('')+'</div>':''}
    <section class="ls-body" data-key="list-${esc(room?.id || floor || '')}">${tiles || '<p>Keine Leuchten in diesem Raum</p>'}</section>
    ${d.message ? '<small role="status">'+esc(d.message)+'</small>' : ''}
    ${room?'':btn('ls:reset',d.confirm?'Standard übernehmen?':'Auf Standard zurücksetzen','','le-reset')}
  </div>`
}

export async function editAction(host, action, id, reopen) {
  const s = host.lightSheet, {C} = host.m
  if (!admin(host) || !C.lightDefaults) return
  if (action === 'edit' && !s.editor) {
    if (C.lightRevision == null) {
      s.notice = 'Einstellungen nicht erreichbar. Übersicht erneut öffnen.'
      host.queue()
      return
    }
    s.editor = {layout:structuredClone(C.lightLayout),revision:C.lightRevision,floor:s.floor}
    host.queue()
    return
  }
  const d = s.editor
  if (!d || d.saving) return
  const rooms = layoutRooms(C,d.layout,true)
  d.message = ''
  if (action !== 'reset') d.confirm = false
  if (action === 'add') {
    d.detail = null
    d.picker = {domain:'light',query:'',target:d.room || '',selected:new Set()}
  } else if (d.picker) {
    if (action === 'discardPick') delete d.picker
    else if (action === 'domain' && ['light','switch'].includes(id)) {
      d.picker.domain = id
      d.picker.query = ''
      const list = host.$?.('[data-key="pick-list"]')
      if (list) list.scrollTop = 0
    }
    else if (action === 'pick' && id?.startsWith(d.picker.domain+'.') && Object.hasOwn(C.lightSources,id) && !visible(C,d.layout,id)) {
      const set = d.picker.selected
      if (set.has(id)) set.delete(id)
      else set.add(id)
    } else if (action === 'addPicked') addPicked(C,d)
  } else if (action === 'cancel') {
    delete s.editor
    void refreshLayout(host,reopen)
  } else if (action === 'level') d.floor = [...new Set(rooms.map(r=>r.floor))][+id]
  else if (action === 'choose') d.room = C.lightDefaults[+id]?.id
  else if (action === 'rooms') d.room = d.detail = null
  else if (action === 'details') d.detail = d.detail === id ? null : id
  else if (action === 'visible' && C.lightSources[id]) {
    const key = C.lightSources[id].defaultOn ? 'hidden' : 'shown'
    const set = new Set(d.layout[key])
    if (set.has(id)) set.delete(id)
    else set.add(id)
    d.layout[key] = [...set]
  } else if (action === 'reset') {
    if (d.confirm) {
      d.layout = {}
      d.confirm = false
      d.message = 'Standard ausgewählt. Zum Übernehmen speichern.'
    } else d.confirm = true
  } else if (action === 'commit') {
    d.saving = true
    host.queue()
    try {
      const result = await host.hass.callWS({type,layout:d.layout,revision:d.revision})
      if (host.m?.C !== C) return
      applyLayout(C,result)
      if (host.lightSheet === s) {
        reopen(host)
        if (host.lightSheet.floors.includes(d.floor)) host.lightSheet.floor = d.floor
      }
    } catch (error) {
      d.saving = false
      d.message = error?.code === 'conflict' ? 'Anderer Admin hat gespeichert. Abbrechen und erneut öffnen.' : 'Speichern fehlgeschlagen. Bitte erneut versuchen.'
    }
  }
  host.queue()
}

export function bindLayout(host, listen, signal) {
  const draft = () => host.lightSheet?.editor && admin(host) &&
    !host.lightSheet.editor.saving ? host.lightSheet.editor : null
  listen('input',e=>{
    const d = draft(), id = e.target.dataset?.alias
    if (d?.picker && e.target.hasAttribute('data-light-search')) {
      d.picker.query = e.target.value
      const list = host.$('[data-key="pick-list"]')
      if (list) list.scrollTop = 0
      return host.queue()
    }
    if (!d || !id) return
    const aliases = d.layout.aliases ??= {}
    if (e.target.value.trim()) aliases[id] = e.target.value
    else delete aliases[id]
  })
  listen('change',e=>{
    const d = draft(), id = e.target.dataset?.place
    if (d?.picker && e.target.hasAttribute('data-light-target')) {
      d.picker.target = e.target.value
      return
    }
    if (!d || !id || e.target.value === d.room) return
    const room = host.m.C.lightDefaults.find(r=>r.id===e.target.value)
    if (!room) return
    ;(d.layout.rooms ??= {})[id] = room.id
    d.detail = null
    d.message = 'Verschoben nach '+room.name
    if (!layoutRooms(host.m.C,d.layout,true).some(r=>r.id===d.room)) d.room = null
    host.queue()
  })
  function reorder(d,from,to) {
    if (!to || from===to) return
    const rooms = layoutRooms(host.m.C,d.layout,true)
    const key = d.room ? 'devices' : 'order'
    const ids = d.room ? rooms.flatMap(r=>r.lights) : rooms.map(r=>r.id)
    const a=ids.indexOf(from), b=ids.indexOf(to)
    if (a<0 || b<0) return
    ids.splice(a,1)
    ids.splice(b,0,from)
    d.layout[key]=ids
    host.queue()
  }
  listen('keydown',e=>{
    const d=draft(), row=e.target.closest('.le-grip')?.closest('.le-item')
    if (!d || !row || !['ArrowUp','ArrowDown'].includes(e.key)) return
    e.preventDefault()
    const other=e.key==='ArrowUp'?row.previousElementSibling:row.nextElementSibling
    reorder(d,row.dataset.key,other?.dataset.key)
  })
  let drag
  listen('pointerdown',e=>{
    const d=draft(), grip=e.target.closest('.le-grip')
    if (!d || !grip || drag || !e.isPrimary || e.button!==0) return
    e.preventDefault()
    const row=grip.closest('.le-item'), list=row.parentElement
    grip.setPointerCapture(e.pointerId)
    host.lsDrag=true
    const rows=[...list.children], start=rows.indexOf(row)
    drag={d,grip,row,list,rows,start,target:start,pointer:e.pointerId,
      boxes:rows.map(r=>r.getBoundingClientRect()),scroll:list.scrollTop,y:e.clientY,origin:e.clientY}
  })
  function update() {
    const g=drag
    if (!g || g.d!==draft() || !g.row.isConnected) return finish()
    const {list,row,boxes,start,rows,y}=g
    const bounds=list.getBoundingClientRect(), before=list.scrollTop
    const speed=Math.min(10,Math.max(0,y-bounds.bottom+38)/4)-Math.min(10,Math.max(0,bounds.top+38-y)/4)
    if (speed) list.scrollTop+=speed
    const dy=y-g.origin+list.scrollTop-g.scroll
    const center=boxes[start].top+boxes[start].height/2+dy
    let target=start
    while (target+1<rows.length && center>boxes[target+1].top+boxes[target+1].height/2-5) target++
    while (target>0 && center<boxes[target-1].bottom-boxes[target-1].height/2+5) target--
    if (target!==g.target) {
      rows.forEach((r,i)=>{
        if (i===start) return
        const shift=i>start && i<=target ? boxes[start].top-boxes[start+1].top :
          i<start && i>=target ? boxes[start].bottom-boxes[start-1].bottom : 0
        r.style.transform='translateY('+shift+'px)'
      })
      g.target=target
    }
    row.classList.add('le-lift')
    row.style.transform='translateY('+dy+'px)'
    g.frame=list.scrollTop!==before ? requestAnimationFrame(update) : 0
  }
  listen('pointermove',e=>{
    if (!drag || drag.pointer!==e.pointerId) return
    drag.y=e.clientY
    if (!drag.frame) drag.frame=requestAnimationFrame(update)
  })
  function finish(e) {
    const g=drag
    if (!g || (e && (g.pointer!==e.pointerId || (e.type==='lostpointercapture' && g.grip!==e.target)))) return
    cancelAnimationFrame(g.frame)
    if (e?.type==='pointerup' && g.d===draft() && g.row.isConnected) {
      g.y=e.clientY
      update()
      cancelAnimationFrame(g.frame)
      reorder(g.d,g.row.dataset.key,g.rows[g.target].dataset.key)
    }
    drag=null
    g.row.classList.remove('le-lift')
    g.rows.forEach(r=>r.style.removeProperty('transform'))
    host.lsDrag=false
    host.queue()
  }
  for (const name of ['pointerup','pointercancel','lostpointercapture']) listen(name,finish)
  signal.addEventListener('abort',()=>finish(),{once:true})
}
