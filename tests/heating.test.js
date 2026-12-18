import test from 'node:test'
import assert from 'node:assert/strict'
import { heatingHTML, changeRoomTarget } from '../src/heating.js'

function panel() {
  const now = Date.now()
  const attributes = {
    entry_id: 'abc', config: { room_id: 'flur', room_name: 'Flur', radiators: 'climate.flur' },
    updated: new Date(now).toISOString(), temperature: 19.1, target: 17,
    history: [600, 0].map(t => ({ timestamp: now / 1000 - t, temperature: 19.1 })),
    plan: [{ target: 17.5, time: new Date(now + 3600000).toISOString() }],
  }
  const states = {
    'sensor.plan': { state: 'ok', attributes },
    'climate.flur': { state: 'heat', attributes: {} },
    'number.flur_valve_closing_degree': { state: '75' },
  }
  return { m: { S: {} }, hass: { states, user: { is_admin: true } }, queue() {} }
}

test('Manager shows room history, goal, next target and valve opening', () => {
  const host = panel()
  const html = heatingHTML(host)
  for (const value of ['Flur', '19,1°', 'class="trace"', 'class="goal"', '17,5°', '25 %'])
    assert.ok(html.includes(value), value)
  host.hass.user.is_admin = false
  assert.doesNotMatch(heatingHTML(host), /data-quick="plus"/)
  delete host.hass.states['sensor.plan']
  assert.equal(heatingHTML(host), '')
})

test('Only applying a draft sends a temporary target', async () => {
  const host = panel()
  const calls = []
  host.hass.callWS = data => calls.push(data)
  heatingHTML(host)
  const click = dataset => changeRoomTarget(host, {
    dataset, closest: () => ({ dataset: { quickRoom: 'abc', quickTarget: '17' } }),
  })
  await click({ quick: 'plus' })
  await click({ duration: '2h' })
  assert.equal(calls.length, 0)
  await click({ quick: 'set' })
  assert.deepEqual(calls, [{ type: 'heizungsmanager/override', action: 'set',
    entry_id: 'abc', temperature: 17.5, duration: '2h' }])
})
