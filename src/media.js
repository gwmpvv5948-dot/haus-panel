import { startStage } from './speaker-start.js'
export const clamp = (v, max = 100) => Math.min(max, Math.max(0, v))
export const limit = (m, id) => {
  const n = m.C.volumeLimits?.[id] ?? m.C.media_options?.max_volume
  return Number.isFinite(n) ? clamp(Math.round(n)) : 60
}
export const steps = (m) => {
  const values = m.C.media_options?.timer_steps
  const valid = Array.isArray(values)
    ? values.filter((v) => Number.isInteger(v) && v > 0 && v <= 1440)
    : []
  return valid.length ? [...new Set(valid)].slice(0, 8) : [15, 30, 45, 60, 90]
}
export const needsPower = (m,id) => !!startStage(m,id) || (!!m.C.players?.[id]?.wakeActivity && (m.missing(id) || m.state(id)==='off'))
export const speakers = (m) => Object.keys(m.C.players || {}).filter((id) => !m.C.players[id].onlineOnly || !m.missing(id))
export function players(rooms, registry, states, order, onlineOnly = {}, activities = {}) {
  const available = rooms.flatMap((r) => r.extras).filter((id) => id.startsWith('media_player.'))
  const result = {}
  for (const id of new Set([...(order?.length ? order : available), ...Object.keys(onlineOnly)])) {
    const entry = registry.find((e) => e.entity_id === id)
    if (!entry || entry.hidden_by || entry.disabled_by) continue
    const extra = entry.platform === 'sonos' && id.startsWith('media_player.') && typeof onlineOnly[id] === 'string'
    if (!extra && !available.includes(id)) continue
    const sonos = entry.platform === 'sonos'
    const settings = {}
    if (sonos && entry.device_id)
      for (const e of registry) {
        if (
          e.platform !== 'sonos' ||
          e.device_id !== entry.device_id ||
          e.disabled_by ||
          e.hidden_by ||
          !states[e.entity_id]
        )
          continue
        const key = e.translation_key || e.entity_id
        for (const [name, re] of Object.entries({
          Bässe: /bass|bässe/,
          Höhen: /treble|höhen/,
          Loudness: /loudness/,
          Nachtmodus: /night_sound|night_mode|nachtmodus/,
          Sprachverbesserung: /speech_enhance|speech_improvement|sprachverbesserung/,
        })) {
          if (
            e.entity_id.startsWith(['Bässe', 'Höhen'].includes(name) ? 'number.' : 'switch.') &&
            re.test(key)
          )
            settings[name] = e.entity_id
        }
      }
    result[id] = {
      sonos,
      settings,
      ...(extra ? typeof activities[id] === 'string' && activities[id].trim() ? { wakeActivity:activities[id] } : { onlineOnly:true } : {}),
      name: extra ? onlineOnly[id] : rooms.find((r) => r.extras.includes(id))?.name || states[id]?.attributes.friendly_name,
    }
  }
  return result
}
export function content(a, state) {
  const raw = String(a.media_title || '')
  const [station, ...rest] = raw.split(/\s+[•·-]\s+/)
  const kind = /^(tv|line[ -]?in)$/i.test(a.source)
    ? 'tv'
    : ['idle', 'off'].includes(state)
      ? 'idle'
      : a.media_duration > 0
        ? 'music'
        : a.media_channel ||
            /^(channel|radio)$/.test(a.media_content_type) ||
            /tunein|radio/i.test(a.source)
          ? 'radio'
          : 'music'
  return {
    kind,
    station: rest.length ? station : a.media_channel || station || a.source || 'Radio',
    title:
      rest.length && kind === 'radio' ? rest.join(' · ') : raw || a.media_channel || a.source || 'Musik',
  }
}
export function position(a, playing, now = Date.now()) {
  const from = Date.parse(a.media_position_updated_at)
  return clamp(
    Math.floor(
      (a.media_position || 0) + (playing && Number.isFinite(from) ? Math.max(0, now - from) / 1000 : 0),
    ),
    a.media_duration,
  )
}
export function group(m, id) {
  if (m.missing(id) || startStage(m,id)) return [id]
  const ids = m.attr(id).group_members
  return Array.isArray(ids) && ids.includes(id)
    ? [...new Set(ids.filter((k) => k === id || (!startStage(m,k) && m.C.players?.[k] && (!m.C.players[k].onlineOnly || !m.missing(k)))))]
    : [id]
}
export const room = (m, id) => m.C.players?.[id]?.name || m.attr(id).friendly_name || 'Lautsprecher'
export const levels = (m, ids) =>
  ids
    .filter(
      (k) =>
        !m.missing(k) && Number.isFinite(m.attr(k).volume_level) && m.attr(k).supported_features & 4,
    )
    .map((k) => [k, m.S?.volumeTargets?.get(k)?.value ?? Math.round(m.attr(k).volume_level * 100)])
export const average = (rows) => Math.floor(rows.reduce((n, [, v]) => n + v, 0) / rows.length) || 0
export const shift = (rows, value, max) =>
  rows.map(([k, v]) => [k, clamp(v + value - average(rows), typeof max === 'function' ? max(k) : max)])
export function trackKey(a) {
  return JSON.stringify([
    a.entity_picture,
    a.media_content_id,
    a.media_channel,
    a.media_title,
    a.media_album_name,
    a.media_artist,
  ])
}
export function palette(seed, pixels = []) {
  const bins = new Map()
  for (let i = 0; i < pixels.length; i += 4) {
    const [r, g, b, a] = pixels.slice(i, i + 4)
    if (a < 160 || Math.max(r, g, b) < 90 || Math.max(r, g, b) - Math.min(r, g, b) < 35) continue
    const key = [r, g, b].map((x) => x >> 5).join()
    const bin = bins.get(key) || { n: 0, r, g, b }
    bin.n++
    bins.set(key, bin)
  }
  const hash = Array.from(seed).reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 0) % 360
  const ordered = [...bins.values()].sort((a, b) => b.n - a.n)
  const first = ordered[0]
  const second =
    ordered.find((x) => Math.hypot(x.r - first.r, x.g - first.g, x.b - first.b) > 135) || first
  return [first, second].map((x, i) =>
    x ? 'rgb(' + [x.r, x.g, x.b].join(',') + ')' : 'hsl(' + (hash + 71 - i * 53) + ' 66% 46%)',
  )
}
export function demoPlayers(C, put) {
  const ids = ['kueche', 'esszimmer', 'wohnzimmer', 'bad'].map((s) => 'media_player.sonos_' + s)
  C.players = {}
  C.media_options = {
    ...C.media_options,
    favorites: ['radioeins', 'DLF', 'FluxFM', 'Morgen-Mix', 'Jazz-Abend'].map((source, i) => ({
      title: source,
      source,
      media_class: i > 2 ? 'playlist' : 'radio',
    })),
  }
  ids.forEach((id, i) => {
    const settings = {}
    if (!i)
      for (const [name, k, v] of [
        ['Bässe', 'number.bass', 2],
        ['Höhen', 'number.treble', 0],
        ['Loudness', 'switch.loudness', 'on'],
      ]) {
        settings[name] = k
        put(k, v)
      }
    C.players[id] = { name: ['Küche', 'Esszimmer', 'Wohnzimmer', 'Bad'][i], sonos: true, settings }
    put(id, ['paused', 'paused', 'playing', 'idle'][i], {
      supported_features: 1048575,
      volume_level: [0.14, 0.09, 0.24, 0][i],
      group_members: i < 2 ? ids.slice(0, 2) : [id],
      source_list: ['radioeins', 'DLF', 'FluxFM', 'Morgen-Mix', 'Jazz-Abend'],
      ...(i < 2
        ? {
            media_title: 'radioeins • radioeins ab vier',
            source: 'radioeins',
            media_channel: 'radioeins',
          }
        : i === 2
          ? {
              media_title: 'Golden Hour Drive',
              media_artist: 'Nordlicht Kollektiv',
              media_album_name: 'Weite',
              media_duration: 238,
              media_position: 102,
              media_position_updated_at: new Date().toISOString(),
              source: 'Spotify',
              entity_picture:
                'data:image/svg+xml,' +
                encodeURIComponent(
                  '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><radialGradient id="a" cx=".28" cy=".29" r=".85"><stop stop-color="#ffe493"/><stop offset=".44" stop-color="#f99242"/><stop offset=".76" stop-color="#d84877"/><stop offset="1" stop-color="#42255f"/></radialGradient><path fill="url(#a)" d="M0 0h240v240H0z"/><g stroke="#fff" opacity=".45" fill="none" stroke-width="2"><circle cx="120" cy="152" r="70"/><circle cx="120" cy="152" r="46"/></g><path fill="#181439" opacity=".64" d="M0 192Q60 160 120 186T240 174V240H0"/></svg>',
                ),
            }
          : {}),
    })
  })
}
