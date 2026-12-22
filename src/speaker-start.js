// The living-room setup has a switched Connect, an AVR and one HA start button.
// Other homes and speakers keep the normal native/MA fallback.
export function bindLivingRoom(players, states) {
  const player = players['media_player.wohnzimmer']
  if (player?.wakeActivity !== 'WZ Sonos' || !states['switch.tasmota_tv_1']) return
  player.start = {
    plug: 'switch.tasmota_tv_1',
    button: 'input_button.wohnzimmer_sonos',
    activity: 'select.192_168_1_99_activity',
    receiver: 'switch.pioneer',
    avr: 'media_player.pioneer_vsx_920_main_zone',
    automation: 'automation.wohnzimmer_medien',
  }
}

export function currentSession(entity, plug) {
  if (plug?.state !== 'on' || !entity?.state || ['off','unknown','unavailable'].includes(entity.state)) return false
  const since = Date.parse(plug.last_changed)
  return !Number.isFinite(since) || Date.parse(entity.last_updated || entity.last_changed) >= since
}

export function startStage(m, id) {
  const player = m.C.players?.[id]
  const setup = player?.start
  if (!setup) return ''
  if (m.state(setup.plug) !== 'on') return 'Steckdose'
  if (m.missing(id)) return 'Sonos Connect'
  if (m.state(setup.activity) !== player.wakeActivity || m.state(setup.receiver) !== 'on' ||
      m.attr(setup.avr).source !== 'SONOS') return 'Sonos am Receiver'
  if (player.music?.entity && m.missing(player.music.entity)) return 'Music Assistant'
  return ''
}
