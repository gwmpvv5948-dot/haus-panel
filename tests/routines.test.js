import test from 'node:test'
import assert from 'node:assert/strict'
import { period, routineConfig, steps, runRoutine } from '../src/routines.js'

const rooms = [
  { id: 'esszimmer', lights: ['switch.tisch', 'light.fado', 'light.spot'] },
  { id: 'kuche', lights: ['light.schrank', 'light.decke'], cover: 'cover.a' },
  { id: 'wohnzimmer', lights: ['light.lampe'], cover: 'cover.b', extras: ['cover.c'] },
  { id: 'garten', lights: ['switch.garden'] },
  { id: 'schlafzimmer', lights: ['light.bedroom'] },
]
const areas = rooms.map((r) => ({
  area_id: r.id,
  floor_id: r.id === 'schlafzimmer' ? 'og' : 'erdgeschoss',
}))
const p = {
  timer: 'timer.vent',
  blinds: [
    { name: 'Küche', entity: 'cover.a' },
    { name: 'Wohnen', entity: 'cover.b' },
    { name: 'Terrasse', entity: 'cover.c' },
  ],
}
const cfg = routineConfig({ curated: true, rooms }, p, areas, 'UTC', {
  'input_button.ventilation_low': {},
  'number.ventilation_voltage': {},
})
const m = {
  C: { routine: cfg, sun: 'sun.sun' },
  state: (id) => (id === 'sun.sun' ? 'below_horizon' : 'off'),
  attr: () => ({ supported_color_modes: ['brightness'] }),
}
test('local time windows and midnight', () => {
  for (const [h, mode] of [
    [21, null],
    [22, 'night'],
    [0, 'night'],
    [4, 'night'],
    [5, 'morning'],
    [9, 'morning'],
    [10, null],
  ])
    assert.equal(period('Europe/Berlin', new Date(Date.UTC(2026, 0, 1, h - 1))), mode)
})
test('only kitchen and terrace, EG and garden off, Low at night', () => {
  const list = steps(m, 'night')
  assert.deepEqual(
    list.filter((c) => c.service === 'close_cover').map((c) => c.id),
    ['cover.a', 'cover.c'],
  )
  assert.deepEqual(
    list.filter((c) => c.service === 'turn_off').map((c) => c.id),
    rooms.slice(0, 4).flatMap((r) => r.lights),
  )
  assert.equal(list.at(-1).id, cfg.lowButton)
  assert.equal(
    routineConfig({ curated: true, rooms }, { blinds: p.blinds.slice(0, 2) }, areas),
    undefined,
  )
})
test('three morning lights, no garden, no ventilation, no dimming of relay', () => {
  const list = steps(m, 'morning')
  assert.deepEqual(
    list.map((c) => c.id),
    ['cover.a', 'cover.c', 'switch.tisch', 'light.schrank', 'light.fado'],
  )
  assert.deepEqual(
    list.map((c) => c.service),
    ['open_cover', 'open_cover', 'turn_on', 'turn_on', 'turn_on'],
  )
  assert.deepEqual(
    list.slice(2).map((c) => c.data),
    [{}, { brightness_pct: 100 }, { brightness_pct: 100 }],
  )
})
test('manual confirmation sends only planned commands and reports failed targets', async () => {
  const realDate = Date
  try {
    for (const mode of ['morning', 'night']) {
      globalThis.Date = class extends realDate {
        constructor(...args) {
          super(
            ...(args.length
              ? args
              : [mode === 'morning' ? '2026-01-03T08:00:00Z' : '2026-01-03T22:00:00Z']),
          )
        }
      }
      const calls = [],
        all = steps(m, mode)
      const S = { online: true, entities: Object.fromEntries(all.map((c) => [c.id, {}])) }
      const host = {
        m: {
          ...m,
          S,
          missing: () => false,
          state: (id) => (id === cfg.timer ? 'active' : id === 'sun.sun' ? 'below_horizon' : 'on'),
        },
        queue() {},
        hass: {
          async callService(domain, svc, data) {
            calls.push([domain, svc, data.entity_id])
            if (data.entity_id === 'cover.a') throw Error('offline')
          },
        },
      }
      await runRoutine(host, mode === 'night' ? 'morning' : 'night')
      assert.equal(calls.length, 0)
      await runRoutine(host, mode)
      assert.match(S.routineResult.text, /nicht bestätigt/)
      assert.equal(S.runningRoutine, false)
      assert(!calls.some((c) => c[2] === 'cover.b'))
      assert.equal(
        calls.some((c) => c[1] === 'cancel'),
        mode === 'night',
      )
      assert.equal(
        calls.some((c) => c[1] === 'press'),
        mode === 'night',
      )
    }
  } finally {
    globalThis.Date = realDate
  }
})

test('daylight and unavailable solar data never switch on lamps', () => {
  for (const sun of ['above_horizon', 'unavailable'])
    assert.deepEqual(
      steps({ ...m, state: () => sun }, 'morning').map((c) => c.id),
      ['cover.a', 'cover.c'],
    )
})

test('morning ends at 11 on local weekends and at 10 on weekdays', () => {
  for (const [day, offset, end] of [
    ['2026-03-27', '+01:00', 10],
    ['2026-03-28', '+01:00', 11],
    ['2026-03-29', '+02:00', 11],
    ['2026-03-30', '+02:00', 10],
    ['2026-10-25', '+01:00', 11],
  ]) {
    const at = time => period('Europe/Berlin', new Date(day + 'T' + time + offset))
    assert.equal(at(end === 11 ? '10:59:59' : '09:59:59'), 'morning')
    assert.equal(at(end + ':00:00'), null)
    assert.equal(at('05:00:00'), 'morning')
  }
})

test('Morning raises already lit dimmers to full brightness', () => {
  let brightness = 77
  const commands = steps({
    ...m,
    state: id => id === 'sun.sun' ? 'below_horizon' : 'on',
    attr: () => ({ supported_color_modes: ['brightness'], brightness }),
  }, 'morning').filter(c => c.id.startsWith('light.'))
  assert.equal(commands.length, 2)
  assert.ok(commands.every(c => c.data.brightness_pct === 100 && !c.done()))
  brightness = 255
  assert.ok(commands.every(c => c.done()))
})
