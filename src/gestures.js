import { protectControls } from './touch-controls.js'
import { dismissHabit } from './gate-history.js'
import { gateCommand } from './garage.js'
export function bindGestures(root, host, signal) {
  let g, hold
  const listen = (name, fn) => root.addEventListener(name, fn, { signal })
  function cancel() {
    clearTimeout(hold)
    if (!g) return
    clearTimeout(g.volumeTimer)
    g.el.classList.remove('gripped', 'holding')
    if (g.slide) {
      g.el.style?.removeProperty('--drag')
      g.el.ariaValueNow = '0'
      g.el.querySelector('i').style.transform = ''
    }
    if (g.mode === 'level' || g.dial) {
      host.$('main')._html = null
      host.$('dialog')._html = null
    }
    host.dragging = false
    g = null
    host.queue()
  }
  signal.addEventListener('abort', cancel)
  root.addEventListener(
    'touchmove',
    (e) => {
      if (g?.mode === 'level' && e.cancelable) e.preventDefault()
    },
    { passive: false, signal },
  )
  function beginGate(el, e) {
    if (el.ariaDisabled === 'true' || el.disabled || document.hidden) return
    g = { el, command: el.dataset.gateHold, model: host.m, pointer: e.pointerId,
      key: e.key, x: e.clientX, y: e.clientY }
    host.dragging = true
    if (!e.key) el.setPointerCapture(e.pointerId)
    el.classList.add('holding')
    hold = setTimeout(() => {
      if (!g?.command || !el.isConnected || document.hidden) return cancel()
      g.ready = true
      host.haptic('light')
    }, 1000)
  }
  function finishGate() {
    const { ready, el, command, model } = g
    cancel()
    if (ready && el.isConnected && !el.disabled && el.ariaDisabled !== 'true' &&
        model === host.m && el.dataset.gateHold === command)
      gateCommand(host, command, null, true)
  }
  const interrupt = () => { if (g?.command) cancel() }
  root.addEventListener('scroll', interrupt, { signal, capture: true })
  globalThis.window?.addEventListener?.('blur', interrupt, { signal })
  globalThis.document?.addEventListener?.('visibilitychange', interrupt, { signal })
  listen('focusout', e => { if (g?.el === e.target) interrupt() })
  listen('keyup', e => { if (g?.command && g.key && e.key === g.key) finishGate() })
  listen('pointerdown', (e) => {
    if (g) {
      cancel()
      return
    }
    if (!e.isPrimary || e.button !== 0 || !host.m) return
    const gate = e.target.closest('[data-gate-hold]')
    if (gate) return beginGate(gate, e)
    const tile = e.target.closest('[data-id]:not(:disabled)'),
      slide = e.target.closest('[data-slide]'),
      wheel = e.target.closest('.wheel'),
      dial = e.target.closest('.dial')
    const room = e.target.closest('.room') && !e.target.closest('.contacts')
    const habit = !slide && e.target.closest('.gate-habit')
    const el = tile || slide || wheel || dial || habit || (room && e.target.closest('.room'))
    if (!el || (slide && (slide.ariaDisabled === 'true' || !e.target.closest('i')))) return
    const id = el.dataset.id || el.dataset.dial
    g = {
      el,
      room,
      habit,
      tile,
      slide,
      wheel,
      dial,
      id,
      pointer: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      time: e.timeStamp,
      start: id ? host.m.level(id) : 0,
    }
    host.dragging = true
    g.liveVolume = tile?.matches('.sonos-volume[role="slider"]')
    g.directSlider = g.liveVolume || tile?.matches(':is(.light,.cover)[role="slider"]')
    if (room && !tile) return
    if (!tile || g.directSlider) {
      el.setPointerCapture(e.pointerId)
      return
    }
    hold = setTimeout(() => {
      if (!g || !el.isConnected || el.role !== 'slider') return
      g.mode = 'level'
      el.classList.add('gripped')
      el.setPointerCapture(e.pointerId)
      host.haptic('light')
    }, 250)
  })
  listen('pointermove', (e) => {
    if (!g || g.pointer !== e.pointerId) return
    const dx = e.clientX - g.x,
      dy = e.clientY - g.y
    if (g.command) { if (Math.hypot(dx, dy) > 10) cancel(); return }
    if (g.room && !g.mode && Math.hypot(dx, dy) >= 8) {
      if (Math.abs(dx) > Math.abs(dy) * 1.3) {
        clearTimeout(hold)
        g.mode = 'swipe'
        if (!g.tile) g.el.setPointerCapture(e.pointerId)
      } else if (!g.directSlider) return cancel()
    }
    if (g.tile && !g.mode) {
      if (Math.hypot(dx, dy) < 8) return
      if (!g.directSlider || Math.abs(dx) >= Math.abs(dy)) return cancel()
      g.mode = 'level'
      g.el.classList.add('gripped')
      host.haptic('light')
    }
    if (g.mode === 'level') {
      if (Math.abs(dy) < 3 && g.n == null) return
      const step = host.m.kind(g.id) === 'cover' ? 5 : 1
      const n = (g.n = host.m.clamp(
        Math.round((g.start - (dy * 100) / g.el.offsetHeight) / step) * step,
        0, g.liveVolume ? +g.el.ariaValueMax : 100,
      ))
      g.el.ariaValueNow = String(n)
      g.el.ariaValueText = host.m.formatLevel(g.id, n)
      g.el.querySelector('strong').textContent = g.el.ariaValueText
      g.el.style.setProperty('--level', n / 100)
      if (g.liveVolume) {
        const gesture = g
        clearTimeout(g.volumeTimer)
        const flush = () => {
          if (g !== gesture || !g.el.isConnected || host.m.missing(g.id) || !host.m.S.online) return
          g.lastVolumeTime = performance.now()
          host.changeLevel(g.id, g.start, n)
        }
        const wait = 150 - (performance.now() - (g.lastVolumeTime ?? -Infinity))
        if (wait <= 0) flush()
        else g.volumeTimer = setTimeout(flush, wait)
      }
    } else if (g.dial) {
      const b = g.el.getBoundingClientRect()
      const x = e.clientX - b.left - b.width / 2,
        y = e.clientY - b.top - b.height / 2
      if (Math.hypot(x, y) < b.width * 0.22) return
      const deg = host.m.clamp((Math.atan2(x, -y) * 180) / Math.PI, -135, 135)
      const min = +g.el.ariaValueMin,
        max = +g.el.ariaValueMax
      g.n = Math.round((min + ((deg + 135) / 270) * (max - min)) * 2) / 2
      g.el.ariaValueNow = String(g.n)
      g.el.style.setProperty('--angle', deg + 'deg')
      g.el.querySelector('strong').textContent = host.m.fmt(g.n, 1, '°C')
    } else if (g.slide) {
      const w = g.el.clientWidth - (g.slide.dataset.slide.startsWith('routine-') ? 58 : 48)
      g.f = host.m.clamp(dx / w, 0, 1)
      g.el.style?.setProperty('--drag', g.f)
      g.el.ariaValueNow = String(Math.round(g.f * 100))
      g.el.querySelector('i').style.transform = 'translateX(' + g.f * w + 'px)'
    }
  })
  listen('pointerup', (e) => {
    if (!g || g.pointer !== e.pointerId) return
    if (g.command) {
      if (Math.hypot(e.clientX - g.x, e.clientY - g.y) > 10) return cancel()
      return finishGate()
    }
    const { slide, tile, wheel, mode, id, n, start, liveVolume, f, x, y, time, habit } = g
    cancel()
    if (habit) {
      if (x - e.clientX > 120 && x - e.clientX > Math.abs(y - e.clientY) * 1.3) {
        dismissHabit(host.m)
        host.queue()
      }
      return
    }
    if (mode === 'swipe') {
      const dx = e.clientX - x
      if (Math.abs(dx) >= 55 && Math.abs(dx) > Math.abs(e.clientY - y) * 1.3)
        host.shiftRoom(dx < 0 ? 1 : -1)
      return
    }
    if (slide && f >= 0.85 && slide.isConnected && slide.ariaDisabled!=='true' &&
      e.clientX-x >= (slide.clientWidth-(slide.dataset.slide.startsWith('routine-') ? 58 : 48))*.85 && Math.abs(e.clientY-y)<55) host.secure(slide.dataset.slide)
    else if (n != null && (liveVolume || n !== start) && !host.m.missing(id)) host.changeLevel(id, start, n)
    else if (wheel) host.wheel(wheel, e)
    else if (tile && !mode && e.timeStamp - time < 250 && Math.hypot(e.clientX - x, e.clientY - y) < 8)
      host.tap(id)
  })
  for (const type of ['pointercancel', 'lostpointercapture'])
    listen(type, (e) => {
      if (
        g?.pointer === e.pointerId &&
        !(type === 'lostpointercapture' && g.mode === 'swipe' && e.target !== g.el)
      )
        cancel()
    })
  protectControls(root, signal)
  listen('keydown', (e) => {
    const el = e.target,
      id = el.dataset.id || el.dataset.dial
    if (e.key === 'Escape') host.close()
    if (el.matches('g[data-action]') && [' ', 'Enter'].includes(e.key)) {
      e.preventDefault()
      host.action(el.dataset.action)
    }
    if (el.dataset.gateHold && ['Enter', ' '].includes(e.key)) {
      e.preventDefault()
      if (!g && !e.repeat) beginGate(el, e)
      return
    }
    if (el.dataset.slide) {
      if (e.key === 'End' || e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Home') {
        e.preventDefault()
        el.ariaValueNow = String(
          e.key === 'End'
            ? 100
            : e.key === 'Home'
              ? 0
              : host.m.clamp(+el.ariaValueNow + (e.key === 'ArrowRight' ? 10 : -10)),
        )
        el.querySelector('i').style.transform =
          'translateX(' + ((el.clientWidth - 48) * Number(el.ariaValueNow)) / 100 + 'px)'
      } else if ([' ', 'Enter'].includes(e.key) && +el.ariaValueNow > 80) {
        e.preventDefault()
        host.secure(el.dataset.slide)
      }
    }
    if (!id) return
    if (e.key === 'ContextMenu' || e.key === 'F2') {
      e.preventDefault()
      host.action((host.m.kind(id) === 'light' ? 'color:' : 'info:') + id)
    }
    if (el.role === 'slider' && e.key.startsWith('Arrow')) {
      e.preventDefault()
      const step = host.m.kind(id) === 'climate' ? 0.5 : host.m.kind(id) === 'cover' ? 5 : 10
      host.changeLevel(
        id,
        host.m.level(id),
        host.m.clamp(
          +el.ariaValueNow + (['ArrowRight', 'ArrowUp'].includes(e.key) ? step : -step),
          +el.ariaValueMin,
          +el.ariaValueMax,
        ),
      )
    }
  })
}

// A short tap must never acknowledge an alarm. Cancel if its episode changes.
export function bindAcknowledgement(root, host, signal) {
  let press
  function cancel() {
    if (!press) return
    clearTimeout(press.timer)
    press.animation?.cancel()
    press = null
  }
  function start(button, pointer) {
    if (!button || button.disabled || press) return
    const duration = 1200
    const token = button.dataset.ack
    const animation = button.animate([{ opacity: 0.55 }, { opacity: 1 }], { duration })
    const timer = setTimeout(() => {
      cancel()
      if (!button.isConnected || button.disabled || document.hidden) return
      if (button.dataset.ack === token) host.alarms?.command(token, true)
    }, duration)
    press = { button, timer, pointer, animation }
  }
  const listen = (ev, fn) => root.addEventListener(ev, fn, { signal })
  listen('pointerdown', (e) => {
    if (press || !e.isPrimary) return cancel()
    const button = e.target.closest('[data-ack]')
    if (!button || e.button !== 0) return
    button.setPointerCapture(e.pointerId)
    start(button, e.pointerId)
  })
  listen('pointermove', (e) => {
    if (!press || press.pointer !== e.pointerId) return
    const b = press.button.getBoundingClientRect()
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) cancel()
  })
  listen('keydown', (e) => {
    if (e.target.matches('[data-ack]') && ['Enter', ' '].includes(e.key)) {
      e.preventDefault()
      if (!e.repeat) start(e.target)
    }
  })
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture', 'keyup']) listen(ev, cancel)
  listen('focusout', (e) => {
    if (press?.button === e.target) cancel()
  })
  document.addEventListener('visibilitychange', cancel, { signal })
  window.addEventListener('blur', cancel, { signal })
  signal.addEventListener('abort', cancel)
}
