import test from 'node:test'
import assert from 'node:assert/strict'
import { gestures, neutral, parseMotion, motionSchema, maxFrames } from '../src/hut-motion.js'

test('Gestures are numeric, bounded and return to the original pose', () => {
  for (const frames of Object.values(gestures)) {
    assert.deepEqual(parseMotion({ frames }).at(-1).pose, neutral)
  }
  assert.deepEqual(
    Object.keys(motionSchema.properties.frames.items.properties.pose.properties),
    Object.keys(neutral),
  )
})

test('Untrusted motion cannot add commands, exceed limits or pass nonfinite coordinates', () => {
  const ok = { ms: 500, pose: { smile: 0 } }
  for (const pose of [
    {},
    { smile: 101 },
    { gazeY: NaN },
    { leftEye: Infinity },
    { tilt: '1' },
    { constructor: 1 },
    { action: 'turn_on' },
  ])
    assert.throws(() => parseMotion({ frames: [{ ...ok, pose }] }))
  for (const frames of [
    [],
    Array(maxFrames + 1).fill(ok),
    [{ ...ok, ms: 0 }],
    [{ ...ok, ms: 3001 }],
    [{ ...ok, script: 'x' }],
  ])
    assert.throws(() => parseMotion({ frames }))
  assert.throws(() => parseMotion({ frames: [ok], action: 'switch' }))
})
test('Partial poses inherit only preceding numeric values', () => {
  const frames = parseMotion({
    frames: [
      { ms: 350, pose: { smile: -20 } },
      { ms: 400, pose: { leftEye: 0 } },
    ],
  })
  assert.equal(frames[1].pose.smile, -20)
  assert.equal(frames[0].pose.leftEye, 100)
  assert.equal(neutral.smile, 100)
})
