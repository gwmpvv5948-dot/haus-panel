import test from 'node:test'
import assert from 'node:assert/strict'
import { notes, journalSheet } from '../src/hut-journal.js'
import { syncLife } from '../src/hut-life.js'

test('Daily observations read as one entry with solar readings but no pet counts', () => {
  const rows = notes({ pets: 2, solar: 2.54, rain: true, sun: true, music: 1 })
  assert.equal(rows.length, 3)
  assert.match(rows.join(' '), /Musik.*Regen.*2,54 kWh/)
  assert.doesNotMatch(rows.join(' '), /Rekord/)
})
test('Character shows all six traits and the highest one', () => {
  const sheet = journalSheet({ life: { traits: { cuddly: 7, cozy: 9 } } }, 'character')
  assert.match(sheet, /<strong>Gemütlich<\/strong>/)
  assert.equal(sheet.match(/<progress/g).length, 6)
})
test('Only request diary when open and supported', async () => {
  const calls = []
  const host = {
    options: { life_store: true },
    m: { S: {} },
    isConnected: true,
    queue() {},
    hass: {
      callWS: async (data) => {
        calls.push(data)
        return { traits: {} }
      },
    },
  }
  await syncLife(host)
  host.detail = ['journal', 'days']
  await syncLife(host)
  assert.deepEqual(calls, [{ type: 'haus_panel/life' }, { type: 'haus_panel/life', journal: true }])
})
test('Local story is escaped, facts stay accessible below it',()=>{
  const html=journalSheet({esc:s=>s.replaceAll('<','&lt;'),life:{diary:{today:'2026-12-18',born:'2026-12-17',
    days:[{date:'2026-12-18',story:'Ich <b>freue mich',rain:true,pets:20,shoves:7,plays:3,people:{Kim:{push:7,pet:20,press:4}}}]}}},'days',true)
  assert.match(html,/Ich &lt;b>freue mich/)
  assert.match(html,/Von Hüttchen.*<details>/)
  assert.doesNotMatch(html,/Kim|geschubst|gestreichelt|Spielpausen|gequetscht|-mal/)
})

import {cardSnapshot} from '../src/hut-attention.js'
test('Panel cards exclude server alarms and keep one stable identity per group',()=>{
 const snapshot = title => cardSnapshot([{title,attentionId:'windows',severity:'yellow'},
   {attentionId:'central',severity:'red'}],[{id:'alert.window_gelb',severity:'yellow'}],null,null)
 assert.deepEqual(snapshot('Küche offen'),snapshot('2 Fenster offen'))
 assert.deepEqual(Object.values(snapshot('offen')),[true])
 const html=journalSheet({esc:s=>s,life:{diary:{today:'2026-12-18',born:'2026-12-17',
    days:[{date:'2026-12-18',notices:9,alarms:3,stress:true}]}}},'days',true)
 assert.match(html,/9 neu · 3 Warnungen/)
 assert.match(html,/Stressiger Tag/)
})

test('Evening note is replaced by the completed story without duplicates',()=>{
  const day={date:'2026-12-19',evening_note:'Liebes Tagebuch, meine Bewohner schlafen.'}
  const m={life:{diary:{today:day.date,days:[day]}},esc:x=>x}
  assert.match(journalSheet(m),/meine Bewohner schlafen/)
  day.story='Liebes Tagebuch, meine müden Bewohner gähnen.'
  day.provider='openai'
  const html=journalSheet(m)
  assert.match(html,/meine müden Bewohner gähnen/)
  assert.doesNotMatch(html,/Bewohner schlafen/)
})

import { dailyStats } from '../src/hut-journal.js'
test('Evening stats present recorded ranges and omit missing data',()=>{
  const text=dailyStats({stats_until:'21:00',stats:{co2:[700,2123],noise:[36,48],outside:[-2.1,4],inside:[null,null]}})
  assert.match(text,/bis 21:00 Uhr/)
  assert.match(text,/700–2.123 ppm/)
  assert.match(text,/36–48 dB/)
  assert.match(text,/-2,1–4 °C/)
  assert.doesNotMatch(text,/Temperatur innen/)
  assert.equal(dailyStats({}),'')
})

test('Show measured daily usage including zero door openings',()=>{
  const text=dailyStats({stats:{power:3.56,heat:0.3,water:45,doors:0}})
  for(const item of ['3,56 kWh','0,3 kWh','45 l','Türöffnungen · 0']) assert.ok(text.includes(item))
})

test('Only admins see diary details and no reader sees the provider', () => {
  const day = {date:'2026-12-20', story:'Dämmwolle.', provider:'openai', rain:true, stats:{water:45}, alarms:2}
  const m = {esc:s=>s,life:{sources:{},diary:{today:day.date,born:day.date,days:[day]}}}
  const reader = journalSheet(m, 'days')
  assert.match(reader,/Dämmwolle/)
  assert.doesNotMatch(reader,/OpenAI|<details|Erlebnisse des Tages|Messwerte|Regen|Braucht dich|Quellen für/)
  const admin = journalSheet(m, 'days', true)
  assert.doesNotMatch(admin,/OpenAI/)
  assert.match(admin,/Erlebnisse des Tages/)
  assert.match(admin,/Messwerte/)
})
