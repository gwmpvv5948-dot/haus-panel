export function bindGestures(root, host, signal) {
  let g, hold, initial
  const points = new Map()
  const listen = (name, fn) => root.addEventListener(name, fn, { signal })
  const horizontal = (x, y) => Math.abs(y) < Math.abs(x) * Math.tan(Math.PI / 6)
  function show(el, n) {
    const { fmt, kind } = host.m
    const heat = kind(el.dataset.id) === 'climate'
    const text = heat ? fmt(n, 1, '°C') : n || kind(el.dataset.id) === 'cover' ? fmt(n, 0, '%') : 'Aus'
    el.setAttribute('aria-valuenow', n)
    el.setAttribute('aria-valuetext', text)
    el.querySelector('strong').textContent = text
    el.style.setProperty('--level', n / 100)
    if (heat)
      el.querySelector('path:last-child').setAttribute(
        'stroke-dasharray',
        (100 * (n - g.min)) / (g.max - g.min) + ' 100',
      )
  }
  listen('pointerdown', (e) => {
    if (e.button !== 0 || e.clientX < 22 || !host.m) return
    const tile = e.target.closest('[data-id]:not(:disabled)'),
      room = e.target.closest('.room'),
      slide = e.target.closest('[data-slide]'),
      wheel = e.target.closest('.wheel')
    if ((!tile && !room && !slide && !wheel) || slide?.ariaDisabled === 'true') return
    if (!tile && e.target.closest('button')) return
    if (slide && !e.target.closest('i')) return
    const el = tile || slide || wheel || room
    el.setPointerCapture(e.pointerId)
    points.set(e.pointerId, e)
    if (points.size > 1) {
      clearTimeout(hold)
      if (g?.room) {
        initial = distance()
        g.mode = 'pinch'
      }
      return
    }
    const id = tile?.dataset.id
    g = {
      el,
      tile,
      slide,
      wheel,
      id,
      room,
      x: e.clientX,
      y: e.clientY,
      min: +el.ariaValueMin,
      max: +el.ariaValueMax,
      start: +el.ariaValueNow,
      pointer: e.pointerId,
    }
    host.dragging = true
    if (tile)
      hold = setTimeout(() => {
        if (g && !g.mode) {
          g.mode = 'held'
          host.haptic('light')
          host.action((host.m.kind(id) === 'light' ? 'color:' : 'info:') + id)
        }
      }, 450)
  })
  function distance() {
    const [a, b] = points.values()
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
  }
  listen('pointermove', (e) => {
    if (!g || !points.has(e.pointerId)) return
    points.set(e.pointerId, e)
    if (g.mode === 'pinch') {
      if (points.size === 2 && distance() < initial * 0.77) {
        g.mode = 'held'
        host.action('plan')
      }
      return
    }
    if (g.pointer !== e.pointerId || g.mode === 'held') return
    const dx = e.clientX - g.x,
      dy = e.clientY - g.y
    if (!g.mode && Math.hypot(dx, dy) < 6) return
    clearTimeout(hold)
    const heat = g.id && host.m.kind(g.id) === 'climate'
    if (!g.mode)
      g.mode = g.slide
        ? 'slide'
        : g.wheel
          ? 'color'
          : g.room && !heat && horizontal(dx, dy)
            ? 'swipe'
            : g.tile?.role === 'slider'
              ? 'level'
              : 'scroll'
    if (g.mode === 'swipe') {
      g.dx = dx
      g.room.style.transform = 'translateX(' + dx + 'px) rotate(' + dx / 65 + 'deg)'
    } else if (g.mode === 'level') {
      const step = heat ? 0.5 : host.m.kind(g.id) === 'cover' ? 5 : 1
      let n = host.m.clamp(
        Math.round((g.start + (heat ? dx / 13 : (-dy * 100) / g.el.offsetHeight)) / step) * step,
        g.min,
        g.max,
      )
      if (step === 1 && Math.abs((n % 10) - 5) >= 4) n = Math.round(n / 10) * 10
      const snap = step === 1 ? 10 : step
      if (Math.floor(n / snap) !== Math.floor((g.n ?? g.start) / snap)) host.haptic('selection')
      g.n = n
      show(g.el, n)
    } else if (g.slide) {
      const w = g.el.clientWidth - 48
      g.f = host.m.clamp(dx / w, 0, 1)
      g.el.ariaValueNow = String(Math.round(g.f * 100))
      g.el.querySelector('i').style.transform = 'translateX(' + g.f * w + 'px)'
    }
  })
  function end(e) {
    points.delete(e.pointerId)
    if (!g || g.pointer !== e.pointerId) return
    clearTimeout(hold)
    const { slide, tile, wheel, room, mode, id, n, dx, f } = g
    g = null
    host.dragging = false
    const valid = e.type === 'pointerup'
    if (room) {
      room.style.transform = ''
      if (dx && !matchMedia('(prefers-reduced-motion: reduce)').matches && Math.abs(dx) <= 60)
        room.animate([{ transform: 'translateX(' + dx + 'px)' }, { transform: 'none' }], 190)
    }
    if (!valid && tile) {
      host.$('main')._html = null
      host.$('dialog')._html = null
    }
    if (slide) {
      slide.ariaValueNow = '0'
      slide.querySelector('i').style.transform = ''
      if (valid && f > 0.8) host.secure(slide.dataset.slide)
    } else if (valid && mode === 'swipe' && Math.abs(dx) > 60) {
      host.move(dx < 0 ? 1 : -1)
    } else if (valid && n != null) host.ops.setLevel(id, n)
    else if (valid && wheel) host.wheel(wheel, e)
    else if (valid && tile && !mode) host.tap(id)
    host.queue()
  }
  listen('pointerup', end)
  listen('pointercancel', end)
  signal.addEventListener('abort', () => {
    clearTimeout(hold)
    host.dragging = false
  })
  listen('contextmenu', (e) => {
    if (e.target.closest('[data-id]')) e.preventDefault()
  })
  listen('keydown', (e) => {
    const el = e.target,
      id = el.dataset.id
    if (e.key === 'Escape') host.close()
    if (el.matches('g[data-action]') && [' ', 'Enter'].includes(e.key)) {
      e.preventDefault()
      host.action(el.dataset.action)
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
      host.ops.setLevel(
        id,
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
    const token = button.dataset.ack
    const animation = button.animate([{ opacity: 0.55 }, { opacity: 1 }], { duration: 1200 })
    const timer = setTimeout(() => {
      cancel()
      if (button.isConnected && button.dataset.ack === token && !document.hidden)
        host.alarms?.command(token, true)
    }, 1200)
    press = { button, timer, pointer, animation }
  }
  const listen = (ev, fn) => root.addEventListener(ev, fn, { signal })
  listen('pointerdown', (e) => {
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
  window.addEventListener('blur', cancel, { signal })
  signal.addEventListener('abort', cancel)
}
