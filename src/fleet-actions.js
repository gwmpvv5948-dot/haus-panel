import { readCar } from './fleet.js'
const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
export const limitAt = (fraction, a) => clamp(Math.round(fraction * 20) * 5, a.min ?? 0, a.max ?? 100)
export const gestureOK = (key, amount) =>
  key === 'wake'
    ? amount >= 1200
    : key === 'doors'
      ? amount >= 0.85
      : ['frunk', 'trunk'].includes(key) && amount >= 1000
export function nextSeat(value, options = ['off', 'low', 'medium', 'high']) {
  const levels = ['off', 'low', 'medium', 'high']
    .map((l, i) => options.find((x) => String(x).toLowerCase() === l || String(x) === String(i)))
    .filter((x) => x != null)
  return levels[(levels.indexOf(value) + 1) % levels.length]
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let queue = Promise.resolve(),
  last = 0
const climate = (k) => /^(seat|defrost|climate)/.test(k)
const awake = (v) => ['on', 'online'].includes(v.raw('online').state)
const wakeHint = 'Auto zuerst aufwecken · 1,2 s halten'
function guard(host, m, c, k, expected) {
  if (
    host.m !== m ||
    host.isConnected === false ||
    !m.S.online ||
    host.detail?.[0] !== 'auto' ||
    m.C.fleet[m.S.carIndex || 0] !== c
  )
    throw Error('Befehl abgebrochen')
  const v = readCar(m, c)
  if (k !== 'wake' && (!awake(v) || c.ids[k] === c.ids.wake)) throw Error(wakeHint)
  if ((climate(k) || expected) && v.moving) throw Error('Während der Fahrt nicht verfügbar')
  if (
    expected &&
    ((c.opts.home_only && !v.home && !(k === 'doors' && expected === 'unlocked')) ||
      v.raw(k).state !== expected)
  )
    throw Error('Fahrzeugstatus prüfen')
}
async function send(host, m, c, k, service, data, expected) {
  const id = c.ids[k]
  await wait(Math.max(0, last + 1000 - Date.now()))
  guard(host, m, c, k, expected)
  if (m.S.demo) return
  last = Date.now()
  const sent = host.hass.callService(id.split('.')[0], service, { entity_id: id, ...data })
  if (k === 'wake') return sent
  let timer
  try {
    await Promise.race([
      sent,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Error('Auto hat nicht reagiert')), 10000)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}
function command(host, v, k, service, data = {}, patch = {}, delay = 0, expected) {
  const m = host.m,
    { S } = m,
    c = v.c,
    id = c.ids[k]
  if (!id) return
  if (k !== 'wake' && !awake(v)) return host.toast(wakeHint)
  const pending = (S.carPending ??= {})
  const old = pending[id]
  if (old?.sent) return
  if (old?.attributes && patch.attributes && !Object.keys(patch.attributes).some((a) => a in old.attributes))
    return host.toast('Bitte kurz warten')
  clearTimeout(old?.timer)
  const job = (pending[id] = { ...patch })
  const done = (msg) => {
    if (pending[id] !== job) return
    delete pending[id]
    if (msg && host.m === m) host.toast(msg)
    host.queue()
  }
  job.timer = setTimeout(() => {
    queue = queue.then(async () => {
      if (pending[id] !== job) return
      try {
        guard(host, m, c, k, expected)
        if (k === 'wake') {
          job.sent = true
          S.waking = c.id
          host.queue()
          const until = Date.now() + 30000
          if (S.demo && c.ids.online) S.entities[c.ids.online].state = 'on'
          let timeout
          try {
            await Promise.race([
              send(host, m, c, 'wake', 'press', {}),
              new Promise((_, reject) => {
                timeout = setTimeout(() => reject(Error('Auto hat nicht reagiert')), 30000)
              }),
            ])
          } finally {
            clearTimeout(timeout)
          }
          while (c.ids.online && !awake(readCar(m, c)) && Date.now() < until) {
            await wait(250)
            guard(host, m, c, k, expected)
          }
          if (c.ids.online && !awake(readCar(m, c))) throw Error('Auto hat nicht reagiert')
          return done()
        }
        if (pending[id] !== job) return
        job.sent = true
        await send(host, m, c, k, service, data, expected)
        if (S.demo) {
          const e = S.entities[id]
          if (patch.state != null) e.state = patch.state
          Object.assign(e.attributes, patch.attributes)
          if (k === 'charge') S.entities[c.ids.status].state = patch.state === 'on' ? 'charging' : 'stopped'
        }
        if (!Object.keys(patch).length) return done()
        const check = () => {
          const e = S.entities[id]
          if (
            (patch.state == null || e?.state === patch.state || +e?.state === +patch.state) &&
            Object.entries(patch.attributes || {}).every(([a, x]) => e?.attributes?.[a] === x)
          )
            return done()
          if (Date.now() >= deadline) return done('Auto hat nicht reagiert')
          setTimeout(check, 250)
        }
        const deadline = (S.demo ? Date.now() : last) + 10000
        check()
      } catch (e) {
        const reason = e?.message || String(e)
        if (/virtual.key|signing|public.key|not.paired|key.not|whitelist|key_missing/i.test(reason))
          S.carSigning = true
        done(S.carSigning ? 'Befehl abgelehnt · virtueller Schlüssel fehlt' : reason)
      } finally {
        S.waking = null
        host.queue()
      }
    })
  }, delay)
  host.queue()
}
export function carAction(host, k, arg) {
  const m = host.m,
    { S, C } = m
  if (k === 'choose') {
    S.carIndex = +arg
    S.carTab = 0
    host.queue()
    return
  }
  if (readCar(m).sleep) return host.toast(wakeHint)
  if (k === 'tab') {
    S.carTab = clamp(+arg, 0, 2)
    host.queue()
    return
  }
  const v = readCar(m),
    { state, attr, ids, pending } = v
  if (!ids[k]) return
  if (['location', 'software', 'departure'].includes(k))
    return host.emit('hass-more-info', { entityId: ids[k] })
  if (climate(k) && v.moving) return host.toast('Während der Fahrt nicht verfügbar')
  if (['horn', 'blink'].includes(k)) return command(host, v, k, 'press')
  if (k === 'windows') return command(host, v, k, 'close_cover', {}, { state: 'closed' })
  if (k === 'port') {
    const open = v.opened(k)
    if (open && v.plugged) return host.toast('Zuerst Ladekabel entfernen')
    return command(host, v, k, open ? 'close_cover' : 'open_cover', {}, { state: open ? 'closed' : 'open' })
  }
  if (k === 'current') {
    const a = attr(k),
      value = clamp(+state(k) + Number(arg) * (a.step || 1), a.min ?? 5, a.max ?? 32)
    if (Number.isFinite(value)) command(host, v, k, 'set_value', { value }, { state: String(value) }, 800)
    return
  }
  if (k === 'climate') {
    const a = attr(k)
    if (arg === 'toggle') {
      const hvac_mode = state(k) === 'off' ? a.hvac_modes?.find((x) => x !== 'off') || 'heat_cool' : 'off'
      return command(host, v, k, 'set_hvac_mode', { hvac_mode }, { state: hvac_mode })
    }
    if (a.preset_modes?.includes(arg))
      return command(
        host,
        v,
        k,
        'set_preset_mode',
        { preset_mode: arg },
        { attributes: { preset_mode: arg } },
      )
    const temperature = clamp(
      +(pending(k)?.attributes?.temperature ?? a.temperature) + Number(arg) * 0.5,
      a.min_temp ?? 15,
      a.max_temp ?? 30,
    )
    if (Number.isFinite(temperature))
      command(host, v, k, 'set_temperature', { temperature }, { attributes: { temperature } }, 800)
    return
  }
  if (k.startsWith('seat')) {
    const options = attr(k).options,
      option = nextSeat(state(k), options)
    if (option != null) command(host, v, k, 'select_option', { option }, { state: option }, 800)
    return
  }
  if (['charge', 'sentry', 'defrost'].includes(k)) {
    const next = state(k) === 'on' ? 'off' : 'on'
    command(host, v, k, 'turn_' + next, {}, { state: next })
  }
}
export function bindCar(host, signal) {
  const root = host.shadowRoot
  let g
  function cancel() {
    if (!g) return
    if (g.key === 'limit') {
      g.el.style.setProperty('--goal', g.v.num('limit') + '%')
      const label = g.el.closest('.fc')?.querySelector('.goal')
      if (label) label.textContent = 'Ziel ' + g.v.num('limit') + ' %'
    }
    g.el.style.removeProperty('--progress')
    g.el.classList.remove('holding')
    g = null
    host.queue()
  }
  root.addEventListener(
    'pointerdown',
    (e) => {
      const page = e.target.closest('.fleet')
      if (!page || !e.isPrimary || e.button !== 0 || !host.m?.C.fleet?.length) return
      const el = e.target.closest('[data-gesture]') || page
      const key = el.dataset.gesture
      if (key !== 'wake' && readCar(host.m).sleep) return
      if (
        key === 'doors' &&
        (!e.target.closest('i') || Math.abs(e.clientY - el.getBoundingClientRect().top - 27) > 25)
      )
        return
      if (!key && e.target.closest('button,a')) return
      const v = readCar(host.m)
      g = {
        el,
        key,
        v,
        x: e.clientX,
        y: e.clientY,
        t: performance.now(),
        id: e.pointerId,
        rect: el.getBoundingClientRect(),
        initial: v.raw(key).state,
        tab: host.m.S.carTab,
      }
      if (key) {
        el.setPointerCapture(e.pointerId)
        if (['frunk', 'trunk', 'wake'].includes(key)) el.classList.add('holding')
      }
    },
    { signal },
  )
  root.addEventListener(
    'pointermove',
    (e) => {
      if (!g || e.pointerId !== g.id) return
      const { key, el, rect, v } = g
      if (key === 'limit') {
        g.value = limitAt((e.clientX - rect.left) / rect.width, v.attr(key))
        el.style.setProperty('--goal', g.value + '%')
        el.closest('.fc').querySelector('.goal').textContent = 'Ziel ' + g.value + ' %'
      } else if (key === 'doors') {
        g.fraction = clamp((e.clientX - g.x) / (rect.width - 50), 0, 1)
        el.style.setProperty('--progress', g.fraction * (rect.width - 50) + 'px')
      } else if (key && Math.hypot(e.clientX - g.x, e.clientY - g.y) > 14) cancel()
    },
    { signal },
  )
  root.addEventListener(
    'pointerup',
    (e) => {
      if (!g || e.pointerId !== g.id) return
      if (g.key === 'doors') g.fraction = (e.clientX - g.x) / (g.rect.width - 50)
      const { key, initial, v, t, el, tab, value, fraction, x, y } = g
      cancel()
      if (['trunk', 'frunk', 'wake'].includes(key) && Math.hypot(e.clientX - x, e.clientY - y) > 14) return
      if (!el.isConnected || !host.m?.C.fleet?.length || readCar(host.m).c !== v.c || tab !== host.m.S.carTab)
        return
      if (!key) {
        if (Math.abs(e.clientX - x) > 55 && Math.abs(e.clientX - x) > Math.abs(e.clientY - y) * 1.4)
          carAction(host, 'tab', tab + (x > e.clientX ? 1 : -1))
      } else if (key === 'limit') {
        if (value != null && value !== v.num(key))
          command(host, v, key, 'set_value', { value }, { state: String(value) })
      } else if (gestureOK(key, key === 'doors' ? fraction : performance.now() - t)) {
        if (key === 'wake') return command(host, v, 'wake', 'press')
        if (key === 'doors' && ['locked', 'unlocked'].includes(initial)) {
          const lock = initial === 'unlocked'
          command(
            host,
            v,
            key,
            lock ? 'lock' : 'unlock',
            {},
            { state: lock ? 'locked' : 'unlocked' },
            0,
            initial,
          )
        } else if (['frunk', 'trunk'].includes(key) && initial === 'closed')
          command(host, v, key, 'open_cover', {}, { state: 'open' }, 0, initial)
      }
    },
    { signal },
  )
  for (const type of ['pointercancel', 'lostpointercapture'])
    root.addEventListener(
      type,
      (e) => {
        if (g?.id === e.pointerId) cancel()
      },
      { signal },
    )
  window.addEventListener('blur', cancel, { signal })
}
