import test from 'node:test'
import assert from 'node:assert/strict'
import config from '../src/config.js'
import { demo } from '../src/demo.js'
import { model } from '../src/model.js'
import {
  advance, bindVent,
  ringMinutes,
  configureVent,
  ventState,
  ventilation,
  ventAction,
  syncVent,
  rising,
  staleAir,
} from '../src/ventilation.js'
function fixture(t, mode = 'suggestion') {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const m = model({ ...structuredClone(config), demoVent: mode })
  demo(m)
  m.S.demo = false
  m.S.online = true
  const calls = []
  return {
    m,
    calls,
    v: m.C.vent,
    isConnected: true,
    hass: { config: {}, callService: async (...args) => calls.push(args) },
    queue() {},
    toast() {},
  }
}
test('Ring rastet ein und schlägt nicht um', () => {
  for (const n of [15, 30, 45, 60, 90, 120]) assert.equal(ringMinutes(n * 3 - 8), n)
  assert.equal(advance(358, 358, 5), 360)
  assert.equal(advance(2, 2, 355), 0)
  assert.equal(ringMinutes(1), 0)
})
test('HAUS-OPS übernimmt nur vollständige Stufenprofile', (t) => {
  const { v } = fixture(t),
    c = { vent_minutes: 45, vent_max: 30 }
  configureVent(c, { ventilation: { ...v, voltage: 'fan.demo' } }, {})
  assert.equal(c.vent, undefined)
  configureVent(c, { ventilation: v }, {})
  assert.equal(c.vent.turbo, 30)
})
test('Vorschlag ab zwanzig Minuten Anstieg und zwei Stunden Pause', (t) => {
  const h = fixture(t),
    now = Date.now()
  const samples = [1010, 1100, 1240].map((n, i) => [now - (2 - i) * 600000, n])
  assert.equal(rising(samples, now), 20)
  samples[2][1] = 1090
  assert.equal(rising(samples, now), 0)
  assert.match(staleAir(h.m), /Luft verbraucht/)
  ventAction(h, 'dismiss')
  assert.equal(staleAir(h.m, h.v.dismissed - 1), '')
  assert.ok(staleAir(h.m, h.v.dismissed))
})
test('Turbo nutzt nur den vorhandenen Timer und kehrt zurück', async (t) => {
  const h = fixture(t)
  ventAction(h, 'boost')
  assert.equal(ventState(h.m).minutes, 20)
  t.mock.timers.tick(600)
  await Promise.resolve()
  assert.deepEqual(h.calls, [['timer', 'start', { entity_id: h.v.timer, duration: 1200 }]])
  const timer = h.m.S.entities[h.v.timer]
  timer.state = 'active'
  timer.attributes.finishes_at = new Date(Date.now() + 1200000).toISOString()
  syncVent(h)
  assert.equal(h.v.job, undefined)
  assert.equal(ventState(h.m).level, 4)
  timer.state = 'idle'
  assert.equal(ventState(h.m).level, 2)
})
test('Stufenwechsel bündelt, beendet zuerst den Timer und nutzt keine fan-Dienste', async (t) => {
  const h = fixture(t, 'running')
  ventAction(h, '3')
  ventAction(h, '1')
  t.mock.timers.tick(599)
  assert.equal(h.calls.length, 0)
  t.mock.timers.tick(1)
  await Promise.resolve()
  assert.deepEqual(h.calls, [
    ['timer', 'cancel', { entity_id: h.v.timer }],
    ['input_button', 'press', { entity_id: h.v.buttons[1] }],
  ])
  t.mock.timers.tick(5000)
  assert.ok(h.v.error)
  assert.equal(ventState(h.m).minutes, 25)
})
test('Offline sperrt alle Stufen und behält die letzte Anzeige', (t) => {
  const h = fixture(t, 'offline')
  assert.match(ventilation(h), /zuletzt Stufe 1/)
  for (const a of ['toggle', 'boost', '1', 'stop']) ventAction(h, a)
  t.mock.timers.tick(600)
  assert.deepEqual(h.calls, [])
})

import { configure } from '../src/discovery.js'
test('CO₂ warning respects explicit room despite a misleading station prefix', t => {
  const {m,v}=fixture(t)
  const shared='sensor.wohnzimmer_demo_main_co2'
  const child='sensor.wohnzimmer_demo_secondary_co2'
  const areas=['Wohnzimmer','Küche','Ben'].map(name=>({name,area_id:name.toLowerCase()}))
  const profile={ light_selection_saved:true, air_quality:{roomSensors:{
    'Wohn- & Esszimmer':{co2:shared}, Küche:{co2:shared}, Ben:{co2:child},
  }}}
  const states={
    [shared]:{state:'679',attributes:{device_class:'carbon_dioxide'}},
    [child]:{state:'2499',attributes:{device_class:'carbon_dioxide'}},
  }
  const registry=Object.keys(states).map(entity_id=>({entity_id}))
  const c=configure({states},{},areas,[],registry,{},{profile})
  Object.assign(m.S.entities,states)
  m.C.airSources=c.airSources
  v.co2=child
  v.trends={[child]:25}
  assert.equal(staleAir(m),'')
  states[child].state='2500'
  assert.match(staleAir(m),/Ben · CO₂/)
  assert.equal(c.airSources[shared],'Wohnzimmer')
})
test('Aus mit 0 V beendet Turbo und nutzt den Aus-Taster', async (t) => {
  const h = fixture(t, 'running')
  assert.match(ventilation(h), /<b>Aus<\/b><small>0 V<\/small>/)
  ventAction(h, '0')
  t.mock.timers.tick(600)
  await Promise.resolve()
  assert.deepEqual(h.calls, [
    ['timer', 'cancel', { entity_id: h.v.timer }],
    ['input_button', 'press', { entity_id: h.v.buttons[0] }],
  ])
  h.m.S.entities[h.v.timer].state = 'idle'
  h.m.S.entities[h.v.voltage].state = '0'
  syncVent(h)
  assert.equal(ventState(h.m).level, 0)
  const html = ventilation(h)
  assert.match(html, /aria-valuenow="0" aria-valuetext="Aus 0 V"/)
  assert.match(html, /vent-strength/)
  assert.deepEqual([...html.split('class="vent-strength"')[1].split('</div>')[0].matchAll(/<\/b><small>(.*?)<\/small>/g)].map(x => x[1]),
    ['0 V', '80 V', '150 V', '175 V', '230 V', '20 min'])
})
test('Stärkeleiste unterscheidet Max und Turbo und sendet erst nach Loslassen', async t => {
  const h = fixture(t)
  const handlers = {}
  h.shadowRoot = { addEventListener: (key, fn) => { handlers[key] = fn } }
  h.haptic = () => {}
  bindVent(h)
  const bar = {
    matches: selector => selector === '.vent-strength' || selector === '[role=slider]',
    closest: selector => selector.includes('.vent-strength') ? bar : null,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 360, height: 56 }),
    setPointerCapture() {},
  }
  const event = { target: bar, button: 0, isPrimary: true, clientX: 270, clientY: 28, pointerId: 1 }
  handlers.pointerdown(event)
  assert.deepEqual(h.v.preview, { level: 4, minutes: 0 })
  event.clientX = 330
  handlers.pointermove(event)
  assert.deepEqual(h.v.preview, { minutes: 20 })
  assert.equal(h.v.job, undefined)
  handlers.pointerup(event)
  t.mock.timers.tick(600)
  await Promise.resolve()
  assert.deepEqual(h.calls, [['timer', 'start', { entity_id: h.v.timer, duration: 1200 }]])
})
