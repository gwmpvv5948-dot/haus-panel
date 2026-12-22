import {taskHelpers} from './hut-finished.js'
// Hüttchen UI policy. HA permissions outside this panel remain independent.
export function childRoom(hass, rooms = {}) {
  const user = hass.user
  const person = user?.id && Object.entries(hass.states).find(([id, state]) =>
    id.startsWith('person.') && state.attributes?.user_id === user.id)
  for (const name of [person?.[0]?.slice(7), person?.[1]?.attributes?.friendly_name, user?.name]) {
    const first = name?.trim().toLowerCase().split(/[ _-]/)[0]
    if (first && Object.hasOwn(rooms, first)) return first
  }
}

export function restrictRooms(c, hass, areas, devices, registry) {
  const own = childRoom(hass, c.childRooms)
  if (!own) return c
  const rooms = new Set(areas.filter(a => a.area_id === own ||
    (a.floor_id === 'erdgeschoss' && !/garage/i.test(a.area_id + ' ' + a.name))).map(a => a.area_id))
  const byDevice = new Map(devices.map(d => [d.id, d.area_id]))
  const entries = new Map(registry.map(e => [e.entity_id, e]))
  // Require both the verified valve controller and its current HA room.
  const thermostat = c.childRooms[own]
  const allowed = new Set()
  function safe(id, seen = new Set()) {
    const e = entries.get(id)
    const a = hass.states[id]?.attributes
    if (id?.startsWith('climate.'))
      return id === thermostat && !!a && e?.platform === 'versatile_thermostat' &&
        !e.disabled_by && (e.area_id || byDevice.get(e.device_id)) === own
    if (!e || !a || seen.has(id) || !rooms.has(e.area_id || byDevice.get(e.device_id))) return false
    if (!/^(light|switch|cover|climate|fan)\./.test(id) || e.entity_category || e.disabled_by ||
        [c.gate?.cover, c.gate?.relay].includes(id) ||
        /garage|sonos|music|musik|speaker|audio|child_lock|remotezugriff/i.test([id,e.platform,a.friendly_name,a.device_class].join(' '))) return false
    if (a.entity_id || e.platform === 'group' || a.is_hue_group) {
      const members = a.entity_id
      return Array.isArray(members) && members.length > 0 &&
        members.every(member => safe(member, new Set([...seen, id])))
    }
    return true
  }
  const include = id => {
    if (!safe(id)) return false
    allowed.add(id)
    return true
  }
  c.rooms = c.rooms.filter(r => rooms.has(r.id)).map(r => ({
    ...r, lights: r.lights.filter(include), extras: r.extras.filter(id => !id.startsWith('climate.') && include(id)),
    cover: include(r.cover) ? r.cover : null, climate: r.id === own && include(thermostat) ? thermostat : null,
  })).sort((a,b) => Number(b.id === own) - Number(a.id === own))
  const speakers = Object.keys(c.players || {}).filter(id => c.players[id].sonos && c.players[id].music)
  const music = new Set(speakers.map(id => c.players[id].music.entity))
  return Object.assign(c, {child: {own, allowed, queuePlayers: c.queuePlayers, ops: c.ops, speakers, music, profile: () => c.account?.id === hass.user?.id && c.account?.username}, scenes: {}, ac: {}, hall: null,
    radioGroup: [], radioShortcut: null, lightRooms: null, vent: null})
}

const services = {
  light: ['toggle','turn_on','turn_off'],
  switch: ['toggle','turn_on','turn_off'],
  fan: ['toggle','turn_on','turn_off','set_percentage'],
  climate: ['set_temperature'],
  cover: ['open_cover','close_cover','stop_cover','set_cover_position'],
}
export function childHass(hass, child) {
  if (!child) return hass
  return {
    ...hass,
    async callService(domain, service, data, target) {
      const id = data?.entity_id
      if (target == null && child.music?.has(id) && domain === 'music_assistant' &&
          service === 'play_media' && data.username && data.username === child.profile() && ['next','replace','add'].includes(data.enqueue))
        return hass.callService(domain, service, data)
      if (target == null && child.speakers?.includes(id) && domain === 'media_player' &&
          ['media_play','media_pause','media_next_track','media_previous_track','media_seek',
            'volume_mute','volume_set','shuffle_set','repeat_set'].includes(service))
        return hass.callService(domain, service, data)
      if(target==null && domain==='input_text' && service==='set_value' &&
          Object.values(taskHelpers).includes(id) && typeof data.value==='string' &&
          /^\d{13}$/.test(data.value) && Object.keys(data).length===2)
        return hass.callService(domain,service,data)
      const ops = child.ops
      const state = hass.states[id]
      if (ops && target == null && typeof id === 'string' && Object.keys(data).length === 1 &&
          ((domain === 'alert' && service === 'turn_off' && ops.yellow.includes(id) &&
            state?.state === 'on' && state.attributes?.can_acknowledge !== false) ||
           (domain === 'input_boolean' && service === 'turn_on' && id === ops.helper &&
            state?.state === 'off' && hass.states[ops.level]?.state?.toLowerCase() === 'rot')))
        return hass.callService(domain, service, data)
      if (domain === 'climate' && (Object.keys(data || {}).length !== 2 ||
          !Number.isFinite(data?.temperature) || data.temperature < (state?.attributes?.min_temp ?? 16) ||
          data.temperature > (state?.attributes?.max_temp ?? 28))) throw new Error('Ungültiger Sollwert')
      if (target != null || !child.allowed.has(id) || id.split('.')[0] !== domain ||
          !services[domain]?.includes(service) ||
          Object.keys(data).some(k => !['entity_id','temperature','brightness_pct','color_temp_kelvin',
            'hs_color','position','percentage','preset_mode','hvac_mode'].includes(k)))
        throw new Error('Nicht freigegeben')
      return hass.callService(domain, service, data)
    },
    async callWS(msg) {
      if (msg.type === 'call_service' && msg.domain === 'shell_command' &&
          msg.service === 'haus_sonos_queue' && child.speakers?.includes(
            child.queuePlayers?.[msg.service_data?.room]))
        return hass.callWS(msg)
      if (child.music?.size && (
          (['supervisor/ingress/info','supervisor/ingress/session'].includes(msg.type) &&
            msg.slug === 'd5369777_music_assistant') ||
          (msg.type === 'call_service' && msg.domain === 'music_assistant' &&
            (['search','get_library'].includes(msg.service) && msg.service_data?.username && msg.service_data.username === child.profile() ||
             msg.service === 'get_queue' && child.music.has(msg.service_data?.entity_id))) ||
          (msg.type === 'call_service' && msg.domain === 'sonos' && msg.service === 'get_queue' &&
            child.speakers.includes(msg.service_data?.entity_id)))) return hass.callWS(msg)
      if ((msg.type === 'haus_panel/life' && !('plan' in msg || 'sources' in msg || 'cards' in msg)) ||
          ['history/history_during_period','recorder/statistics_during_period',
        'solar_pilot/status','get_panels'].includes(msg.type) ||
        (msg.type === 'call_service' && msg.domain === 'weather' && msg.service === 'get_forecasts'))
        return hass.callWS(msg)
      throw new Error('Nicht freigegeben')
    },
  }
}
