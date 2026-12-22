import { partyActive } from './home-status.js'
import { icon } from './ui.js'

const valid = (domain, id) =>
  typeof id === 'string' && id.startsWith(domain + '.') && /^[a-z_]+\.[a-z0-9_]+$/.test(id)
const ids = (value) =>
  Array.isArray(value) ? [...new Set(value.filter((id) => valid('alert', id)))] : []

// Read only the mappings. All alert rules, notifications and HAUS-OPS settings remain owned by HAUS-OPS.
export async function readOps(hass, onProfile) {
  const yaml = hass.panels?.['haus-ops']?.config
  const loadAir = async () => {
    try {
      const response = await fetch('/haus_ops_static/air-quality-config.json', {
        signal: AbortSignal.timeout(4000),
      })
      if (response.ok) return await response.json()
    } catch { /* Optional configuration */ }
  }
  const pendingAir = yaml && loadAir()
  let saved
  try {
    saved = (await hass.callWS({ type: 'frontend/get_system_data', key: 'haus_ops.entities' }))?.value
  } catch {
    /* HA versions without system data can still use YAML or explicit selectors. */
  }
  const ops = saved || yaml || {}
  onProfile?.(ops)
  let air
  if (yaml || saved?.air_quality) {
    air = await (pendingAir || loadAir())
    const a = yaml?.air_quality,
      b = saved?.air_quality
    air = { ...air, ...a, ...b, thresholds: { ...air?.thresholds, ...a?.thresholds, ...b?.thresholds } }
  }
  return { profile: ops, overview: ops.overview, yellow: ops.yellow_alerts, air }
}

export function alarmConfig(states, options, ops = {}) {
  const pick = (domain, ...values) => values.find((id) => valid(domain, id))
  const level = pick('sensor', options.ops_level, ops.overview?.alarm, 'sensor.alarmstufe')
  const helper = pick(
    'input_boolean',
    options.ops_ack,
    ops.overview?.acknowledged,
    'input_boolean.alarm_quittiert',
  )
  const yellow = ids(options.ops_yellow).length
    ? ids(options.ops_yellow)
    : ids([...ids(ops.yellow), ...Object.keys(states).filter((id) => id.endsWith('_gelb'))])
  return {
    level,
    helper,
    yellow,
    required: !!(options.ops_level || ops.overview?.alarm || states[level]),
  }
}

const airAlert = 'alert.haus_ops_luftqualitaet_gelb'

// Both a central alert and its delayed local fallback produce a yellow card.
// Acknowledgement silences the alert while the underlying warning remains.
export function yellowAirWarning(row) {
  return row.severity === 'yellow' && !row.disabled && (row.id === airAlert || row.id === 'air')
}

const airDelay = 30 * 60 * 1000

// Local fallback for installations without the shared HAUS-OPS air alert.
// Index > 200 corresponds to the fifth breakpoint of the six configured limits.
export function airBindings(config, states, areas, deviceArea, registry) {
  if (!config?.thresholds) return []
  const normalize = (s) => String(s).trim().toLowerCase()
  const rooms = (config.rooms || []).filter((r) => r?.name)
  const ref = rooms.find((r) => r.name === config.referenceRoom)
  const bindings = []
  for (const [key, device] of Object.entries({
    co2: 'carbon_dioxide',
    pm25: 'pm25',
    pm10: 'pm10',
    voc: 'voc_index',
  })) {
    const limits = config.thresholds[key]
    if (
      !Array.isArray(limits) ||
      limits.length !== 6 ||
      !limits.every((v, i) => Number.isFinite(v) && (!i || v > limits[i - 1]))
    )
      continue
    const add = (room, source) => {
      const sensors = source.filter((id) => valid('sensor', id) && id !== config.outdoor)
      if (sensors.length) bindings.push({ room, key, sensors, limit: limits[4], max: limits[5] })
    }
    if (!ref) add('', [config.indoor?.[key]])
    for (const room of ref ? [ref] : rooms) {
      const bound = config.roomSensors?.[room.name]?.[key] ?? room[key]
      if (bound) {
        add(room.name, [bound])
        continue
      }
      const aliases = (room.areas || [room.name]).map(normalize)
      const group = areas.filter((a) => aliases.includes(normalize(a.name))).map((a) => a.area_id)
      add(
        room.name,
        registry
          .filter((e) => group.includes(e.area_id || deviceArea.get(e.device_id)?.area_id))
          .map((e) => e.entity_id)
          .filter((id) => {
            const a = states[id]?.attributes || {}
            const unit = normalize(a.unit_of_measurement || '')
              .replace('μ', 'µ')
              .replace('m3', 'm³')
            if (key === 'voc') return id.includes('voc_index') && ['', 'index'].includes(unit)
            return (
              (a.device_class === device || id.split(/[._]/).includes(key)) &&
              unit === (key === 'co2' ? 'ppm' : 'µg/m³')
            )
          }),
      )
    }
  }
  return bindings
}

export function redOpsAlarm(m) {
  if (partyActive(m.C, m.S)) return null
  const id = m.C.ops?.level
  return id && m.S.entities[id]?.state?.toLowerCase() === 'rot' ? id : null
}

export function alarmMonitor(m, host) {
  const { C, S, esc } = m
  const cfg = C.ops
  const memory = new Map()
  let airDue = null
  let sequence = 0,
    previous = '',
    nextReminder = 0,
    timeout
  const lang = (de, en) => (S.lang?.startsWith('de') || !S.lang ? de : en)
  function list(now = Date.now()) {
    if (!cfg || partyActive(C, S)) return []
    const live = S.entities,
      level = live[cfg.level],
      helper = live[cfg.helper]
    const rows = []
    function add(
      id,
      severity,
      title,
      causes = [],
      ack = false,
      local = false,
      stamp = live[id]?.last_changed,
      disabled = false,
    ) {
      const key = id + '|' + severity
      let record = memory.get(key)
      if (!record || record.stamp !== stamp) {
        record = { stamp, token: ++sequence, until: 0 }
        memory.set(key, record)
      }
      const acknowledged = ack || !!record.ack
      const muted = !acknowledged && record.until > now
      const pending = !!S.draft[severity === 'red' ? cfg.helper : id]
      rows.push({
        id,
        key,
        severity,
        title,
        causes,
        local,
        disabled,
        acknowledged,
        muted,
        pending,
        record,
        fresh: !disabled && !acknowledged && !muted && !pending,
        minutes: Math.ceil((record.until - now) / 60000),
      })
    }
    const status = level?.state?.toLowerCase()
    const causes = level?.attributes?.ursachen
    const reasons = Array.isArray(causes) ? causes.map(String) : causes ? [String(causes)] : []
    if (redOpsAlarm(m)) {
      add(cfg.level, 'red', lang('Roter Alarm', 'Red alert'), reasons, helper?.state === 'on', !helper)
    } else if (status === 'gelb' && !cfg.yellow.length) {
      add(cfg.level, 'yellow', lang('Gelbe Warnung', 'Yellow warning'), reasons, false, true)
    } else if (cfg.required && (!status || ['unknown', 'unavailable'].includes(status))) {
      add(
        cfg.level,
        'unavailable',
        lang('Alarmstufe nicht verfügbar', 'Alert level unavailable'),
        [cfg.level],
        false,
        false,
        undefined,
        true,
      )
    }
    // A configured Home Assistant alert owns the air episode on all clients.
    // Avoid also generating a second, locally acknowledged warning for it.
    const centralAir = cfg.yellow.find(id => id === airAlert)
    for (const id of cfg.yellow) {
      const v = live[id]
      if (!['on', 'off'].includes(v?.state)) continue
      add(id, 'yellow', v.attributes?.friendly_name || id, [], v.state === 'off')
    }
    let peak = 0,
      source
    for (const binding of cfg.air || []) {
      const id = binding.sensors.find((k) => Number.isFinite(Number(live[k]?.state)))
      if (!id) continue
      const score = (Number(live[id].state) - binding.limit) / (binding.max - binding.limit)
      if (score > peak || (!source && binding.key === 'co2' && score === 0)) {
        peak = score
        source = { id, room: binding.room }
      }
    }
    // The shared sensor already applies delay_on. Only time the local fallback.
    if (!source || ['on', 'off', 'idle'].includes(live[centralAir]?.state)) airDue = null
    else airDue ??= now + airDelay
    if (airDue !== null && now >= airDue) {
      const v = live[source.id]
      add(
        'air',
        'yellow',
        lang('Kritische Luftqualität', 'Critical air quality'),
        [
          [
            source.room,
            v.attributes?.friendly_name || source.id,
            v.state,
            v.attributes?.unit_of_measurement,
          ]
            .filter(Boolean)
            .join(' · '),
        ],
        false,
        true,
        'air',
      )
    }
    for (const key of memory.keys()) if (!rows.some((row) => row.key === key)) memory.delete(key)
    return rows
  }
  function card(row) {
    const { severity, title, causes, local, acknowledged, muted, pending, record, disabled } = row
    const en = lang(false, true)
    const status = disabled
      ? 'Offline'
      : pending
        ? lang('Warte auf Bestätigung', 'Awaiting confirmation')
        : acknowledged
          ? severity === 'yellow' && !local
            ? lang('Überall quittiert', 'Acknowledged everywhere')
            : lang('Quittiert', 'Acknowledged')
          : muted
            ? lang('Stumm', 'Muted') + ' · ' + row.minutes + ' min'
            : lang('Neu', 'New')
    const ackAllowed =
      local || severity === 'red' || S.entities[row.id]?.attributes?.can_acknowledge !== false
    const buttons =
      disabled || acknowledged || pending
        ? ''
        : `<div class="ops-actions">
      ${ackAllowed ? `<button data-ack="${record.token}" aria-label="${en ? 'Hold to acknowledge' : 'Zum Quittieren halten'} · 1,2 s" ${S.online ? '' : 'disabled'}>${lang('Quittieren', 'Acknowledge')} · ${en ? '1.2' : '1,2'} s</button>` : ''}
      <button data-action="mute:${record.token}">${muted ? lang('Ton an', 'Unmute') : lang('Stumm 30 min', 'Mute 30 min')}</button></div>`
    return `<article class="glass ops ${severity} ${row.fresh ? 'new' : ''}" data-key="ops-${record.token}" data-hut-action="${row.id === 'air' ? 'luft' : 'info:' + esc(row.id)}">
      <div class="ops-label">${icon('alert', 17)} HAUS-OPS · ${severity === 'red' ? lang('Rot', 'Red') : severity === 'yellow' ? lang('Gelb', 'Yellow') : 'Status'}<span>${status}</span></div>
      ${row.id === 'air' || /luftqualität|luft verbraucht|schlechte luft|co₂|co2/i.test(title) ? '<button data-action="luft"><b>' + esc(title) + ' ›</b></button>' : '<b>' + esc(title) + '</b>'}${causes.length ? '<small>' + causes.map(esc).join('<br>') + '</small>' : ''}${buttons}
      ${local && !disabled ? '<small>' + lang('Quittierung nur in diesem Panel', 'Acknowledgement on this panel only') + '</small>' : ''}
    </article>`
  }
  function command(token, ack) {
    const row = list().find((r) => r.record.token === Number(token))
    if (!row || row.acknowledged || row.pending || row.disabled) return
    if (!ack) {
      row.record.until = row.muted ? 0 : Date.now() + 1800000
      host.toast(
        row.muted
          ? lang('Stummschaltung aufgehoben', 'Unmuted')
          : lang('Hier 30 Minuten stumm', 'Muted here for 30 minutes'),
      )
      host.queue()
      return
    }
    if (!S.online) return
    if (row.local) {
      row.record.ack = true
      host.haptic('success')
      host.queue()
    } else if (row.severity === 'red') {
      if (liveUnavailable(cfg.helper)) {
        host.toast(lang('Quittier-Helfer nicht verfügbar', 'Acknowledgement helper unavailable'))
        return
      }
      host.ops.act(cfg.helper, 'turn_on', {}, 'on')
    } else if (S.entities[row.id]?.attributes?.can_acknowledge !== false)
      host.ops.act(row.id, 'turn_off', {}, 'off')
  }
  function liveUnavailable(id) {
    return !['on', 'off'].includes(S.entities[id]?.state)
  }
  function remind(rows) {
    clearTimeout(timeout)
    const now = Date.now(),
      red = rows.some((r) => r.severity === 'red')
    const active = rows.filter((r) => r.fresh && (!red || r.severity === 'red'))
    const key = active.map((r) => r.record.token).join(',')
    if (S.online && key && (previous !== key || now >= nextReminder)) {
      host.haptic('warning')
      host.beep(red)
      nextReminder = now + (red ? 30000 : 60000)
    }
    previous = key
    const deadlines = rows.filter((r) => r.muted).map((r) => r.record.until)
    if (airDue !== null && airDue > now) deadlines.push(airDue)
    if (key && S.online) deadlines.push(nextReminder)
    if (deadlines.length)
      timeout = setTimeout(() => host.queue(), Math.max(1, Math.min(...deadlines) - now))
  }
  return { list, card, command, remind, dispose: () => clearTimeout(timeout) }
}
