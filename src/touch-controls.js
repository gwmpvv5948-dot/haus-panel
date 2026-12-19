// WebKit can select the label underneath a thumb even when the thumb itself is protected.
export const touchControls = ':is(button, [role="slider"], [data-id], [data-slide], [data-gesture], .slide, .dial, .wheel, .ls-dim, .ls-slider, .mp-vol, .mp-seek, input[type="range"], label:has(input[type="range"]))'
export const editable = 'input:not([type="range"]), textarea, select, [contenteditable]:not([contenteditable="false"])'

export function protectControls(root, signal) {
  function block(event) {
    const target = event.target.nodeType === 3 ? event.target.parentElement : event.target
    if (target?.closest?.(touchControls) && !target.closest(editable)) event.preventDefault()
  }
  for (const type of ['selectstart', 'contextmenu', 'dragstart'])
    root.addEventListener(type, block, { capture: true, signal })
}
