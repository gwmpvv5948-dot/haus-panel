import { editAction, editButton, editorView, bindLayout } from './light-layout.js'
import { btn, icon } from './ui.js'
const tvOff = 'script.wohnzimmer_alles_aus'
const isLiving = x => x.id === 'wohnzimmer' || /^(wohnzimmer|wz)$/i.test(x.name)
const tvAllowed = m => !m.C.child && !m.S.demo && !!m.S.entities[tvOff]
function rank(list, k) {
  const i = list.indexOf(k)
  return i < 0 ? 999 : i
}
const unique = (a) => [...new Set(a)]
const cover = (id) => id.startsWith('cover.')
const moving = (m, id) => ['opening', 'closing'].includes(m.state(id))
const modes = (m, id) => m.attr(id).supported_color_modes || []
export const dimmable = (m, id) =>
  cover(id)
    ? m.S.demo || !!(m.attr(id).supported_features & 4)
    : id.startsWith('light.') &&
      (modes(m, id).some((k) => !['onoff', 'unknown'].includes(k)) ||
        Number.isFinite(m.attr(id).brightness))
const on = (m, r) => r.lights.filter((id) => m.state(id) === 'on')
const shade = (m, id) => {
  const a = m.attr(id)
  if (cover(id)) return '#89beff'
  if (a.rgb_color?.length === 3 && a.rgb_color.every(Number.isFinite))
    return 'rgb(' + a.rgb_color.join(',') + ')'
  if (a.hs_color?.length === 2 && a.hs_color.every(Number.isFinite))
    return 'hsl(' + a.hs_color[0] + ' ' + a.hs_color[1] + '% 70%)'
  return a.color_temp_kelvin > 4800 ? '#d8ecff' : a.color_temp_kelvin > 3500 ? '#fff5d9' : '#ffd27a'
}
export function setupLights(c, registry, devices, areas, floors, states) {
  const { order = [], deviceOrder = [] } = c.lighting || {}
  const byId = new Map(registry.map((e) => [e.entity_id, e]))
  const dev = new Map(devices.map((d) => [d.id, d]))
  const valid = (id) => {
    const e = byId.get(id),
      d = dev.get(e?.device_id)
    return (
      !e?.hidden_by &&
      !e?.disabled_by &&
      !e?.entity_category &&
      !d?.hidden_by &&
      !d?.disabled_by &&
      !/_segment_\d+/.test(id)
    )
  }
  const area = (id) => byId.get(id)?.area_id || dev.get(byId.get(id)?.device_id)?.area_id
  const seen = new Set()
  c.lightDefaults = c.rooms
    .map((r) => {
      const f = areas.find((x) => x.area_id === r.id)?.floor_id
      const desc = floors.find((x) => (x.floor_id || x.id) === f)
      const floor = !f
        ? 'Weitere'
        : /erdge|^eg$/i.test(f)
          ? 'EG'
          : /dachge|^dg$/i.test(f)
            ? 'DG'
            : /^(1_)?oberg|^og$/i.test(f)
              ? 'OG'
              : desc?.name || f
      const lights = unique(
        r.lights.flatMap((id) => {
          if (!valid(id)) return []
          const e = byId.get(id),
            d = dev.get(e?.device_id)
          if (
            id === 'light.stehlampe' &&
            e?.platform === 'hue' &&
            d?.model === 'Room' &&
            states['light.wz_sofa_stehlampe']
          )
            return ['light.wz_sofa_stehlampe']
          if (e?.platform === 'group' || (e?.platform === 'hue' && ['Room', 'Zone'].includes(d?.model)))
            return []
          return [id]
        }),
      )
        .filter((id) => valid(id) && !seen.has(id))
        .sort((a, b) => rank(deviceOrder, a) - rank(deviceOrder, b))
      const covers = unique(
        [r.cover, ...r.extras].filter(
          (id) =>
            id?.startsWith('cover.') &&
            valid(id) &&
            !seen.has(id) &&
            !['door', 'garage', 'gate', 'window'].includes(states[id]?.attributes.device_class) &&
            !/leinwand/i.test(id),
        ),
      )
      const scenes = Object.values(c.scenes || {}).filter((id) => area(id) === r.id && valid(id))
      for (const id of [...lights, ...covers]) seen.add(id)
      return {
        ...r,
        lights,
        covers,
        scenes,
        floor,
        level: desc?.level ?? { EG: 0, OG: 1, DG: 2, Weitere: 999 }[floor] ?? 10,
      }
    })
    .sort(
      (a, b) =>
        a.level - b.level ||
        (c.areas?.length
          ? 0
          : rank(order, a.name) - rank(order, b.name) || a.name.localeCompare(b.name, 'de')),
    )
  c.lightRooms = c.lightDefaults.filter(r=>r.lights.length || r.covers.length)
  c.lightSources = Object.fromEntries(c.lightRooms.flatMap(r =>
    r.lights.map(id => [id, {room:r.id,defaultOn:true}])))
  // Additional switches are offered only in the explicit switch picker.
  for (const id of Object.keys(states)) {
    if (!/^(light|switch)\.[a-z0-9_]+$/.test(id) || !valid(id) || seen.has(id)) continue
    const pickerOnly = id.startsWith('switch.')
    if (pickerOnly && (c.lightExclusions?.has(id) || id === c.gate?.relay)) continue
    const e=byId.get(id), d=dev.get(e?.device_id)
    if (e?.platform==='group' || (e?.platform==='hue' && ['Room','Zone'].includes(d?.model)) ||
        states[id]?.attributes?.is_hue_group || Array.isArray(states[id]?.attributes?.entity_id)) continue
    const room=c.lightDefaults.find(r=>r.id===area(id))
    if (room) c.lightSources[id]={room:room.id,defaultOn:false,pickerOnly}
    else {
      const other='__unassigned_lights'
      if (!c.lightDefaults.some(r=>r.id===other))
        c.lightDefaults.push({id:other,name:'Ohne Zuordnung',floor:'Weitere',level:999,lights:[],covers:[],scenes:[]})
      c.lightSources[id]={room:other,defaultOn:false,pickerOnly}
    }
  }
}
export function shortLight(name, room) {
  const keys = [
    room,
    { Küche: 'KU', Wohnzimmer: 'WZ', Esszimmer: 'EZ', Schlafzimmer: 'SZ', Arbeitszimmer: 'AZ' }[room],
  ]
    .filter(Boolean)
    .map((n) => n.toLowerCase())
  let words = name.split(/[ ._-]+/).filter(Boolean)
  if (keys.includes(words[0]?.toLowerCase())) words.shift()
  if (keys.includes(words.at(-1)?.toLowerCase())) words.pop()
  return words.join(' ').replace(/deckenlicht|deckenleuchte/gi, 'Decke') || name
}
export function openLights(host, id) {
  const m = host.m
  const rooms =
    m.C.lightRooms ||
    m.C.rooms
      .map((r) => ({
        ...r,
        floor: ['EG', 'OG', 'DG'][r.floor] || 'Weitere',
        covers: [r.cover, ...r.extras.filter(cover)].filter(Boolean),
        scenes: [],
      }))
      .filter((r) => r.lights.length || r.covers.length)
  const floors = unique(rooms.map((r) => r.floor))
  const counts = floors.map((f) =>
    rooms.filter((r) => r.floor === f).reduce((n, r) => n + on(m, r).length, 0),
  )
  const current = rooms.find((r) => r.id === id)
  let saved = {}
  try {
    if (!m.S.demo) saved = JSON.parse(localStorage.getItem('haus:light:v1')) || {}
  } catch {}
  const floor =
    current?.floor ||
    (Math.max(...counts) > 0
      ? floors[counts.indexOf(Math.max(...counts))]
      : floors.includes(saved.floor)
        ? saved.floor
        : floors[0])
  const names = {}
  for (const r of rooms) {
    const ids = [...r.lights, ...r.covers]
    const full = ids.map((k) => m.attr(k).friendly_name || m.C.names?.[k] || k.split('.')[1])
    const short = ids.map((k, i) => m.C.lightLayout?.aliases?.[k] || m.C.lighting?.aliases?.[k] || shortLight(full[i], r.name))
    ids.forEach(
      (k, i) =>
        (names[k] = short.indexOf(short[i]) === short.lastIndexOf(short[i]) ? short[i] : full[i]),
    )
  }
  host.lightSheet = {
    colors: {},
    rooms,
    floors,
    floor,
    current,
    names,
    memory: saved.memory || {},
    levels: saved.levels || {},
  }
}
export function lightView(host) {
  if (host.lightSheet.editor) return editorView(host)
  const m = host.m,
    { esc, state, level, missing, num } = m
  const { rooms, floors, floor, current: r, names, undo, notice, busy } = host.lightSheet
  const off = (id) => !m.S.online || missing(id)
  const measure = (id, unit, digits = 1) =>
    Number.isFinite(num(id)) ? num(id).toFixed(digits).replace('.', ',') + unit : ''
  const count = (group) => group.reduce((n, x) => n + on(m, x).length, 0)
  const shut = rooms.flatMap((x) => x.covers).filter((id) => state(id) === 'closed').length
  const blocked = busy || !m.S.online
  const summary = r
    ? [
        measure(r.temp, ' °C'),
        measure(r.humidity, ' %', 0),
        on(m, r).length + ' von ' + r.lights.length + ' an',
      ]
        .filter(Boolean)
        .join(' · ')
    : count(rooms) +
      (count(rooms) === 1 ? ' Licht an · ' : ' Lichter an · ') +
      shut +
      ' Rollo' +
      (shut === 1 ? '' : 's') +
      ' zu'
  function device(id, big = false) {
    const v = level(id),
      d = dimmable(m, id),
      bad = off(id),
      name = esc(names[id]),
      run = moving(m, id)
    const status = bad
      ? 'Offline'
      : cover(id)
        ? run
          ? state(id) === 'opening'
            ? '↑'
            : '↓'
          : v === 0
            ? 'zu'
            : v === 100
              ? 'auf'
              : v + ' %'
        : !v
          ? 'Aus'
          : d
            ? v + ' %'
            : 'An'
    const mark = cover(id)
      ? `<i class="ls-blind ${run ? 'ls-moving' : ''}">${status}</i>`
      : `<i class="ls-orb ${v && !bad ? 'ls-lit ' + (d ? 'ls-ring' : '') : ''}">${!v && !d ? icon('power', 16) : ''}</i>`
    return `<button data-key="${id}" data-action="ls:tap:${id}" data-lamp="${id}" class="${big ? 'ls-tile' : 'ls-device'}" style="--v:${v}%;--c:${shade(m, id)}" aria-label="${name} · ${status}" ${bad || busy ? 'disabled' : ''}>${mark}${big ? '<b>' + status + '</b>' : ''}<small>${name}${!big && v && d && !bad && !cover(id) ? ' ' + v : ' '}</small></button>`
  }
  function row(x) {
    const n = on(m, x).length,
      i = rooms.indexOf(x),
      title = esc(x.name)
    const tv = isLiving(x) && tvAllowed(m)
    const stopping = state(tvOff) === 'on' || host.lightSheet.stopping
    const power = tv ? `<button class="ls-tv" data-action="ls:tvOff" ${blocked || off(tvOff) || stopping ? 'disabled' : ''}>${icon('power',16)}${stopping ? 'Stoppt …' : 'TV AUS'}</button>` : ''
    return `<div class="ls-row ${tv ? 'ls-living' : ''} ${n ? 'ls-warm' : ''}" data-key="${esc(x.id)}"><div class="ls-room"><button class="ls-name ${x.name.length > 10 ? 'ls-long' : ''}" data-action="ls:room:${i}">${title} <span>›</span></button><small>${[x.lights.length ? n + '/' + x.lights.length + ' an' : '', measure(x.temp, '°')].filter(Boolean).join(' · ')}</small>${x.lights.length ? `<button class="ls-toggle ${n ? 'ls-on' : ''}" aria-label="${title} Licht" role="switch" aria-checked="${!!n}" data-action="ls:toggle:${i}" ${blocked || x.lights.every(off) ? 'disabled' : ''}></button>` : ''}${power}</div><div class="ls-devices">${[...x.lights, ...x.covers].map((k) => device(k)).join('')}</div></div>`
  }
  function blind(id) {
    const v = level(id),
      run = moving(m, id)
    const label = off(id)
      ? 'Offline'
      : run
        ? 'In Bewegung'
        : v === 100
          ? 'offen'
          : v
            ? v + ' % offen'
            : 'geschlossen'
    const pos = dimmable(m, id)
    return `<div class="ls-shade"><div class="ls-head"><div><b>${esc(names[id])}${r.covers.length === 1 ? ' ' + esc(r.name) : ''}</b><small>${label}</small></div>${
      off(id)
        ? ''
        : run
          ? btn('ls:stop:' + id, 'Stopp', '', 'ls-chip')
          : [100, 50, 0]
              .filter((n) => pos || n !== 50)
              .map((n) =>
                btn('ls:pos:' + id + ':' + n, n === 100 ? 'Auf' : n ? '½' : 'Zu', '', 'ls-chip'),
              )
              .join('')
    }</div>${pos && !off(id) ? `<div class="ls-slider" style="--v:${v}%"><span>Position · ${v} %</span><input type="range" min="0" max="100" step="5" aria-label="${esc(names[id])} Position" data-lsrange="${id}" value="${v}"></div>` : ''}</div>`
  }
  const list = rooms.filter((x) => x.floor === floor)
  const tabs =
    !r && floors.length > 1
      ? '<div class="ls-floors">' +
        floors
          .map((f, i) => {
            const n = count(rooms.filter((x) => x.floor === f))
            return btn(
              'ls:floor:' + i,
              esc(f) + (n ? '<b>' + n + '</b>' : ''),
              '',
              floor === f ? 'ls-active' : '',
            )
          })
          .join('') +
        '</div>'
      : ''
  const body = r
    ? '<div class="ls-grid">' +
      r.lights.map((k) => device(k, true)).join('') +
      '</div>' +
      r.covers.map(blind).join('') +
      (r.scenes.length
        ? '<h3>Szenen</h3>' +
          r.scenes.map((k) => btn('ls:scene:' + k, m.name(k), '', 'ls-chip')).join(' ')
        : '') +
      '<p class="ls-hint">Tippen zum Schalten · Halten und ziehen zum Dimmen</p>'
    : list.map(row).join('') || '<p>Keine Lichter oder Rollos eingerichtet</p>'
  return `<div class="ls"><div class="ls-top">${r ? btn('ls:back', '‹ Licht & Rollos', '', 'ls-back') : ''}<div class="ls-head"><div><h2 id="heading" tabindex="-1" autofocus>${r ? esc(r.name) : 'Licht & Rollos'}</h2><small>${summary}</small></div>${!r || r.lights.length ? `<button class="ls-chip" ${r ? 'data-action="ls:toggle:' + rooms.indexOf(r) + '"' : 'type="button" data-all-off aria-label="Alles aus, 1,2 Sekunden halten"'} ${blocked ? 'disabled' : ''}>${r ? (on(m, r).length ? 'Raum aus' : 'Raum an') : icon('power', 16) + '<i></i><span>Alles aus<b>1,2 s halten</b></span>'}</button>` : ''}${r ? '' : editButton(host)}${btn('close', icon('close'), 'Schließen', 'ls-close')}</div>${tabs}</div><section data-key="${r ? esc(r.id) : 'floor-' + floors.indexOf(floor)}" class="ls-body ${list.length > 6 ? 'ls-dense' : ''}">${body}</section>${notice ? '<p role="status" class="ls-feedback">' + esc(notice) + '</p>' : undo ? btn('ls:undo', undo.label + ' · Rückgängig', '', 'ls-feedback') : ''}</div>`
}
function save(host) {
  if (host.m.S.demo || !host.lightSheet) return
  const { floor, memory, levels } = host.lightSheet
  try {
    localStorage.setItem('haus:light:v1', JSON.stringify({ floor, memory, levels }))
  } catch {}
}
export function lightNotice(host, text) {
  const s = host.lightSheet
  if (!s) return host.toast(text)
  s.notice = text
  host.queue()
  clearTimeout(s.timer)
  s.timer = setTimeout(() => {
    s.notice = ''
    host.queue()
  }, 3000)
}
function position(host, id, value) {
  const m = host.m,
    v = Math.max(0, Math.min(100, Math.round(value)))
  if (m.missing(id) || !m.S.online) return
  if (cover(id)) {
    if (v === 0 || v === 100)
      return host.ops.act(
        id,
        v ? 'open_cover' : 'close_cover',
        {},
        m.S.demo ? (v ? 'open' : 'closed') : v ? 'opening' : 'closing',
        { current_position: v },
      )
    if (dimmable(m, id)) host.ops.setLevel(id, v)
  } else if (dimmable(m, id)) {
    if (!v && m.level(id)) host.lightSheet.levels[id] = m.level(id)
    if (v) host.lightSheet.levels[id] = v
    host.ops.setLevel(id, v)
  } else host.ops.act(id, v ? 'turn_on' : 'turn_off', {}, v ? 'on' : 'off')
}
async function batch(host, room) {
  const m = host.m,
    s = host.lightSheet
  if (!s || s.busy || !m.S.online) return
  const turnOn = room && !on(m, room).length
  const plan = []
  for (const r of room ? [room] : s.rooms) {
    const active = on(m, r)
    const prev = s.memory[r.id] || {}
    const lights = r.lights.filter((k) => !m.missing(k))
    const restore = lights.filter((k) => prev[k] > 0)
    for (const id of turnOn ? (restore.length ? restore : lights) : active)
      plan.push([id, turnOn ? prev[id] || 70 : 0])
  }
  if (!plan.length) return lightNotice(host, 'Keine erreichbaren Lichter zum Schalten')
  if (!room) host.haptic('light')
  const before = plan.map(([id]) => [id, m.level(id)])
  const scene = (host.lightScene ??= 'haus_panel_lights_' + Math.random().toString(36).slice(2))
  s.busy = true
  s.undo = null
  host.queue()
  try {
    if (!m.S.demo)
      await host.hass.callService('scene', 'create', {
        scene_id: scene,
        snapshot_entities: before.map(([id]) => id),
      })
    if (host.lightSheet !== s || host.m !== m || !m.S.online) return
    if (!turnOn)
      for (const r of room ? [room] : s.rooms) {
        const lit = before.filter(([k, v]) => v && r.lights.includes(k))
        if (lit.length) s.memory[r.id] = Object.fromEntries(lit)
      }
    for (const [id, v] of plan) {
      if (room) position(host, id, v)
      else {
        if (dimmable(m, id)) s.levels[id] = m.level(id)
        host.ops.act(id, 'turn_off', {}, 'off', {}, 0, undefined, { silentSuccess: true })
      }
    }
    save(host)
    const undo = (s.undo = {
      scene,
      before,
      label:
        plan.length +
        (plan.length === 1 ? ' Licht' : ' Lichter') +
        (turnOn ? ' eingeschaltet' : ' ausgeschaltet'),
    })
    setTimeout(() => {
      if (s.undo === undo) {
        s.undo = null
        host.queue()
      }
    }, 5000)
  } catch {
    lightNotice(host, 'Sicherung fehlgeschlagen · keine Änderung')
  } finally {
    s.busy = false
    host.queue()
  }
}
export async function lightAction(host, action, id, value) {
  const s = host.lightSheet,
    m = host.m
  if (!s || s.busy) return
  if (action === 'edit' || s.editor) return editAction(host, action, id, openLights)
  if (action === 'tvOff') {
    if (!tvAllowed(m) || !m.S.online || m.state(tvOff) !== 'off' || s.stopping) return
    s.stopping = true
    host.queue()
    try {
      await host.hass.callService('script','turn_on',{entity_id:tvOff})
      if (host.lightSheet === s) lightNotice(host,'Wohnzimmer · Abschaltung gestartet')
    } catch {
      if (host.lightSheet === s) lightNotice(host,'Abschaltung konnte nicht gestartet werden')
    } finally {
      setTimeout(() => {
        s.stopping = false
        if (host.lightSheet === s) host.queue()
      }, 2000)
    }
    return
  }
  if (action === 'color' && Object.hasOwn(s.names, id) && m.S.online && !m.missing(id)) {
    const a = m.attr(id)
    if (value === 'more') {
      host.close()
      return host.emit('hass-more-info', { entityId: id })
    }
    const rgb = [[255, 191, 112], [255, 242, 219], [205, 230, 255], s.colors[id]][+value]
    if (!rgb) return
    const kelvin = [2700, 4000, 6200][+value]
    const data =
      kelvin && modes(m, id).includes('color_temp')
        ? {
            color_temp_kelvin: Math.max(
              a.min_color_temp_kelvin || 2000,
              Math.min(a.max_color_temp_kelvin || 6500, kelvin),
            ),
          }
        : { rgb_color: rgb }
    host.resetLights()
    return host.ops.act(id, 'turn_on', data, 'on', { ...data, rgb_color: rgb })
  }
  if (action === 'floor') {
    s.floor = s.floors[+id]
    save(host)
  } else if (action === 'room') s.current = s.rooms[+id]
  else if (action === 'back') s.current = null
  else if (!m.S.online) return lightNotice(host, 'Keine Verbindung')
  else if (action === 'off') return batch(host)
  else if (action === 'toggle' && s.rooms[id]) return batch(host, s.rooms[id])
  else if (action === 'undo' && s.undo) {
    const { scene, before } = s.undo
    s.undo = null
    if (m.S.demo) for (const [k, v] of before) position(host, k, v)
    else
      try {
        await host.hass.callService('scene', 'turn_on', { entity_id: 'scene.' + scene })
      } catch {
        lightNotice(host, 'Wiederherstellung fehlgeschlagen')
      }
  } else if (action === 'scene' && s.current?.scenes.includes(id)) host.ops.act(id, 'turn_on', {}, 'on')
  else if (Object.hasOwn(s.names, id) && !m.missing(id)) {
    if (cover(id) && (action === 'stop' || (action === 'tap' && moving(m, id))))
      host.ops.act(id, 'stop_cover', {}, m.level(id) ? 'open' : 'closed')
    else if (action === 'pos' && cover(id)) position(host, id, +value)
    else if (action === 'tap') {
      const v = cover(id)
        ? m.state(id) === 'closed'
          ? 100
          : 0
        : m.state(id) === 'on'
          ? 0
          : s.levels[id] || Math.round(m.attr(id).brightness / 2.55) || 70
      position(host, id, v)
      save(host)
    }
  }
  host.queue()
}
export function bindLights(host, signal) {
  const root = host.shadowRoot
  const listen = (name, fn, opts = {}) => root.addEventListener(name, fn, { ...opts, signal })
  bindLayout(host,listen,signal)
  let drag, hold, hide, suppress
  const holdMs = 1200
  let press
  function cancelPress() {
    if (!press) return
    clearTimeout(press.timer)
    press.animation.cancel()
    press = null
    host.lsDrag = false
    host.queue()
  }
  function startPress(el, input) {
    if (el.disabled) return
    reset()
    host.lsDrag = true
    const animation = el.querySelector('i').animate(
      [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
      { duration: holdMs, fill: 'forwards' },
    )
    const timer = setTimeout(() => {
      cancelPress()
      if (el.isConnected && !el.disabled && host.lightSheet && !host.lightSheet.current)
        lightAction(host, 'off')
    }, holdMs)
    press = { el, input, animation, timer }
  }
  function reset() {
    cancelPress()
    clearTimeout(hold)
    clearTimeout(hide)
    host.$('.ls-dim')?.remove()
    host.$('.ls-palette')?.remove()
    drag = null
    host.lsDrag = false
  }
  host.resetLights = reset
  signal.addEventListener('abort', reset)
  listen(
    'click',
    (e) => {
      if (suppress && e.target.closest('[data-lamp],.ls-floors,.ls-top') === suppress)
        e.stopImmediatePropagation()
      suppress = null
    },
    { capture: true },
  )
  root.ownerDocument.defaultView.addEventListener('blur', cancelPress, { signal })
  listen('focusout', (e) => {
    if (press?.el === e.target) cancelPress()
  })
  listen('keydown', (e) => {
    if (!e.target.matches('[data-all-off]') || ![' ', 'Enter'].includes(e.key)) return
    e.preventDefault()
    if (!e.repeat) startPress(e.target, e.key)
  })
  listen('keyup', (e) => {
    if (press?.input === e.key) cancelPress()
  })
  listen('lostpointercapture', (e) => {
    if (press?.input === e.pointerId) cancelPress()
  })
  listen('contextmenu', (e) => {
    if (e.target.closest('[data-all-off]')) e.preventDefault()
    if (e.target.closest('[data-lamp]')) e.preventDefault()
  })
  listen('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0 || !host.lightSheet || e.target.closest('.ls-palette')) return
    reset()
    suppress = null
    const all = e.target.closest('[data-all-off]:enabled')
    if (all) {
      all.setPointerCapture(e.pointerId)
      return startPress(all, e.pointerId)
    }
    const el = e.target.closest('[data-lamp]:not(:disabled),.ls-floors,.ls-top')
    if (!el) return
    const id = el.dataset.lamp
    if (id) el.setPointerCapture(e.pointerId)
    drag = { el, id, x: e.clientX, y: e.clientY, initial: id ? host.m.level(id) : 0, last: -Infinity }
    if (!id || !dimmable(host.m, id) || moving(host.m, id)) return
    hold = setTimeout(
      () => {
        if (!drag || !el.isConnected || !host.lightSheet || !host.m.S.online) return
        const box = host.$('dialog').getBoundingClientRect(),
          b = el.getBoundingClientRect()
        const d = document.createElement('div')
        d.className = 'ls-dim'
        d.style.cssText = `--c:${shade(host.m, id)};--v:${drag.initial}%;left:${Math.max(8, Math.min(box.width - 94, b.left + b.width / 2 - box.left - 42))}px;top:${Math.min(box.height - 242, Math.max(34, b.top - box.top - 35))}px`
        d.innerHTML =
          '<b>' + drag.initial + ' %</b><small>' + host.m.esc(host.lightSheet.names[id]) + '</small>'
        host.$('.ls').append(d)
        if (
          !cover(id) &&
          modes(host.m, id).some((k) => ['hs', 'rgb', 'rgbw', 'rgbww', 'xy'].includes(k))
        ) {
          const palette = document.createElement('div')
          palette.className = 'ls-palette'
          const rgb = host.m.attr(id).rgb_color
          const colors = host.lightSheet.colors
          if (rgb?.length === 3 && rgb.every(Number.isFinite) && !colors[id]) colors[id] = rgb
          const options = [
            '#ffbf70',
            '#fff2db',
            '#cde6ff',
            colors[id] ? 'rgb(' + colors[id].join(',') + ')' : null,
          ]
          palette.innerHTML =
            options
              .map((color, i) =>
                color
                  ? '<button style="background:' +
                    color +
                    '" aria-label="' +
                    ['Warm', 'Neutral', 'Kalt', 'Vorherige Farbe'][i] +
                    '" data-action="ls:color:' +
                    id +
                    ':' +
                    i +
                    '"></button>'
                  : '',
              )
              .join('') + btn('ls:color:' + id + ':more', '…', 'Mehr Farben')
          palette.style.top = Math.min(box.height - 62, parseFloat(d.style.top) + 235) + 'px'
          host.$('.ls').append(palette)
        }
        drag.d = d
        host.lsDrag = true
        host.haptic('light')
      },
      el.matches('.ls-tile') ? 300 : 450,
    )
  })
  listen(
    'touchmove',
    (e) => {
      if (drag?.d && e.cancelable) e.preventDefault()
    },
    { passive: false },
  )
  function checkBounds(e) {
    if (press?.input === e.pointerId) {
      const b = press.el.getBoundingClientRect()
      if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
        cancelPress()
    }
  }
  listen('pointermove', (e) => {
    checkBounds(e)
    if (!drag || !e.isPrimary) return
    const dy = drag.y - e.clientY
    if (!drag.d) {
      if (Math.hypot(dy, e.clientX - drag.x) > 8) {
        clearTimeout(hold)
        drag.moved = true
      }
      return
    }
    const v = Math.max(0, Math.min(100, 5 * Math.round((drag.initial + dy / 2.2) / 5)))
    drag.value = v
    drag.d.style.setProperty('--v', v + '%')
    drag.d.firstChild.textContent = v + ' %'
    if (!cover(drag.id) && performance.now() - drag.last >= 300 && v !== drag.sent) {
      position(host, drag.id, v)
      drag.sent = v
      drag.last = performance.now()
    }
  })
  listen('pointercancel', () => {
    if (drag || host.lsDrag) {
      reset()
      host.queue()
    }
  })
  listen('pointerup', (e) => {
    if (press?.input === e.pointerId) cancelPress()
    if (!drag || !e.isPrimary) return
    clearTimeout(hold)
    const { id, el, d, moved, x, y, value, sent } = drag
    drag = null
    if (moved || d) suppress = el
    if (d) {
      if (value != null && value !== sent) position(host, id, value)
      save(host)
      hide = setTimeout(
        () => {
          reset()
          host.queue()
        },
        host.$('.ls-palette') && value == null ? 3000 : 700,
      )
    } else if (
      !id &&
      host.lightSheet &&
      !host.lightSheet.current &&
      Math.abs(e.clientX - x) > 50 &&
      Math.abs(e.clientY - y) < 35
    ) {
      const { floors, floor } = host.lightSheet
      if (floors.length)
        lightAction(
          host,
          'floor',
          (floors.indexOf(floor) + (e.clientX < x ? 1 : -1) + floors.length) % floors.length,
        )
    }
  })
  listen('input', (e) => {
    const t = e.target
    if (!t.dataset?.lsrange) return
    host.lsDrag = true
    t.parentElement.style.setProperty('--v', t.value + '%')
    t.previousElementSibling.textContent = 'Position · ' + t.value + ' %'
  })
  listen('change', (e) => {
    const t = e.target
    if (!t.dataset?.lsrange) return
    host.lsDrag = false
    lightAction(host, 'pos', t.dataset.lsrange, t.value)
  })
}
