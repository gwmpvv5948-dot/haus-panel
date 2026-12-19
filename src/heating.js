// Room overview adapted from Heizungsmanager 0.3.35.
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  )
const num = (v, d = 1) =>
  Number.isFinite(v)
    ? v.toLocaleString('de-DE', { maximumFractionDigits: d })
    : '—'
const ok = (s) =>
  s && !['unknown', 'unavailable'].includes(s.state) && !s.attributes?.restored
const roomIcons = {
  wohnzimmer: 'sofa-outline',
  arbeitszimmer: 'desktop-classic',
  schlafzimmer: 'bed-outline',
  flur: 'door',
}
const roomIcon = (r, childRooms) =>
  (Object.hasOwn(childRooms || {}, r.roomId) && 'human-child') ||
  roomIcons[String(r.roomId || '').toLowerCase()] ||
  roomIcons[String(r.name || '').toLowerCase()] ||
  'home-outline'
export function powerWatts(state) {
  if (
    !state ||
    ['unknown', 'unavailable', ''].includes(state.state) ||
    String(state.state).trim() === ''
  )
    return null
  const scale = { W: 1, kW: 1000 }[state.attributes?.unit_of_measurement]
  const value = Number(state.state)
  return scale && Number.isFinite(value) && value >= 0 ? value * scale : null
}
const percent = (state) => {
  if (!ok(state) || String(state.state).trim() === '') return null
  const value = Number(state.state)
  return Number.isFinite(value) && value >= 0 && value <= 100 ? value : null
}
function underlying(state) {
  const list =
    state?.attributes?.vtherm_over_climate?.underlying_entities ||
    state?.attributes?.underlying_entities
  return Array.isArray(list)
    ? [
        ...new Set(
          list.filter(
            (id) => typeof id === 'string' && id.startsWith('climate.'),
          ),
        ),
      ]
    : []
}
export function equipmentStatus(states, config) {
  const tiles = []
  if (config.radiators) {
    const controller = states[config.radiators]
    const devices = underlying(controller)
    for (const id of devices.length ? devices : [config.radiators]) {
      const device = states[id]
      const base = id.slice('climate.'.length)
      const valveEntity = `number.${base}_valve_closing_degree`
      tiles.push({
        kind: 'radiator',
        id,
        name:
          device?.attributes?.friendly_name ||
          (devices.length ? 'Heizkörper' : 'Heizkörper-Regler'),
        available: ok(device),
        valveClosing: percent(states[valveEntity]),
      })
    }
  }
  if (config.heat_pump) {
    const controller = states[config.heat_pump]
    const id = underlying(controller)[0] || config.heat_pump
    const device = states[id]
    tiles.push({ kind: 'heat_pump', id, available: ok(device) })
  }
  const wallHeaterSwitch = 'switch.wandheitung'
  const wall = states[wallHeaterSwitch]
  if ((config.room_id ?? 'wohnzimmer') === 'wohnzimmer' && wall) {
    const valid = ok(wall) && !wall.attributes?.restored
    const power =
      states[config.wall_heater_power_sensor ?? 'sensor.wandheizung_power']
    tiles.push({
      kind: 'wall_heater',
      id: wallHeaterSwitch,
      name: 'Wandheizung',
      mode: valid ? (wall.state === 'on' ? 'Ein' : 'Aus') : 'Nicht verfügbar',
      watts: power?.attributes?.restored ? null : powerWatts(power),
    })
  }
  return tiles
}
export function roomOverview(states, now = Date.now()) {
  return Object.values(states)
    .filter(
      (s) =>
        s.attributes?.entry_id &&
        s.attributes?.config &&
        Array.isArray(s.attributes?.plan) &&
        s.attributes.config.room_id,
    )
    .map((s) => {
      const a = s.attributes,
        c = a.config,
        devices = equipmentStatus(states, c),
        age = (now - Date.parse(a.updated)) / 60000
      const offline =
        !ok(s) ||
        Boolean(a.error) ||
        !Number.isFinite(age) ||
        age > 2 ||
        !Number.isFinite(a.temperature) ||
        devices.some((d) => d.kind !== 'wall_heater' && !d.available) ||
        [c.radiators, c.heat_pump].filter(Boolean).some((id) => !ok(states[id]))
      const roomRadiators = devices.filter((d) => d.kind === 'radiator')
      const valve = states[c.radiators]?.attributes?.valve_open_percent
      const openings = radiatorOpenings(roomRadiators, states[c.radiators], valve)
      const powerState = states[c.power_sensor]
      const watts = ok(powerState) ? powerWatts(powerState) : null
      const pumpRunning =
        watts > 80 &&
        devices.some(
          (d) => d.kind === 'heat_pump' && states[d.id]?.state === 'heat',
        )
      const pumpHeating = devices.some(
        (d) =>
          d.kind === 'heat_pump' &&
          states[d.id]?.attributes?.hvac_action === 'heating',
      )
      const heating =
        pumpRunning ||
        devices.some(
          (d) => states[d.id]?.attributes?.hvac_action === 'heating',
        ) ||
        (ok(states[c.radiators]) &&
          states[c.radiators].state !== 'off' &&
          Number.isFinite(valve) &&
          valve > 0)
      const near =
        Number.isFinite(a.target) && Math.abs(a.temperature - a.target) <= 0.3
      const eco = [c.radiators, c.heat_pump].some((id) =>
        ['eco', 'away', 'frost'].includes(states[id]?.attributes?.preset_mode),
      )
      const strongHeating =
        (pumpRunning && watts > 1000) ||
        openings.some(({ value }) => value > 50) ||
        (ok(states[c.radiators]) &&
          states[c.radiators].state !== 'off' &&
          valve > 50)
      const status = offline
        ? 'Offline'
        : a.mode === 'Temperaturanzeige'
          ? 'Nur Temperatur'
          : a.window_unknown
            ? 'Kontakt unklar'
            : a.window_open
              ? 'Fenster/Tür offen'
              : strongHeating
                ? 'Heizt'
                : pumpRunning && (near || !pumpHeating)
                  ? 'Hält'
                  : heating &&
                      (pumpHeating ||
                        !near ||
                        !Number.isFinite(valve) ||
                        valve > 25)
                    ? 'Heizt'
                    : heating && near
                      ? 'Hält'
                      : eco || a.plan[0]?.phase === 'night'
                        ? 'Absenkung'
                        : 'Ruht'
      const rank = offline
        ? 0
        : a.window_unknown || a.window_open
          ? 1
          : status === 'Heizt'
            ? 2
            : 3
      const next = a.plan.find(
        (p) => Number.isFinite(p.target) && p.target !== a.target,
      )
      const context = offline
        ? 'Gerät oder Raumdaten fehlen / sind veraltet'
        : a.window_open
          ? a.status?.includes('Tür') || a.status?.includes('Fenster')
            ? a.reason
            : 'Tür/Fenster offen · Schutzregel aktiv'
          : next
            ? `ab ${new Date(next.time).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} → ${num(next.target)}°`
            : `${a.mode} · ${a.status || 'Kein nächster Zielwechsel'}`
      return {
        mode: a.mode,
        override: a.override,
        nextPhase: a.plan.find(
          (point) =>
            point.phase_key &&
            point.phase_key !== a.plan[0]?.phase_key &&
            Date.parse(point.time) > now,
        )?.time,
        updated: a.updated,
        config: c,
        id: a.entry_id,
        roomId: c.room_id,
        name: c.room_name || c.room_id,
        status,
        rank,
        heating: !offline && (heating || strongHeating),
        temp: offline ? null : a.temperature,
        target: a.target,
        outdoor: a.outdoor,
        context,
        history: Array.isArray(a.history) ? a.history : [],
        hasClimate: devices.some((d) => d.kind === 'heat_pump'),
        radiatorCount: roomRadiators.length,
        wallHeater: devices.find((d) => d.kind === 'wall_heater'),
        openings,
        powerId: c.power_sensor,
        energyId: c.pump_daily_energy_sensor,
        watts,
      }
    })
    .sort(
      (a, b) =>
        Math.min(a.rank, 2) - Math.min(b.rank, 2) ||
        (a.roomId === 'wohnzimmer' ? 0 : 1) -
          (b.roomId === 'wohnzimmer' ? 0 : 1) ||
        a.rank - b.rank ||
        a.name.localeCompare(b.name, 'de'),
    )
}
function spark(r, now) {
  const start = now - 6 * 3600000,
    points = r.history
      .map((p) => ({ t: p.timestamp * 1000, v: p.temperature }))
      .filter((p) => p.t >= start && p.t <= now),
    valid = points.filter((p) => Number.isFinite(p.v))
  if (valid.length < 2)
    return '<div class="spark-empty">Noch kein Temperaturverlauf</div>'
  const vals = [...valid.map((p) => p.v), r.target].filter(Number.isFinite),
    low = Math.min(...vals) - 0.3,
    high = Math.max(...vals) + 0.3,
    y = (v) => 65 - ((v - low) / (high - low)) * 55
  let path = '',
    last = null
  for (const p of points) {
    if (!Number.isFinite(p.v)) {
      last = null
      continue
    }
    path += `${last && p.t - last.t < 1200000 ? 'L' : 'M'}${(((p.t - start) / (now - start)) * 320).toFixed(1)},${y(p.v).toFixed(1)} `
    last = p
  }
  return `<svg viewBox="0 0 320 78" role="img" aria-label="Temperaturverlauf der letzten sechs Stunden; gestrichelt aktuelles Ziel">${Number.isFinite(r.target) ? `<path d="M0 ${y(r.target)}H320" class="goal"/>` : ''}<path d="${path}" class="trace"/></svg>`
}
function climateGauge(watts) {
  if (!Number.isFinite(watts)) return ''
  const angle = (Math.min(1500, Math.max(0, watts)) / 1500) * 180
  return `<svg class="room-climate-gauge" viewBox="0 0 16 12" aria-hidden="true"><path d="M2 9a6 6 0 0 1 12 0" fill="none" stroke="currentColor" stroke-opacity=".45"/><path d="M8 9H3" transform="rotate(${angle} 8 9)" stroke="currentColor" stroke-linecap="round"/></svg>${num(watts, 0)} W`
}
function radiatorOpenings(roomRadiators, controller, valve = controller?.attributes?.valve_open_percent) {
  return roomRadiators.flatMap((d) => {
    const opening =
      d.valveClosing === null
        ? roomRadiators.length === 1 && ok(controller)
          ? valve
          : null
        : 100 - d.valveClosing
    return d.available &&
      Number.isFinite(opening) &&
      opening >= 0 &&
      opening <= 100
      ? [{ name: d.name, value: opening }]
      : []
  })
}

export function monitorValves(monitored, controller) {
  for (const id of underlying(controller)) {
    monitored.add(id)
    monitored.add(`number.${id.slice('climate.'.length)}_valve_closing_degree`)
  }
}

export function roomValves(states, radiators) {
  const devices = equipmentStatus(states, { radiators }).filter(d => d.kind === 'radiator')
  return valveIndicators(radiatorOpenings(devices, states[radiators]))
}

function valveIndicators(openings) {
  return openings
    .map(
      ({ name, value }) =>
        `<span class="valve-opening" title="${esc(name)} · Öffnung laut Regler"><i class="${value > 0 ? 'valve-open' : ''}" aria-hidden="true" style="--opening:${value}%"></i>${num(value)} %</span>`,
    )
    .join('')
}
function quickControls(room, draft, now, zone, busy, error) {
  const override = room.override?.until * 1000 > now ? room.override : null
  const time = (value) =>
    new Intl.DateTimeFormat('de-DE', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: zone,
    }).format(value)
  const phase = Date.parse(room.nextPhase)
  const until =
    draft?.duration === 'schedule'
      ? phase
      : now + Number.parseInt(draft?.duration, 10) * 3600000
  const target = draft?.temperature ?? room.target
  return {
    target: `<div class="room-quick-target"><span>Ziel</span><button type="button" data-quick="minus" aria-label="Ziel um 0,5 Grad senken" ${busy || target <= 16 ? 'disabled' : ''}>−</button><b>${num(target)}°</b><button type="button" data-quick="plus" aria-label="Ziel um 0,5 Grad erhöhen" ${busy || target >= 24 ? 'disabled' : ''}>+</button></div>`,
    details: `${
      draft
        ? `<div class="room-quick-details"><div class="room-quick-options" aria-label="Dauer">${[
            ['1h', '1 h'],
            ['2h', '2 h'],
            ['4h', '4 h'],
            [
              'schedule',
              Number.isFinite(phase)
                ? 'bis ' + time(phase)
                : 'bis nächste Phase',
            ],
          ]
            .map(
              ([key, label]) =>
                `<button type="button" data-duration="${key}" aria-pressed="${draft.duration === key}" ${busy ? 'disabled' : ''}>${label}</button>`,
            )
            .join(
              '',
            )}</div><div class="room-quick-actions"><small>${num(target)}° bis ${Number.isFinite(until) ? time(until) : 'zur nächsten Phase'}, danach Plan</small><button type="button" data-quick="cancel" ${busy ? 'disabled' : ''}>Abbrechen</button><button type="button" class="quick-apply" data-quick="set" ${busy ? 'disabled' : ''}>Übernehmen</button></div></div>`
        : override
          ? `<div class="room-quick-active">${num(override.temperature)}° bis ${time(override.until * 1000)} <button type="button" data-quick="clear" aria-label="Manuelle Änderung beenden" ${busy ? 'disabled' : ''}>×</button></div>`
          : ''
    }${error ? `<p role="alert">${esc(error)}</p>` : ''}`,
  }
}

export function heatingHTML(host, now = Date.now()) {
  if (host.m.S.demo || !host.hass?.states) return ''
  const rooms = roomOverview(host.hass.states, now)
  if (!rooms.length) return ''
  const child = host.m.C?.child
  const own = child && host.m.C.rooms.find(r => r.id === child.own)
  if (child) rooms.sort((a,b) => Number(b.roomId === child.own) - Number(a.roomId === child.own))
  const zone = host.hass.config?.time_zone || 'Europe/Berlin'
  const quick = (host.heating ??= {
    drafts: new Map(),
    busy: new Set(),
    errors: new Map(),
  })
  quick.enabled = !child && host.hass.user?.is_admin && host.m.S.online !== false
  return `<div class="heat-grid">${rooms
    .map((r) => {
      const draft = quick.drafts?.get(r.id)
      const canEdit =
        quick.enabled &&
        r.rank !== 0 &&
        Number.isFinite(r.target) &&
        (r.config.heat_pump || r.config.radiators)
      let controls = canEdit
        ? quickControls(
            r,
            draft,
            now,
            zone,
            quick.busy?.has(r.id),
            quick.errors?.get(r.id),
          )
        : null
      if (own?.climate && r.roomId === own.id && r.config.radiators === own.climate &&
          child.allowed.has(own.climate) && host.m.S.online && r.rank !== 0 && !host.m.missing(own.climate)) {
        const id = own.climate
        const target = host.m.attr(id).temperature
        if (Number.isFinite(target)) controls = {
          target: `<div class="room-quick-target"><span>Soll</span><button data-action="minus:${id}" aria-label="Temperatur senken">−</button><b>${num(target)}°</b><button data-action="plus:${id}" aria-label="Temperatur erhöhen">+</button></div>`,
          details: '',
        }
      }
      const manual = r.override?.until * 1000 > now
      return `<article class="room-tile ${draft && controls ? 'quick-editing' : ''} ${r.rank === 0 ? 'offline' : r.rank === 1 ? 'warning' : r.status === 'Heizt' ? 'heating' : r.status === 'Absenkung' ? 'eco' : ''}" data-key="${esc(r.id)}" data-quick-room="${esc(r.id)}" data-quick-target="${esc(r.target)}"><header><h2><ha-icon class="room-name-icon" icon="mdi:${roomIcon(r, host.m.C?.childRooms)}" aria-hidden="true"></ha-icon>${esc(r.name)}</h2><span class="room-chip${manual ? ' manual' : r.status === 'Hält' ? ' holding' : ''}"><ha-icon icon="mdi:${r.rank === 0 ? 'alert-circle-outline' : r.rank === 1 ? 'window-open-variant' : r.status === 'Heizt' ? 'radiator' : 'thermometer'}"></ha-icon>${manual ? 'Manuell' : r.status}</span></header><div class="room-temp"><strong>${num(r.temp)}°</strong>${controls?.target ?? (r.mode === 'Temperaturanzeige' ? '<small>Nur Anzeige</small>' : Number.isFinite(r.target) ? `<span>Ziel ${num(r.target)}°</span>` : '')}</div>${spark(r, now)}${controls?.details ?? ''}<p>${esc(r.context)}</p><small class="room-equipment">${r.hasClimate ? `<span class="room-climate">Klima${climateGauge(r.watts)}</span>` : ''}${r.hasClimate && r.radiatorCount ? ' · ' : ''}${r.radiatorCount ? `<span>${r.radiatorCount} Heizkörper</span>` : ''}${valveIndicators(r.openings)}</small>${r.wallHeater ? `<small>Wandheizung · ${r.wallHeater.mode}${Number.isFinite(r.wallHeater.watts) ? ` · ${num(r.wallHeater.watts, 0)} W` : ''}</small>` : ''}</article>`
    })
    .join('')}</div>`
}
export async function changeRoomTarget(host, button) {
  const quick = host.heating
  if (host.m?.C?.child || !quick?.enabled || !host.hass.user?.is_admin || button.disabled) return
  const tile = button.closest('[data-quick-room]')
  const entry = tile.dataset.quickRoom,
    action = button.dataset.quick
  if (quick.busy.has(entry)) return
  const draft = quick.drafts.get(entry)
  quick.errors.delete(entry)
  if (action === 'plus' || action === 'minus') {
    const target = draft?.temperature ?? Number(tile.dataset.quickTarget)
    const temperature = Math.max(
      16,
      Math.min(24, Math.round(target * 2 + (action === 'plus' ? 1 : -1)) / 2),
    )
    quick.drafts.set(entry, {
      temperature,
      duration: draft?.duration ?? 'schedule',
    })
  } else if (button.dataset.duration && draft) {
    draft.duration = button.dataset.duration
  } else if (action === 'cancel') {
    quick.drafts.delete(entry)
  } else if ((action === 'set' && draft) || action === 'clear') {
    quick.busy.add(entry)
    host.queue()
    try {
      const args = action === 'set' ? draft : {}
      await host.hass.callWS({
        type: 'heizungsmanager/override',
        entry_id: entry,
        action,
        ...args,
      })
      quick.drafts.delete(entry)
    } catch (error) {
      quick.errors.set(entry, error?.message || 'Änderung fehlgeschlagen')
    } finally {
      quick.busy.delete(entry)
    }
  }
  host.queue()
}

export const heatingStyle = `
dialog.glass:has(.heat-header){
  position:fixed;inset:auto 0 0;margin:0 auto;width:min(100%,1140px);max-width:100%;
  max-height:92dvh;border-radius:38px 38px 0 0;background:#111;overflow:hidden;
  padding:9px clamp(12px,2vw,22px) 0;
}
dialog[open]:has(.heat-header){display:flex;flex-direction:column;animation:acRise .32s ease-out}
.heat-header{position:relative;padding:13px 10px 0;flex:none}
.heat-header:before{content:'';position:absolute;top:0;left:calc(50% - 20px);height:5px;width:40px;border-radius:8px;background:#fff7}
.heat-header+.detail-body{overflow-y:auto;overscroll-behavior:contain;margin-top:12px;padding-bottom:max(16px,env(safe-area-inset-bottom))}
@media(prefers-reduced-motion:reduce){dialog[open]:has(.heat-header){animation:none}}
.heat-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:16px;--primary-text-color:#e2e2e2;--secondary-text-color:#999;--ha-card-background:#1d1d1d;--divider-color:#393939}
.heat-grid .room-tile>small{display:block;color:var(--secondary-text-color);font-size:13px}
.heat-grid .room-tile>.room-equipment{display:flex}
.heat-grid .room-quick-target{font-size:14px}
.heat-grid .room-quick-details button{padding:5px 8px}
.room-tile>.room-equipment{display:flex;align-items:center;flex-wrap:wrap;gap:6px}

.room-climate{display:inline-flex;align-items:center;gap:4px;white-space:nowrap}

.room-tile .room-climate-gauge{width:16px;height:12px;flex:none}

.valve-opening{display:inline-flex;align-items:center;gap:4px;white-space:nowrap}

.valve-opening .valve-open{color:#ef8d45}

.valve-opening i{width:1em;height:1em;border:1px solid currentColor;border-radius:50%;box-sizing:border-box;background:conic-gradient(currentColor var(--opening),transparent 0)}

.room-tile{--tone:var(--secondary-text-color);text-align:left;color:var(--primary-text-color);background:var(--ha-card-background,var(--card-background-color));border:1px solid var(--divider-color);border-radius:20px;padding:clamp(12px,2vw,20px);min-width:0;font:inherit}
.room-tile:hover{border-color:var(--primary-color)}
.room-tile header{display:flex;align-items:center;gap:8px;justify-content:space-between;flex-wrap:wrap}
.room-tile h2{margin:0;font-size:18px;display:flex;align-items:center;gap:8px}
.room-name-icon{--mdc-icon-size:22px;color:var(--secondary-text-color);flex:none}
.room-chip{display:flex;align-items:center;gap:5px;color:var(--tone);background:color-mix(in srgb,var(--tone) 12%,transparent);padding:4px 9px;border-radius:20px;font-size:12px}
.room-chip.holding{--tone:#d9a477}
.room-chip ha-icon{--mdc-icon-size:15px}
.room-temp{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin:18px 0 10px}
.room-temp strong{font-size:38px}
.room-temp span{font-size:14px}
.room-temp small{color:var(--secondary-text-color)}
.room-tile svg{width:100%;height:85px;display:block}
.goal{fill:none;stroke:var(--secondary-text-color);stroke-dasharray:4 4;stroke-width:1.5}
.trace{fill:none;stroke:var(--tone);stroke-width:3}
.room-tile p{font-size:14px;line-height:1.5;margin:12px 0 4px}
.room-tile.heating{--tone:#ef8d45}
.room-tile.warning{--tone:#e4ac38}
.room-tile.offline{--tone:#e67474}
.room-tile.offline .room-temp strong{color:var(--secondary-text-color)}
.room-tile.eco{--tone:#7eabdc}
.spark-empty{height:85px;display:flex;align-items:center;font-size:12px;color:var(--secondary-text-color)}

.room-tile{position:relative}


.room-quick-target,.room-quick-details,.room-quick-active{position:relative}

.room-quick-target,.room-quick-options,.room-quick-actions{display:flex;align-items:center;flex-wrap:wrap;gap:6px}

.room-quick-target button,.room-quick-details button,.room-quick-active button{border:1px solid var(--divider-color);border-radius:10px;background:transparent;color:inherit;min-height:36px;min-width:36px;font:inherit;cursor:pointer}

.room-quick-target button{border-radius:50%}

.room-quick-details{border-top:1px solid var(--divider-color);padding-top:8px;margin-top:8px}

.room-quick-actions{margin-top:6px}

.room-quick-actions small{margin-right:auto}

.room-tile.quick-editing{border-color:#4189db}

.quick-editing .room-quick-target b,.room-chip.manual,.room-quick-active{color:#65a9f1}

.room-quick-details button[aria-pressed=true],.room-quick-details .quick-apply{background:#2468ae;color:white}

.room-tile button:disabled{opacity:.5;cursor:default}

@media(pointer:coarse){.room-quick-target button,.room-quick-details button,.room-quick-active button{min-height:44px;min-width:44px}
}

`
