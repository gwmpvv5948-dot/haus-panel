// Preserve focus, scroll offset and ongoing animations across HA updates.
function reconcile(old, node) {
  if (old.nodeName !== node.nodeName || old.dataset?.key !== node.dataset?.key) {
    old.replaceWith(node)
    return
  }
  if (node.nodeType === 3) {
    if (old.data !== node.data) old.data = node.data
    return
  }
  for (const a of [...old.attributes]) {
    // The animation component owns the active scene, including intermittent snow.
    if (old.localName === 'haus-huettchen' && a.name === 'data-fest') continue
    if (!node.hasAttribute(a.name)) old.removeAttribute(a.name)
  }
  for (const a of node.attributes)
    if (old.getAttribute(a.name) !== a.value) old.setAttribute(a.name, a.value)
  // The forecast has its own render cycle, independent of the live power values.
  if (!node.hasAttribute('data-forecast')) children(old, node)
}
function children(parent, source) {
  const before = [...parent.childNodes],
    after = [...source.childNodes]
  for (let i = 0; i < Math.max(before.length, after.length); i++) {
    if (!after[i]) before[i].remove()
    else if (!before[i]) parent.append(after[i])
    else if (!before[i].isEqualNode(after[i])) reconcile(before[i], after[i])
  }
}
export function render(parent, html, translate) {
  if (parent._html === html && parent._translate === translate) return
  parent._html = html
  parent._translate = translate
  const template = document.createElement('template')
  template.innerHTML = html
  if (translate) {
    const walker = document.createTreeWalker(template.content, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) walker.currentNode.data = translate(walker.currentNode.data)
    for (const node of template.content.querySelectorAll('[aria-label]'))
      node.setAttribute('aria-label', translate(node.getAttribute('aria-label')))
  }
  children(parent, template.content)
}
