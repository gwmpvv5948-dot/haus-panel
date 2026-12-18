export function actions(m, host) {
  const { C, S, lights, state, attr, level, kind, entity } = m
  const jobs = new Map()
  function finish(id, ok) {
    const job = jobs.get(id)
    if (!job) return
    clearTimeout(job.timer)
    jobs.delete(id)
    delete S.draft[id]
    if (!ok) {
      S.securing = false
      host.toast('Aktion fehlgeschlagen · Zustand zurückgesetzt')
      host.haptic('warning')
      host.shake()
    } else {
      if (!job.silentSuccess) host.haptic('success')
      job.done?.()
    }
    host.queue()
  }
  function ack(id, live) {
    const job = jobs.get(id)
    if (!job?.sent || !live || job.before === live) return
    const a = live.attributes || {}
    const d = job.data
    if (live.state === 'unavailable') return finish(id, false)
    if (d.volume_level != null && Math.round(a.volume_level * 100) !== Math.round(d.volume_level * 100)) return
    if (d.temperature != null && a.temperature !== d.temperature) return
    if (d.brightness_pct != null && Math.abs(a.brightness / 2.55 - d.brightness_pct) > 1) return
    if (kind(id) === 'lock' && live.state !== 'locked') return
    if (
      ['toggle', 'turn_off', 'turn_on', 'media_play_pause'].includes(job.service) &&
      !['script', 'scene'].includes(kind(id)) &&
      live.state !== S.draft[id].state
    )
      return
    job.updated = true
    if (job.accepted) finish(id, true)
  }
  function act(id, service, data = {}, desired = state(id), patch = {}, delay = 0, done, { silentSuccess = false } = {}) {
    if (!id || !S.online) {
      host.toast('Keine Verbindung')
      host.queue()
      return
    }
    clearTimeout(jobs.get(id)?.timer)
    const job = { data, service, done, silentSuccess }
    jobs.set(id, job)
    S.draft[id] = { ...entity(id), state: desired, attributes: { ...attr(id), ...patch } }
    host.queue()
    async function send() {
      job.sent = true
      job.before = S.entities[id]
      job.timer = setTimeout(() => finish(id, false), 5000)
      try {
        if (S.demo) {
          S.entities[id] = S.draft[id]
          job.updated = true
        } else await host.hass.callService(kind(id), service, { ...data, entity_id: id })
        if (jobs.get(id) !== job) return
        job.accepted = true
        if (job.updated) finish(id, true)
      } catch {
        if (jobs.get(id) === job) finish(id, false)
      }
    }
    if (delay) job.timer = setTimeout(send, delay)
    else send()
  }
  function setLevel(id, n) {
    if (kind(id) === 'media_player')
      return act(id, 'volume_set', { volume_level: n / 100 }, state(id), { volume_level: n / 100 })
    if (kind(id) === 'fan')
      return n
        ? act(id, 'set_percentage', { percentage: n }, 'on', { percentage: n })
        : act(id, 'turn_off', {}, 'off', { percentage: 0 })
    if (kind(id) === 'cover')
      return act(id, 'set_cover_position', { position: n }, n ? 'open' : 'closed', {
        current_position: n,
      })
    if (kind(id) === 'climate')
      return act(id, 'set_temperature', { temperature: n }, state(id), { temperature: n }, 600)
    if (!n) return act(id, 'turn_off', {}, 'off')
    act(id, 'turn_on', { brightness_pct: n }, 'on', { brightness: n * 2.55 })
  }
  function toggle(id) {
    if (kind(id) === 'media_player')
      return act(id, 'media_play_pause', {}, state(id) === 'playing' ? 'paused' : 'playing')
    act(id, 'toggle', {}, state(id) === 'on' ? 'off' : 'on')
  }
  function secure(id) {
    if (C.watched?.some((k) => state(k) !== 'off') || (C.door && state(C.door) !== 'off')) {
      host.toast('Bitte zuerst die Türen prüfen')
      host.queue()
      return
    }
    const leaving = id === 'leave'
    const targets = leaving
      ? [...C.locks.filter((k) => state(k) !== 'locked'), ...lights.filter((k) => state(k) === 'on')]
      : [id]
    if (leaving && targets.some((k) => !state(k) || ['unavailable', 'unknown'].includes(state(k)))) {
      host.haptic('warning')
      host.toast('Bitte zuerst die Türen prüfen')
      return
    }
    S.securing = leaving
    let remaining = targets.length
    const confirm = () => {
      if (--remaining <= 0) {
        if (leaving) {
          S.securing = false
          S.arrival = ''
          S.dismissed = S.entities[C.person]?.last_changed
        }
        host.toast('Gesichert')
        host.queue()
      }
    }
    if (!remaining) confirm()
    for (const key of targets) {
      if (kind(key) === 'lock') act(key, 'lock', {}, 'locked', {}, 0, confirm)
      else act(key, 'turn_off', {}, 'off', {}, 0, confirm)
    }
  }
  function scene(label) {
    const id = C.scenes[label]
    if (!id) return
    host.toast('Szene wird gestartet …')
    act(id, 'turn_on', {}, 'on', {}, 0, () => {
      if (S.demo) {
        const i = Object.keys(C.scenes).indexOf(label)
        if (i === 3) secure('leave')
        else lights.forEach((key) => setLevel(key, [0, 20, 78][i]))
        if (!i) C.rooms.forEach((r) => r.cover && setLevel(r.cover, 0))
      }
      host.toast('Szene gestartet')
    })
  }
  return {
    act,
    setLevel,
    toggle,
    secure,
    scene,
    ack,
    dispose() {
      for (const job of jobs.values()) clearTimeout(job.timer)
      jobs.clear()
    },
  }
}
