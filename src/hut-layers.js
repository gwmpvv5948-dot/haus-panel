// SVG group transforms can invalidate the entire SVG on every frame in Chrome.
// Split animated groups once per scene, retaining inherited SVG styles and the
// viewBox. The compositor can then move the individual layers independently.
export function composite(svg) {
  const root = document.createElement('div')
  root.className = 'stage ' + svg.getAttribute('class')
  root.setAttribute('role', 'img')
  const layers = new Map()
  for (const a of svg.getAnimations({ subtree: true })) {
    const node = a.effect.target
    // Keep wire, sockets and blinking lights on one SVG roof during yaw.
    if (node.closest('.advent-wire')) continue
    const box = node.getBBox()
    let x = box.x + box.width / 2,
      y = box.y + box.height / 2
    const has = (name) => node.classList.contains(name)
    if (has('body') || has('outer')) {
      x = 60
      y = 113
    }
    // The reference artwork specifies pivots in SVG user coordinates.
    if (node.style.transformBox === 'view-box' && node.style.transformOrigin)
      [x, y] = node.style.transformOrigin.split(' ').map(parseFloat)
    if (has('curl')) {
      x = has('left') ? 26 : 94
      y = 80
    }
    if (has('band')) {
      x = 96
      y = 63
    }
    if (has('bubble')) {
      x = box.x
      y = box.y + box.height
    }
    if (has('drool') || has('lids')) y = box.y
    const layer = document.createElement('div')
    layer.className = 'layer ' + node.getAttribute('class')
    layer.style.transformOrigin = (x + 10) / 1.4 + '% ' + (y + 10) / 1.4 + '%'
    layer.style.animationDelay = getComputedStyle(node).animationDelay
    if (a.animationName === 'think' && !node.previousElementSibling) layer.dataset.first = 'true'
    layers.set(node, layer)
  }
  // These groups also need independently composited transforms or opacity on touch.
  for (const node of svg.querySelectorAll('[data-plane]')) {
    const layer = document.createElement('div')
    layer.className = 'layer ' + node.dataset.plane
    layers.set(node, layer)
  }
  // Keep static siblings together in paint order. Each moving layer inherits
  // its parent's motion, including the house squash during a curl.
  function split(node, parent, ancestors) {
    let sheet
    for (const child of node.children) {
      const layer = layers.get(child)
      if (layer) {
        parent.append(layer)
        sheet = null
        if (child.localName === 'g') split(child, layer, [...ancestors, child])
        else layer.append(wrap(ancestors, child))
      } else if (child.querySelector('[data-moving]')) {
        sheet = null
        split(child, parent, [...ancestors, child])
      } else {
        if (!sheet) {
          sheet = wrap(ancestors)
          parent.append(sheet)
        }
        let container = sheet
        for (const _ of ancestors) container = container.firstElementChild
        container.append(child.cloneNode(true))
      }
    }
  }
  function wrap(ancestors, leaf) {
    const sheet = svg.cloneNode(false)
    sheet.removeAttribute('class')
    sheet.removeAttribute('role')
    sheet.setAttribute('aria-hidden', 'true')
    let container = sheet
    for (const group of ancestors) container = container.appendChild(group.cloneNode(false))
    if (leaf) container.append(leaf.cloneNode(true))
    return sheet
  }
  for (const node of layers.keys()) node.dataset.moving = ''
  split(svg, root, [])
  // The stationary stage clips the rotating cone in screen coordinates.
  root.querySelectorAll('[clip-path]').forEach((node) => node.removeAttribute('clip-path'))
  svg.replaceWith(root)
  return root
}
