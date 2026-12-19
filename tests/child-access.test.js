import test from 'node:test'
import assert from 'node:assert/strict'
import { restrictRooms, childHass, childRoom } from '../src/child-access.js'

test('Linked person takes precedence over display name and EG excludes garage', async () => {
  const calls = []
  const hass = {
    user: {id:'123',name:'Ben'},
    states: {'person.mia': {attributes:{user_id:'123'}}},
    callService: (...args) => calls.push(args),
    callWS: msg => calls.push(msg),
  }
  const childRooms = {mia:'climate.example'}
  assert.equal(childRoom(hass, childRooms), 'mia')
  const areas = ['garten','garage','mia','ben'].map((area_id,i) => ({
    area_id, floor_id:i < 2 ? 'erdgeschoss' : 'og',
  }))
  const ids = ['light.ok','light.other','switch.gate','switch.sonos','media_player.radio','light.group','light.unknown']
  const registry = ids.map(entity_id => ({entity_id,device_id:'d'}))
  registry[1].area_id = 'ben'
  registry[6].device_id = null
  for (const id of ids) hass.states[id] = {attributes:{}}
  hass.states['light.group'].attributes.entity_id = ids.slice(0,2)
  const config = {childRooms,gate:{relay:'switch.gate'},rooms:areas.map(a=>({
    id:a.area_id,lights:a.area_id==='garten'?ids:[],extras:[],
  }))}
  restrictRooms(config,hass,areas,[{id:'d',area_id:'garten'}],registry)
  assert.deepEqual(config.rooms.map(r=>r.id),['mia','garten'])
  assert.deepEqual([...config.child.allowed],['light.ok'])
  const api=childHass(hass,config.child)
  const data={entity_id:'light.ok'}
  await api.callService('light','turn_on',data)
  await assert.rejects(api.callService('light','turn_on',data,{area_id:'garage'}))
  await assert.rejects(api.callService('light','turn_on',{...data,device_id:'d'}))
  await assert.rejects(api.callService('light','turn_on',{entity_id:ids}))
  await assert.rejects(api.callWS({type:'haus_panel/sleep'}))
  await assert.rejects(api.callWS({type:'call_service',domain:'cover',service:'open_cover'}))
  assert.equal(calls.length,1)
  assert.equal(childHass(hass,undefined),hass)
})
