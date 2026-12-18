export function bindAir(host, signal) {
  const root = host.shadowRoot
  const on = (name, fn) => root.addEventListener(name, fn, { signal })
  let drag, hold, suppress
  function inspect(plot, e) {
    const b = plot.getBoundingClientRect()
    const x = (((e.clientX - b.left) / b.width) * 334 - 30) / 300
    const j = Math.round(Math.min(1, Math.max(0, x)) * 287)
    if (j !== host.m.S.aqCursor) {
      host.m.S.aqCursor = j
      host.queue()
    }
  }
  root.addEventListener(
    'click',
    (e) => {
      if (suppress && e.target.closest('.aq-tile') === suppress) {
        e.stopImmediatePropagation()
        e.preventDefault()
      }
      suppress = null
    },
    { capture: true, signal },
  )
  on('pointerdown', (e) => {
    clearTimeout(hold)
    suppress = null
    if (!e.isPrimary || e.button !== 0 || !host.m) return
    const el = e.target.closest('.sheet-grip,.aq-plot,.aq-tile[data-action]')
    if (!el) return
    drag = { el, x: e.clientX, y: e.clientY, id: e.pointerId }
    el.setPointerCapture(e.pointerId)
    if (el.matches('.aq-plot')) inspect(el, e)
    if (el.matches('.aq-tile')) {
      const { C } = host.m
      const room = C.air.rooms.find((r) => el.dataset.action === 'aqRoom:' + r.id)
      if (C.vent || room?.fan)
        hold = setTimeout(() => {
          suppress = el
          host.haptic('light')
          host.action(C.vent ? 'ventSheet' : 'fanSheet:' + room.fan)
        }, 600)
    }
  })
  for (const event of ['pointermove', 'pointercancel', 'lostpointercapture', 'pointerup'])
    on(event, (e) => {
      if (!drag || drag.id !== e.pointerId) return
      const { x, y, el } = drag,
        dy = e.clientY - y,
        dx = Math.abs(e.clientX - x)
      const dialog = el.closest('dialog')
      if (dx > 9 || Math.abs(dy) > 9 || event !== 'pointermove') clearTimeout(hold)
      if (event === 'pointermove') {
        if (dialog && dy > dx && !matchMedia('(prefers-reduced-motion: reduce)').matches)
          dialog.style.translate = '0 ' + Math.max(0, dy) + 'px'
        if (el.matches('.aq-plot')) inspect(el, e)
        return
      }
      drag = null
      if (dialog) {
        dialog.style.removeProperty('translate')
        if (event === 'pointerup' && dy > 55 && dy > dx) host.close()
      }
    })
  on('keydown', (e) => {
    if (e.target.matches('[role=link][data-action=luft]') && e.key === 'Enter')
      return host.action('luft')
    if (!e.target.matches('.aq-plot') || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return
    e.preventDefault()
    const s = host.m.S
    s.aqCursor = Math.max(0, Math.min(287, (s.aqCursor ?? 287) + (e.key === 'ArrowRight' ? 1 : -1)))
    host.queue()
  })
  signal.addEventListener('abort', () => clearTimeout(hold))
}
