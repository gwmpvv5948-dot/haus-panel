import test from 'node:test'
import assert from 'node:assert/strict'
import { aiRequest, aiReaction } from '../src/hut-ai.js'
import { neutral, parseMotion } from '../src/hut-motion.js'

test('Chat always selects the local task and excludes the shared plan and sensor IDs', () => {
  const request = aiRequest(
    { mood: 'Entspannt', energy: 20, plan: { temperature: 'sensor.private' } },
    'Hallo',
  )
  assert.equal(request.service_data.entity_id, 'ai_task.huttchen_lokal')
  assert.equal(request.service, 'generate_data')
  assert.ok(!JSON.stringify(request).includes('sensor.private'))
})
const response = { antwort: 'Hüttchen: Hallo!', geste: 'Winken', blick: 'mitte', haltung: 'rechts' }
test('Every gesture uses the checked motion format and returns to neutral', () => {
  for (const geste of ['Nicken', 'Zwinkern', 'Winken', 'Staunen', 'Trippeln', 'Gähnen']) {
    const { frames, text } = aiReaction({ ...response, geste })
    assert.equal(text, 'Hallo!')
    assert.equal(frames[0].pose.tilt, 5)
    assert.deepEqual(parseMotion({ frames }).at(-1).pose, neutral)
  }
})
test('Unknown gesture, direction or empty answer is rejected', () => {
  for (const patch of [
    { geste: 'constructor' },
    { blick: 'bad' },
    { haltung: 73 },
    { antwort: 'Hüttchen: ' },
    { antwort: 'a'.repeat(321) },
  ])
    assert.throws(() => aiReaction({ ...response, ...patch }))
})
