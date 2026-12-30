import test from 'node:test'
import assert from 'node:assert/strict'
import {setupLights,openLights,lightView,lightAction} from '../src/light-sheet.js'
import {applyLayout,layoutRooms} from '../src/light-layout.js'
function fixture(admin=true) {
  const C={rooms:[{id:'one',name:'A',lights:['light.a','light.b'],extras:[],cover:'cover.a'},
    {id:'two',name:'B',lights:['switch.lamp'],extras:[]}]}
  setupLights(C,[{entity_id:'light.c',area_id:'two'}],[],[],[],{'light.c':{attributes:{}},'switch.fan':{attributes:{}}})
  applyLayout(C,{revision:1,layout:{}})
  const calls=[]
  const host={m:{C,S:{online:true},esc:String,state:()=> 'off',attr:()=>({}),level:()=>0,missing:()=>false,num:()=>0},
    hass:{user:{is_admin:admin},callWS:async q=>{calls.push(q);return {layout:q.layout,revision:2}}},queue(){}}
  openLights(host)
  return {C,host,calls}
}
test('shared view keeps covers and does not change automation rooms or add unrelated switches',()=>{
  const {C}=fixture()
  const layout={hidden:['light.a'],shown:['light.c','switch.unknown'],rooms:{'light.b':'two'},
    order:['two','one'],devices:['light.c','light.b','switch.lamp']}
  applyLayout(C,{layout,revision:3})
  assert.deepEqual(C.lightRooms.map(r=>r.id),['two','one'])
  assert.deepEqual(C.lightRooms[0].lights,['light.c','light.b','switch.lamp'])
  assert.deepEqual(C.lightRooms[1].covers,['cover.a'])
  assert.deepEqual(C.rooms[0].lights,['light.a','light.b'])
  applyLayout(C,{layout:{},revision:2})
  assert.equal(C.lightRooms[0].id,'two')
  assert.deepEqual(layoutRooms(C,{}).map(r=>r.lights),[['light.a','light.b'],['switch.lamp']])
})
test('only admins have the editor, including direct actions',async()=>{
  const {host,calls}=fixture(false)
  assert.doesNotMatch(lightView(host),/ls:edit/)
  await lightAction(host,'edit')
  assert.equal(host.lightSheet.editor,undefined)
  assert.equal(calls.length,0)
})
test('edits are staged until saved and reset restores defaults',async()=>{
  const {host,C,calls}=fixture()
  assert.match(lightView(host),/ls:edit/)
  await lightAction(host,'edit')
  await lightAction(host,'choose','0')
  assert.match(lightView(host),/data-grip="light.a"/)
  await lightAction(host,'visible','light.a')
  assert.equal(C.lightRooms[0].lights.length,2)
  await lightAction(host,'commit')
  assert.deepEqual(calls[0],{type:'haus_panel/light_layout',revision:1,layout:{hidden:['light.a']}})
  assert.deepEqual(C.lightRooms[0].lights,['light.b'])
  await lightAction(host,'edit')
  await lightAction(host,'reset')
  await lightAction(host,'reset')
  assert.deepEqual(host.lightSheet.editor.layout,{})
  assert.equal(calls.length,1)
})
test('add picker excludes duplicates, preserves selection across searches and stages the destination',async()=>{
  const {C,host,calls}=fixture()
  const action=(a,id)=>lightAction(host,a,id)
  await action('edit')
  await action('visible','light.b')
  await action('choose','0')
  await action('add')
  assert.match(lightView(host),/ls:pick:light.c/)
  assert.doesNotMatch(lightView(host),/ls:pick:light.a/)
  await action('pick','light.c')
  host.lightSheet.editor.picker.query = 'light.b'
  assert.doesNotMatch(lightView(host),/ls:pick:light.c/)
  await action('pick','light.b')
  await action('addPicked')
  assert.equal(calls.length,0)
  assert.deepEqual(C.lightRooms[0].lights,['light.a','light.b'])
  await action('commit')
  assert.deepEqual(C.lightRooms[0].lights,['light.a','light.b','light.c'])
  assert.deepEqual(calls[0].layout.shown,['light.c'])
  assert.equal(calls[0].layout.rooms['light.c'],'one')
})
test('switches require explicit selection, persist, and use plain on/off commands',async()=>{
  const {C,host,calls}=fixture()
  const action=(a,id)=>lightAction(host,a,id)
  await action('edit')
  assert.doesNotMatch(lightView(host),/switch.fan/)
  await action('choose','0')
  await action('add')
  assert.doesNotMatch(lightView(host),/ls:pick:switch.fan/)
  await action('domain','switch')
  assert.match(lightView(host),/ls:pick:switch.fan/)
  assert.doesNotMatch(lightView(host),/ls:pick:light.c|ls:pick:switch.lamp/)
  await action('pick','switch.fan')
  await action('addPicked')
  assert.equal(C.lightRooms[0].lights.includes('switch.fan'),false)
  await action('commit')
  assert.deepEqual(calls[0].layout.shown,['switch.fan'])
  assert.deepEqual(C.lightRooms[0].lights,['light.a','light.b','switch.fan'])
  const sent=[]
  host.ops={act:(...args)=>sent.push(args)}
  await action('tap','switch.fan')
  host.m.state=()=> 'on'
  await action('tap','switch.fan')
  assert.deepEqual(sent,[['switch.fan','turn_on',{},'on'],['switch.fan','turn_off',{},'off']])
})
test('reserved relays, vehicle switches and configuration entities stay out of the picker',()=>{
  const c={rooms:[],gate:{relay:'switch.gate'},lightExclusions:new Set(['switch.car'])}
  setupLights(c,[{entity_id:'switch.settings',entity_category:'config'}],[],[],[],
    {'switch.gate':{},'switch.car':{},'switch.settings':{},'switch.lamp':{}})
  assert.deepEqual(Object.keys(c.lightSources),['switch.lamp'])
  assert.deepEqual(layoutRooms(c,{},true),[])
})
