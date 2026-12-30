import test from 'node:test'
import assert from 'node:assert/strict'
import {energyConfig} from '../src/discovery.js'
import {energyDays,energySheet,loadEnergyDays} from '../src/energy-history.js'
import {model} from '../src/model.js'
import base from '../src/config.js'
import {energyView} from '../src/screens/energie.js'

const C=energyConfig({energy_sources:[
  {type:'solar',stat_energy_from:'roof'},
  {type:'solar',stat_energy_from:'shed'},
  {type:'grid',stat_energy_from:'buy',stat_energy_to:'sell'},
  {type:'battery',stat_energy_to:'in',stat_energy_from:'out',stat_soc:'soc'}
]})
test('Completed HA days preserve midnight across DST, meter directions, zero and gaps',()=>{
  const start=Date.parse('2026-03-28T23:00Z')
  const rows={soc:[{start,min:20,max:90}]}
  for(const [id,change] of Object.entries({roof:5,shed:1,buy:3,sell:0,in:2,out:1}))
    rows[id]=[{start,change},{start:start+23*3600000,change:99}]
  const days=energyDays(rows,[...C.meterGroups,...C.batteryMeters],C.battery,'Europe/Berlin',start+24*3600000)
  assert.equal(days.length,7)
  assert.deepEqual(days[0],{key:'2026-03-29',solar:[6],house:[9],grid:[3,0],battery:[2,1],range:[20,90]})
  assert.ok(Number.isNaN(days[1].house[0]))
  const m=model({...base,rooms:[],suggestions:[],...C})
  m.S.energyHistory={days}
  const html=energyView(m).energy()
  for(const id of ['solar','house','battery','grid']){
    assert.ok(html.includes('data-action="energyDays:'+id+'"'))
    assert.match(energySheet(m,id),/1 von 7 Tagen/)
  }
  assert.match(energySheet(m,'grid'),/Einspeisung 0,00 kWh/)
})
test('Daily recorder request retries errors, shares results and uses inverter for roof only',async()=>{
  const S={online:true}
  let count=0
  const host={m:{C:{meterGroups:[['sensor.energy_pv','shed'],[],[]]},S},hass:{
    config:{time_zone:'UTC'},states:{'sensor.inverter_tagesertrag':{attributes:{unit_of_measurement:'kWh'}}},
    async callWS(q){
      if(++count===1)throw Error()
      assert.equal(q.period,'day')
      const row=change=>[{start:Date.now()-86400000,change}]
      return {'sensor.energy_pv':row(53000),'sensor.inverter_tagesertrag':row(2),shed:row(1)}
    }
  }}
  await loadEnergyDays(host)
  assert.ok(S.energyHistory.error)
  await loadEnergyDays(host)
  await loadEnergyDays(host)
  assert.equal(count,2)
  assert.deepEqual(S.energyHistory.days[0].solar,[3])
})
