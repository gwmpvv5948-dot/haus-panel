// Home-specific settings are optional and stay on the HA host.
export async function household() {
  try {
    const response = await fetch('/local/haus-panel-profile.json', {
      cache: 'no-store',
      signal: AbortSignal.timeout(3000),
    })
    if (response.ok) return await response.json()
  } catch {}
  return {}
}
export function configureHousehold(c, local) {
  c.childRooms = local?.childRooms || {}
  c.roomAliases = local?.roomAliases
  c.lighting = local?.lighting
  // Preserve indexes. Both clients and the HA queue helper use this exact order.
  c.queuePlayers = Array.isArray(local?.queuePlayers) &&
    local.queuePlayers.every(id => /^media_player\.[a-z0-9_]+$/.test(id)) ? local.queuePlayers : []
  const seconds = local?.gateOpenSeconds
  if (c.gate && Number.isFinite(seconds) && seconds >= 3 && seconds <= 60) c.gate.openSeconds = seconds
  const valid = (id, domain) =>
    typeof id === 'string' && id.startsWith(domain + '.') && /^[a-z_]+\.[a-z0-9_]+$/.test(id)
  for (const [id, area] of Object.entries(local?.areas || {})) {
    if (!valid(id, 'light')) continue
    const target = c.rooms.find((room) => room.id === area)
    if (!target) continue
    for (const room of c.rooms) {
      if (room !== target) room.lights = room.lights.filter((key) => key !== id)
      room.extras = room.extras.filter((key) => key !== id)
    }
    if (!target.lights.includes(id)) target.lights.push(id)
  }
  for (const r of c.rooms) {
    const sensors = local?.roomSensors?.[r.id]
    for (const key of ['temp', 'humidity', 'co2']) {
      const id = sensors?.[key] ?? (key === 'temp' ? local?.temperatures?.[r.id] : null)
      if (!valid(id, 'sensor')) continue
      r[key] = id
      if (sensors?.[key]) (c.airSources ??= {})[id] = r.name
      if (key === 'temp') {
        c.roomTemperatureOverrides ??= []
        if (!c.roomTemperatureOverrides.includes(r.id)) c.roomTemperatureOverrides.push(r.id)
      }
    }
  }
  if (Array.isArray(local?.sonosFavorites))
    c.sonosFavorites = local.sonosFavorites.filter(t => typeof t?.title === 'string' &&
      t.media_content_type === 'favorite_item_id' && /^FV:\d+\/\d+$/.test(t.media_content_id))
  const speakers = local?.speakers
  if (
    Array.isArray(speakers) &&
    speakers.length === 2 &&
    new Set(speakers).size === 2 &&
    speakers.every((id) => valid(id, 'media_player')) &&
    /^(input_button|script)\.[a-z0-9_]+$/.test(c.radioShortcut)
  ) {
    c.radioGroup = speakers
    if (/^FV:\d+\/\d+$/.test(local.favorite)) c.stationFavorite = local.favorite
    for (const id of speakers) {
      const room = c.rooms.find((r) => r.id === local.areas?.[id])
      if (room && !room.extras.includes(id)) room.extras.push(id)
    }
  }
  c.extendForecast = local?.extendForecast === true
}
export function firstRoom(rooms, first) {
  const key = (s) =>
    String(s || '')
      .trim()
      .toLowerCase()
  const personal = rooms.find((r) => key(first) && [key(r.id), key(r.name)].includes(key(first)))
  return personal || rooms.find((r) => key(r.name) === 'wohnzimmer') || rooms[0]
}
export function volumes(m, id, n) {
  const group = m.C.radioGroup
  if (!group?.includes(id)) return [[id, n]]
  const delta = n - m.level(id)
  return group.map((k) => [k, Math.min(100, Math.max(0, m.level(k) + delta))])
}
export async function radio(host, force = false) {
  const { C, S, state } = host.m
  const leader = C.radioGroup?.[0],
    shortcut = C.radioShortcut
  if (!S.online || !leader || !shortcut || S.startRadio) return
  if (!force && state(leader) === 'playing') return host.ops.toggle(leader)
  S.startRadio = true
  host.queue()
  try {
    if (S.demo) return
    if (C.stationFavorite) {
      const pair = C.radioGroup
      if (pair.some((k) => host.m.missing(k)))
        return host.toast('Küche oder Esszimmer nicht erreichbar')
      const call = (service, data) => host.hass.callService('media_player', service, data)
      const members = host.m.attr(leader).group_members || []
      if (members.some((k) => !pair.includes(k)) || (members.length && members[0] !== leader))
        await call('unjoin', { entity_id: leader })
      await call('volume_set', { entity_id: pair, volume_level: 0.08 })
      if (members.length !== 2 || members[0] !== leader || !members.includes(pair[1]))
        await call('join', { entity_id: leader, group_members: [pair[1]] })
      await call('play_media', {
        entity_id: leader,
        media_content_id: C.stationFavorite,
        media_content_type: 'favorite_item_id',
      })
    } else
      await host.hass.callService(
        shortcut.split('.')[0],
        shortcut.startsWith('input_button.') ? 'press' : 'turn_on',
        { entity_id: shortcut },
      )
  } catch {
    host.toast('Radio konnte nicht gestartet werden')
  } finally {
    S.startRadio = false
    host.queue()
  }
}
