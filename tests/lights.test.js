import test from 'node:test'
import assert from 'node:assert/strict'
import { bindLights, shortLight, setupLights, openLights, lightAction, lightView } from '../src/light-sheet.js'
import { model } from '../src/model.js'
import config from '../src/config.js'
import { demo } from '../src/demo.js'
import { actions } from '../src/actions.js'

test('room labels and KNX abbreviations', () => {
  for (const [input, room, wanted] of [
    ['KU Deckenlicht', 'Küche', 'Decke'],
    ['KU.Spots', 'Küche', 'Spots'],
    ['EZ-Tisch', 'Esszimmer', 'Tisch'],
    ['Fado WZ', 'Wohnzimmer', 'Fado'],
    ['Rollo Küche', 'Küche', 'Rollo'],
    ['Küche', 'Küche', 'Küche'],
  ])
    assert.equal(shortLight(input, room), wanted)
})
test('light overlay filters groups, segments and non-blind covers', () => {
  const c = {
    rooms: [
      {
        id: 'a',
        name: 'A',
        lights: ['light.stehlampe', 'light.a_segment_01', 'light.a'],
        cover: 'cover.a',
        extras: ['cover.leinwand', 'cover.door'],
      },
      { id: 'b', name: 'B', lights: [], extras: [] },
    ],
  }
  setupLights(
    c,
    [{ entity_id: 'light.stehlampe', platform: 'hue', device_id: 'hue' }],
    [{ id: 'hue', model: 'Room' }],
    [{ area_id: 'a', floor_id: 'erdgeschoss' }],
    [],
    { 'light.wz_sofa_stehlampe': {}, 'cover.door': { attributes: { device_class: 'garage' } } },
  )
  assert.equal(c.lightRooms.length, 1)
  assert.equal(c.lightRooms[0].floor, 'EG')
  assert.deepEqual(c.lightRooms[0].lights, ['light.wz_sofa_stehlampe', 'light.a'])
  assert.deepEqual(c.lightRooms[0].covers, ['cover.a'])
})
test('room memory, all-off, undo, blind control and drilldown', async () => {
  const m = model(structuredClone(config))
  demo(m)
  m.S.online = true
  const host = { m, queue() {}, haptic() {} }
  host.ops = actions(m, host)
  openLights(host)
  const r = host.lightSheet.rooms[0]
  const before = r.lights.map(m.level)
  assert.equal(host.lightSheet.floor, 'EG')
  await lightAction(host, 'room', '0')
  assert.match(lightView(host), /ls:back/)
  await lightAction(host, 'toggle', '0')
  assert.ok(r.lights.every((k) => m.level(k) === 0))
  await lightAction(host, 'toggle', '0')
  assert.deepEqual(r.lights.map(m.level), before)
  const blind = r.covers[0]
  await lightAction(host, 'off')
  assert.equal(m.level(blind), 50)
  await lightAction(host, 'undo')
  assert.deepEqual(r.lights.map(m.level), before)
  await lightAction(host, 'tap', blind)
  assert.equal(m.level(blind), 0)
  await lightAction(host, 'tap', blind)
  assert.equal(m.level(blind), 100)
})
test('live commands snapshot only lights, use switches without brightness and stop moving covers', async () => {
  const m = model(structuredClone(config))
  demo(m)
  m.S.demo = false
  m.S.online = true
  const switchId = 'switch.table'
  const room = m.C.rooms[0]
  room.lights.push(switchId)
  m.S.entities[switchId] = { state: 'on', attributes: {} }
  const calls = []
  const host = {
    m,
    queue() {},
    haptic() {},
    hass: {
      async callService(...args) {
        calls.push(args)
      },
    },
  }
  host.ops = actions(m, host)
  openLights(host)
  await lightAction(host, 'off')
  assert.equal(calls[0][1], 'create')
  assert.ok(calls[0][2].snapshot_entities.every((k) => !k.startsWith('cover.')))
  assert.ok(
    calls.some(
      ([domain, action, data]) =>
        domain === 'switch' &&
        action === 'turn_off' &&
        data.entity_id === switchId &&
        !data.brightness_pct,
    ),
  )
  await lightAction(host, 'undo')
  assert.equal(calls.at(-1)[2].entity_id, 'scene.' + calls[0][2].scene_id)
  m.S.entities[room.cover].state = 'opening'
  await lightAction(host, 'tap', room.cover)
  assert.equal(calls.at(-1)[1], 'stop_cover')
  host.ops.dispose()
})

test('all-off triggers after 1200 ms inside the button without release', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const m = model(structuredClone(config))
  demo(m)
  m.S.online = true
  const handlers = {}
  const shadowRoot = {
    ownerDocument: { defaultView: new EventTarget() },
    addEventListener(name, fn) { handlers[name] = fn },
  }
  const pulses = []
  const host = { m, shadowRoot, queue() {}, haptic(kind) { pulses.push(kind) }, $() {} }
  host.ops = actions(m, host)
  openLights(host)
  assert.doesNotMatch(lightView(host), /data-action="ls:off"/)
  bindLights(host, new AbortController().signal)
  const target = {
    isConnected: true,
    closest(selector) { return selector.includes('data-all-off') ? this : null },
    setPointerCapture() {},
    querySelector() { return { animate: () => ({ cancel() {} }) } },
    getBoundingClientRect() { return { left: 0, right: 80, top: 0, bottom: 40 } },
  }
  const event = { target, pointerId: 1, isPrimary: true, button: 0, clientX: 10, clientY: 10, timeStamp: 0 }
  const lights = host.lightSheet.rooms.flatMap(r => r.lights)
  const before = lights.map(m.level)
  assert.ok(before.some(Boolean))
  handlers.pointerdown(event)
  t.mock.timers.tick(1199)
  handlers.pointerup(event)
  t.mock.timers.tick(1)
  assert.deepEqual(lights.map(m.level), before)
  handlers.pointerdown(event)
  handlers.pointermove({ ...event, clientX: 100 })
  t.mock.timers.tick(1200)
  assert.deepEqual(lights.map(m.level), before)
  handlers.pointerdown(event)
  t.mock.timers.tick(1199)
  assert.deepEqual(lights.map(m.level), before)
  assert.deepEqual(pulses, [])
  t.mock.timers.tick(1)
  handlers.pointerup(event)
  assert.deepEqual(pulses, ['light'])
  assert.ok(lights.every(id => !m.level(id)))
})

test('TV AUS runs only the ordered shutdown once in the living room', async () => {
  const m = model(structuredClone(config))
  demo(m)
  const tv = 'script.wohnzimmer_alles_aus'
  m.S.entities[tv] = {state:'off',attributes:{}}
  m.S.online=true
  m.S.demo=false
  m.C.lightRooms=[{id:'wohnzimmer',name:'Wohnzimmer',floor:'EG',lights:['light.tv'],covers:[]}]
  const calls=[]
  const host={m,queue(){},hass:{callService:async(...args)=>calls.push(args)}}
  openLights(host)
  assert.match(lightView(host),/ls-living.*ls:tvOff.*TV AUS/s)
  await lightAction(host,'tvOff')
  await lightAction(host,'tvOff')
  assert.deepEqual(calls,[['script','turn_on',{entity_id:tv}]])
  clearTimeout(host.lightSheet.timer)
  m.C.child=true
  assert.doesNotMatch(lightView(host),/ls:tvOff/)
})
