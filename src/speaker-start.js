// The living-room setup has a switched Connect, an AVR and one HA start button.
// Other homes and speakers keep the normal native/MA fallback.
export function bindLivingRoom(players, states) {
  const player = players['media_player.wohnzimmer']
  if (player?.wakeActivity !== 'WZ Sonos' || !states['switch.tasmota_tv_1']) return
  player.start = {
    lan: 'script.wohnzimmer_pioneer_lan',
    sonos: 'script.wohnzimmer_sonos',
    plug: 'switch.tasmota_tv_1',
    button: 'input_button.wohnzimmer_sonos',
    activity: 'select.192_168_1_99_activity',
    receiver: 'switch.pioneer',
    avr: 'media_player.pioneer_vsx_920_main_zone',
    automation: 'automation.wohnzimmer_medien',
  }
}

export function currentSession(entity, plug, verifiedSince) {
  if (plug?.state !== 'on' || !entity?.state || ['off','unknown','unavailable'].includes(entity.state)) return false
  if (entity.state === 'idle' && verifiedSince && verifiedSince === plug.last_changed) return true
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

export function startingRoom(m,id) {
  const p = m.C.players[id]?.start
  return m.S.speakerWake?.id === id || !!(p && m.state(p.sonos) === 'on' &&
    m.state(p.activity) === m.C.players[id].wakeActivity)
}

export const startTimeout = 180000

function clock(ms) {
  const seconds = Math.max(0, Math.floor(ms / 1000))
  return [Math.floor(seconds / 60),seconds % 60].map(n => String(n).padStart(2,'0')).join(':')
}

function timeLabel(start, now, remaining) {
  return clock(remaining ? start + startTimeout - now + 999 : now - start)
}

export function tickStart(root, now = Date.now()) {
  for (const el of root.querySelectorAll('[data-wz-time]')) {
    const value = timeLabel(Number(el.dataset.wzTime),now,el.hasAttribute('data-remaining'))
    if (el.textContent !== value) el.textContent = value
  }
}

export function startProgress(m,id,now = Date.now()) {
  const player = m.C.players[id], p = player.start
  const active = m.state(p.activity) === player.wakeActivity
  const power = m.state(p.plug) === 'on'
  const connect = power && !m.missing(id)
  const avr = power && m.state(p.receiver) === 'on' && m.state(p.avr) === 'on'
  const source = avr && m.attr(p.avr).source === 'SONOS'
  const sound = source && m.attr(p.avr).sound_mode === 'EXTENDED STEREO'
  const music = power && !m.missing(player.music?.entity)
  const rows = [
    ['SofaBaton',active,active ? 'WZ Sonos' : 'Aktivität starten'],
    ['Steckdose TV 1',power,power ? 'Ein' : active ? 'Einschalten' : 'Wartet'],
    ['Sonos Connect',connect,connect ? 'Bereit' : power ? 'Fährt hoch' : 'Wartet'],
    ['Pioneer',avr,avr ? 'Ein' : !power ? 'Wartet' : m.state(p.lan) === 'on' ? 'LAN verbinden' : 'Einschalten'],
    ['Quelle',source,source ? 'SONOS' : avr ? 'Auf SONOS wechseln' : 'Wartet'],
    ['Tonmodus',sound,sound ? 'Extended Stereo' : source ? 'Extended Stereo prüfen' : 'Wartet'],
    ['Music Assistant',music,music ? 'Bereit' : power ? 'Verbinden' : 'Wartet'],
  ]
  const wake = m.S.speakerWake?.id === id ? m.S.speakerWake : null
  const started = wake?.startedAt || Date.parse(m.attr(p.sonos).last_triggered) || now
  const timer = (from,remaining=false) =>
    `<time aria-live="off" data-wz-time="${from}"${remaining ? ' data-remaining' : ''}>${timeLabel(from,now,remaining)}</time>`
  const completed = rows.filter(([,done]) => done).length
  const since = key => Math.max(started,Date.parse(m.S.entities[key]?.last_changed) || started)
  const from = [started,since(p.activity),since(p.plug),since(p.plug),since(p.receiver),since(p.avr),since(p.plug)]
  if (wake) {
    // Parallel steps keep their own clocks across redraws.
    const previous = wake.timings
    wake.timings = rows.map(([,done,status],i) => {
      const prior = previous?.[i]
      const stage = done ? 'done' : status
      const time = prior?.stage === stage ? prior.time : prior ? now : from[i]
      from[i] = time
      return { stage, time }
    })
  }
  return `<div class="wz-meter"><div><b>${completed} von ${rows.length} bereit</b><span>Seit ${timer(started)}</span></div>
    <progress aria-label="Startfortschritt" value="${completed}" max="${rows.length}"></progress>
    ${wake ? '<div class="wz-limit">Bis zum Zeitlimit ' + timer(started,true) + '</div>' : ''}</div>` +
    '<div class="wz-progress">' + rows.map(([name,done,status],i) =>
    '<div class="' + (done ? 'done' : status === 'Wartet' ? 'pending' : 'working') +
    '"><span aria-hidden="true">' + (done ? '✓' : status === 'Wartet' ? '·' : '…') +
    '</span><span>' + name + '</span><b>' + status +
    (!done && status !== 'Wartet' ? timer(from[i]) : '') + '</b></div>').join('') +
    '</div>' + (m.S.speakerWake?.id === id && !m.S.speakerWake.join && m.C.personalMusic && !m.C.child ? '<small>Danach öffnet sich die Spotify-Auswahl.</small>' : '')
}
