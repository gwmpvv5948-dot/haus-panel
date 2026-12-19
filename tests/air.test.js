import test from 'node:test'
import assert from 'node:assert/strict'
import { scale, configureAir, quality, airNow } from '../src/air.js'
import { buildHistory, forecast, pattern, loadAir } from '../src/air-history.js'
import { airView, airAction } from '../src/air-view.js'
import { model } from '../src/model.js'
import C from '../src/config.js'
import { demo } from '../src/demo.js'
import { pulseView } from '../src/screens/puls.js'
import { discover } from '../src/discovery.js'
import { bindAir } from '../src/air-gestures.js'

function example() {
  const m = model({ ...structuredClone(C), demo: true, demoVent: 'normal' })
  demo(m)
  m.S.online = true
  m.S.locale = 'de-DE'
  return m
}
test('exact boundaries and interpolation for each pollutant', () => {
  const a = scale()
  for (const [key, points] of Object.entries(a.points)) {
    points.forEach((v, i) => {
      assert.equal(a.score(key, v), i * 50)
      if (i) assert.equal(a.score(key, (v + points[i - 1]) / 2), i * 50 - 25)
      if (i && i < 5) {
        assert.equal(a.stage(a.score(key, v)), i)
        assert.equal(a.stage(a.score(key, v - 0.01)), i - 1)
      }
    })
  }
  assert.equal(a.score('co2', 25000), 250)
})
test('OPS thresholds, grouped areas, no diagnostic sensor, selected indoor index', () => {
  const c = {
    rooms: [
      { id: 'a', name: 'Wohnzimmer', co2: 'sensor.c' },
      { id: 'b', name: 'Esszimmer', voc: 'sensor.v', pm10: 'sensor.d' },
    ],
    air_index: 'sensor.i',
  }
  configureAir(
    c,
    {
      rooms: [{ name: 'Wohn- & Esszimmer', areas: ['Wohnzimmer', 'Esszimmer'] }],
      thresholds: { voc: [0, 150, 250, 350, 450, 500] },
    },
    {},
    [{ entity_id: 'sensor.d', entity_category: 'diagnostic' }],
  )
  const q = quality(
    c.air,
    (id) => ({ 'sensor.c': 700, 'sensor.v': 127, 'sensor.i': 165, 'sensor.d': 300 })[id],
  )
  assert.equal(q.rooms.length, 1)
  assert.equal(q.lead.key, 'voc')
  assert.equal(c.air.stage(c.air.score('co2', 800)), 0)
  assert.equal(c.air.stage(c.air.score('co2', 801)), 1)
  assert.equal(c.air.stage(200), 3)
  assert.equal(c.air.stage(200.1), 4)
  assert.equal(c.air.stage(q.lead.index), 0)
  assert.equal(q.index, 165)
})
test('demo, recommendation and missing PM10', () => {
  const m = example()
  m.S.entities['sensor.demo_arbeitszimmer_co2'].state='2499'
  assert.equal(airNow(m).advice,'')
  pulseView(m).puls()
  assert.ok(!m.ambience.reminders.includes('luft'))
  m.S.entities['sensor.demo_arbeitszimmer_co2'].state='2500'
  pulseView(m).puls()
  assert.ok(m.ambience.reminders.includes('luft'))
  const q = airNow(m)
  assert.equal(q.rooms[0].name, 'Arbeitszimmer')
  assert.equal(q.lead.key, 'co2')
  assert.equal(q.advice, 'open')
  assert.match(airView(m), /Jetzt lüften lohnt sich/)
  assert.match(airView(m), /PM10: kein Sensor/)
  assert.doesNotMatch(airView(m), /NaN|undefined|>–</)
  assert.match(pulseView(m).puls(), /data-action="luft"/)
  m.S.entities[m.C.air.outside].state = '120'
  assert.match(airView(m), /Fenster lieber zu/)
  assert.doesNotMatch(airView(m), /Jetzt lüften lohnt sich/)
})
test('only independent events with usable before and after values count', () => {
  const v = [1500, 1400, 900, 1200, 1000, 700, 1400, 1300, 1000]
  assert.equal(forecast(v, [0, 3]), undefined)
  assert.equal(forecast(v, [0, 3, 6]), 500)
})
test('hourly mean readings, future gaps and overnight pattern', () => {
  const air = { ...scale(), rooms: [{ id: 'x', name: 'Nord', co2: 'c' }] }
  const now = +new Date(2026, 11, 17, 14)
  const hours = Array.from({ length: 168 }, (_, i) => (i % 24 < 7 || i % 24 >= 22 ? 1600 : 700))
  const h = buildHistory(air, { c: [800, 900, 1000] }, { c: hours }, {}, now)
  const r = h.result.all
  assert.equal(r.high.value, 100)
  assert.equal(r.low.value, 50)
  assert.equal(r.day[1].value, 75)
  assert.equal(r.grid[0], air.score('co2', 1600))
  assert.equal(r.grid.at(-1), null)
  assert.equal(r.pattern.name, 'Nachts')
  assert.equal(r.pattern.room, 'Nord')
  assert.equal(pattern(Array(168).fill(60), []), undefined)
})
test('room detail, table and day grid are reachable without service calls', async () => {
  const m = example(),
    host = {
      m,
      queue() {},
      show(key) {
        this.detail = [key]
      },
      $() {},
    }
  await loadAir(host)
  m.S.room = m.C.rooms[0]
  airAction(host, 'roomClimate')
  assert.equal(host.detail[0], 'luft')
  assert.equal(m.S.aqRoom, 'wohnzimmer')
  assert.match(airView(m), /aq-plot/)
  airAction(host, 'aqTable')
  assert.match(airView(m), /<table>/)
  airAction(host, 'aqTab', '1')
  assert.match(airView(m), /Ø INNEN/)
})
test('grip only dismisses a deliberate downward swipe', () => {
  const root = new EventTarget(),
    ctrl = new AbortController()
  let closed = 0
  const dialog = { style: { removeProperty() {} } }
  const el = { closest: () => dialog, matches: () => false, setPointerCapture() {} }
  root.closest = () => el
  bindAir(
    {
      shadowRoot: root,
      m: {},
      close() {
        closed++
      },
    },
    ctrl.signal,
  )
  function dispatch(type, x, y) {
    root.dispatchEvent(
      Object.assign(new Event(type), {
        clientX: x,
        clientY: y,
        pointerId: 1,
        isPrimary: true,
        button: 0,
      }),
    )
  }
  for (const [x, y] of [
    [0, 20],
    [80, 60],
    [0, -70],
    [0, 70],
  ]) {
    dispatch('pointerdown', 0, 0)
    dispatch('pointerup', x, y)
  }
  assert.equal(closed, 1)
  ctrl.abort()
})
test('Puls loads HAUS-OPS, registry and Strommanager concurrently without recorder', async () => {
  let release
  const wait = new Promise((resolve) => {
    release = resolve
  })
  const old = global.fetch,
    seen = []
  global.fetch = async (url) => {
    seen.push(url)
    await wait
    return { ok: false }
  }
  try {
    const hass = {
      states: {},
      panels: { 'haus-ops': { config: {} }, 'solar-pilot': { config: { entry_id: 'x' } } },
      callWS: async ({ type }) => {
        seen.push(type)
        await wait
        return type.includes('registry') ? [] : {}
      },
    }
    const ready = discover(hass, {})
    assert.ok(seen.includes('solar_pilot/status'))
    assert.ok(seen.includes('/haus_ops_static/air-quality-config.json'))
    release()
    await ready
    assert.ok(!seen.some((x) => x.startsWith('recorder/')))
  } finally {
    release()
    global.fetch = old
  }
})

test('overview compares raw readings per pollutant and names tied rooms', () => {
  const m = example()
  m.C.air.rooms = [
    { id: 'a', name: 'Nord', co2: 'c', pm25: 'p' },
    { id: 'b', name: 'Süd', pm25: 'q', voc: 'v' },
    { id: 'd', name: 'West', voc: 'v' },
  ]
  for (const [id, state] of Object.entries({ c: 5000, p: 900, q: 950, v: 127 }))
    m.S.entities[id] = { state: String(state), attributes: {} }
  const html = airView(m)
  assert.match(html, /950 <small>µg\/m³/)
  assert.deepEqual([...html.matchAll(/class="aq-source">([^<]+)/g)].map((x) => x[1]), [
    'Nord', 'Süd', 'Süd · West',
  ])
})

test('CO₂ critical from 3000 ppm inclusive, other OPS limits remain exclusive',()=>{
  const c={rooms:[]}
  configureAir(c,{rooms:[]})
  const level=(key,v)=>c.air.stage(c.air.score(key,v))
  assert.deepEqual([2000,2499,2500,2999,2999.9,3000,3001].map(n=>level('co2',n)),[2,2,3,3,3,4,4])
  assert.equal(level('pm25',100),3)
  assert.equal(level('voc',450),3)
})

test('Mia uses the house index until a room sensor is assigned', () => {
  const m = example()
  const house = airNow(m)
  for (const own of ['ben','mia']) {
    m.C.child = {own}
    const q = airNow(m, own)
    assert.equal(q.rooms.length,1)
    assert.equal(q.rooms[0].id,own)
    assert.equal(q.index, own === 'ben' ? m.C.air.score('co2',1205) : undefined)
    const html = pulseView(m).puls()
    assert.ok(html.includes(own === 'ben' ? 'Luft '+Math.round(q.index) : 'Haus '+Math.round(house.index)))
    airAction({m,show(){}},'luft')
    assert.equal(m.S.aqRoom,own === 'mia' ? null : own)
    assert.ok(airView(m).includes(own === 'ben' ? 'Ben' : 'Gesamtes Haus'))
    m.S.aqTab=1
    assert.equal(airView(m).match(/data-action="aqRoom:([^"]+)/)[1],own)
    m.S.aqTab=2
    assert.equal(airView(m).match(/data-action="aqRoom:([^"]+)/)[1],own)
    assert.equal(airNow(m).index,house.index)
  }
  const mia = m.C.air.rooms.find(r => r.id === 'mia')
  mia.co2 = 'sensor.test_mia'
  m.S.entities[mia.co2] = {state:'800',attributes:{}}
  assert.match(pulseView(m).puls(), /Luft 50/)
  airAction({m,show(){}},'luft')
  assert.equal(m.S.aqRoom,'mia')
  assert.match(airView(m), /Mia · Index/)
  m.S.entities[mia.co2].state='unavailable'
  assert.match(pulseView(m).puls(), /Luft –/)
})
