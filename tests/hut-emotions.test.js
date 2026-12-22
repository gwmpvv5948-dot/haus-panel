import test from 'node:test'
import assert from 'node:assert/strict'
import { listeningDeck } from '../src/hut-emotions.js'
import { listening } from '../src/hut-media.js'
import { figure } from '../src/hut-scenes.js'

test('listening reactions shuffle once per round and never repeat across rounds', () => {
  for (const fraction of [0, .45, .999]) {
    const next = listeningDeck(() => fraction)
    let previous
    for (let i = 0; i < 4; i++) {
      const round = Array.from({length: 6}, next)
      assert.notEqual(round[0], previous)
      assert.deepEqual([...round].sort(), ['angry','doubt','laugh','love','shock','think'])
      previous = round.at(-1)
    }
  }
  assert.notEqual(listeningDeck(() => 0)(), listeningDeck(() => .99)())
})

test('all spoken media have independent mouth corners, eyes, reactions and chatter', () => {
  for (const key of Object.keys(listening)) {
    const art = figure('fein', key)
    for (const part of ['Gaze','L','R','Oh','Grin','Love','Angry','Doubt','Body'])
      assert.ok(art.includes('data-plane="hear' + part + '"'), key + part)
    assert.equal(art.match(/>bla<\/text>/g).length, 4)
  }
  assert.doesNotMatch(figure('fein','tanzen'), /hearBody/)
  assert.doesNotMatch(figure('alarm','sirene'), /hearBody/)
})
