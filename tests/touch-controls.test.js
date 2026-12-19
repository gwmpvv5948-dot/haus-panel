import test from 'node:test'
import assert from 'node:assert/strict'
import { protectControls, touchControls, editable } from '../src/touch-controls.js'
import styles from '../src/styles.js'

test('long press protects control labels without intercepting range gestures or editing', () => {
  const root = new EventTarget()
  const controller = new AbortController()
  protectControls(root, controller.signal)
  const blocked = (type, control, edit = false) => {
    const e = new Event(type, { cancelable: true })
    const parentElement = { closest: s => (s === touchControls && control) || (s === editable && edit) }
    Object.defineProperty(e, 'target', { value: { nodeType: 3, parentElement } })
    root.dispatchEvent(e)
    return e.defaultPrevented
  }
  for (const type of ['selectstart', 'contextmenu', 'dragstart']) {
    assert.ok(blocked(type, true))
    assert.ok(!blocked(type, false))
    assert.ok(!blocked(type, true, true))
  }
  for (const type of ['touchstart', 'pointerdown', 'pointermove', 'click', 'input'])
    assert.ok(!blocked(type, true))
  controller.abort()
  assert.ok(!blocked('contextmenu', true))
  assert.ok(styles.includes(touchControls + ' *{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none'))
})
