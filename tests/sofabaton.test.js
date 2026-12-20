import test from 'node:test'
import assert from 'node:assert/strict'
import {sofaPanel,updateSofa} from '../src/sofabaton.js'

test('SofaBaton respects panel permissions, child mode and local module path',()=>{
  const spec={name:'sofabaton-x-panel',module_url:'/sofabaton_x1s/www/sidebar-panel.js?v=1.2.3'}
  const p={config:{_panel_custom:spec}}
  const h={user:{id:'demo'},panels:{'sofabaton-x':p}}
  assert.equal(sofaPanel(h,{}),p)
  assert.equal(sofaPanel(h,{child:{}}),undefined)
  assert.equal(sofaPanel(h,{demo:true}),undefined)
  assert.equal(sofaPanel({user:h.user},{}),undefined)
  p.require_admin=true
  assert.equal(sofaPanel(h,{}),undefined)
  h.user.is_admin=true
  assert.equal(sofaPanel(h,{}),p)
  spec.module_url='https://invalid.example/sidebar-panel.js'
  assert.equal(sofaPanel(h,{}),undefined)
})
test('disconnect closes the remote',()=>{
  let closed=false
  updateSofa({sofa:{dismiss(){closed=true}}},null)
  assert.ok(closed)
})

import {showSofa,lookupSofa} from '../src/sofabaton.js'
test('mobile navigation resolves missing sidebar data through authenticated HA panels',async()=>{
  const panel={config:{_panel_custom:{name:'sofabaton-x-panel',module_url:'/sofabaton_x1s/www/sidebar-panel.js?v=1'}}}
  let renders=0
  const hass={user:{id:'demo'},connection:{},services:{sofabaton_x1s:{}},callWS:async msg=>{
    assert.equal(msg.type,'get_panels')
    return {'sofabaton-x':panel}
  }}
  const C={}
  assert.equal(showSofa(hass,C),true)
  assert.equal(showSofa(hass,{child:{}}),false)
  assert.equal(showSofa(hass,{demo:true}),false)
  await lookupSofa({hass,m:{C},queue(){renders++}})
  assert.equal(renders,1)
  assert.equal(sofaPanel(hass,C),panel)
  assert.equal(sofaPanel({...hass,connection:{}},C),undefined)
  assert.equal(sofaPanel({...hass,user:{id:'other'}},C),undefined)
  panel.require_admin=true
  assert.equal(sofaPanel(hass,C),undefined)
})
test('TV remains visible while mobile HA loads services and panels',()=>{
  const h={user:{id:'demo'},config:{components:['sofabaton_x1s']}}
  assert.equal(showSofa(h,{}),true)
  assert.equal(showSofa(h,{child:{}}),false)
  assert.equal(showSofa({...h,panels:{'sofabaton-x':{require_admin:true}}},{}),false)
  assert.equal(showSofa({...h,config:{}},{}),false)
})
