import test from 'node:test'
import assert from 'node:assert/strict'
import {setupAction,setupView} from '../src/spotify-setup.js'

function fixture() {
  const calls = []
  const user = {user_id:'ma1',username:'first',enabled:true,role:'user'}
  const link = {provider_type:'homeassistant',provider_user_id:'ha1',user_id:'ma1'}
  const replies = {
    'auth/me':user,'auth/user/providers':[link],'config/providers':[],
    'config/providers/setup':{type:'external',flow_id:'flow',step_id:'authenticate',url:'https://accounts.spotify.com/authorize?x=1&y=2'},
  }
  const view = {setup:true,id:'room',call:async (cmd,data)=>{
    calls.push([cmd,data])
    return replies[cmd]
  }}
  const host={detail:['media','room'],queue(){},hass:{user:{id:'ha1'}},
    m:{C:{musicUser:'ha1'},S:{library:view,mpTab:'library'},esc:s=>s.replaceAll('&','&amp;')}}
  let opened=false
  const run = async action=>{
    await setupAction(host,action,()=>{opened=true})
    clearTimeout(view.timer)
    return opened
  }
  return {host,view,replies,run,user,link,calls}
}

test('Spotify sign-in, explicit Soloist permission, pairing and private finish',async()=>{
  const {host,view,replies,run,calls}=fixture()
  assert.match(setupView(host.m),/Spotify verbinden/)
  await run('start')
  assert.match(setupView(host.m),/accounts.spotify.com\/authorize\?x=1&amp;y=2/)
  const step = (step_id,type='form')=>({type,step_id,flow_id:'flow'})
  replies['config/flows/get']=step('playback_backend')
  replies['config/flows/submit']=step('soloist_terms')
  await run('poll')
  assert.deepEqual(calls.at(-1)[1].values,{playback_backend:'soloist'})
  assert.match(setupView(host.m),/Download und Updates erlauben/)
  replies['config/flows/submit']=step('soloist_api_key')
  await run('agree')
  assert.deepEqual(calls.at(-1)[1].values,{soloist_download_consent:true})
  const field={value:'fake-input-for-test'}
  host.$=()=>field
  replies['config/flows/submit']=step('soloist_pairing','progress')
  await run('key')
  assert.equal(field.value,'')
  assert.doesNotMatch(JSON.stringify(view),/fake-input-for-test/)
  assert.match(setupView(host.m),/Music Assistant Pairing/)
  replies['config/flows/get']=step('developer_optin')
  await run('poll')
  replies['config/flows/submit']=step('done','finish')
  assert.equal(await run('finish'),true)
  assert.deepEqual(calls.at(-1)[1].values,{use_developer_key:false})
})

test('no account creation for wrong link, admin or existing personal source',async()=>{
  for (const reason of ['link','admin','existing']) {
    const {user,link,view,replies,run,calls}=fixture()
    if(reason==='link') link.provider_user_id='ha2'
    if(reason==='admin') user.role='admin'
    if(reason==='existing') replies['config/providers']=[{access:{owner:user.user_id}}]
    await run('start')
    assert.ok(view.problem)
    assert.ok(!calls.some(([cmd])=>cmd==='config/providers/setup'))
  }
})

test('cancel aborts setup, rejects external non-Spotify links and prevents account switches',async()=>{
  const {host,view,replies,run,calls}=fixture()
  await run('start')
  await run('cancel')
  assert.equal(calls.at(-1)[0],'config/flows/abort')
  assert.equal(view.step,null)
  replies['config/providers/setup'].url='https://invalid.example/'
  await run('start')
  assert.doesNotMatch(setupView(host.m),/invalid.example/)
  host.hass.user.id='ha2'
  const count=calls.length
  await run('start')
  assert.equal(calls.length,count)
})
