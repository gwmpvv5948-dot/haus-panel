// Keep the document stationary while this panel is visible. Removing our own
// stylesheet leaves the surrounding HA app's inline styles untouched.
export function bindViewport(host, signal) {
  const root = host.shadowRoot
  const style = document.createElement('style')
  style.textContent = `
    html:root, body {
      overflow:hidden!important;
      overscroll-behavior:none!important;
      scrollbar-width:none!important;
      scrollbar-gutter:auto!important;
    }
    html:root::-webkit-scrollbar, body::-webkit-scrollbar {
      display:none!important;width:0!important;height:0!important;
    }
  `
  const observer = new IntersectionObserver(([entry]) => {
    if (signal.aborted) return
    if (entry.isIntersecting) {
      if (!style.isConnected) document.head.append(style)
    } else style.remove()
  })
  observer.observe(host)
  signal.addEventListener(
    'abort',
    () => {
      observer.disconnect()
      style.remove()
    },
    { once: true },
  )

  // Cancel outward pulls before WebKit can hand the gesture to the outer view.
  // Leave native momentum scrolling, horizontal gestures and zoom intact.
  let last
  root.addEventListener(
    'touchstart',
    (event) => {
      last = event.touches.length === 1 ? event.touches[0] : null
    },
    { passive: true, signal },
  )
  root.addEventListener(
    'touchmove',
    (event) => {
      const prev = last
      last = event.touches.length === 1 ? event.touches[0] : null
      if (!prev || !last || !event.cancelable) return
      const dy = last.clientY - prev.clientY
      if (Math.abs(dy) <= Math.abs(last.clientX - prev.clientX)) return
      const box = event.target.closest('.room .grid, .page:not(.stack), .scenes aside, .heat-header + .detail-body, .aq-scroll, .aq, .mp-body, .ls-body, .sc-body, .ar-body, .fleet, dialog')
      if (
        !box ||
        (dy > 0 ? box.scrollTop <= 0 : box.scrollTop + box.clientHeight >= box.scrollHeight - 0.5)
      )
        event.preventDefault()
    },
    { passive: false, signal },
  )
}
