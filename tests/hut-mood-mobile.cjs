const {webkit}=require('playwright-core')
const assert=require('node:assert/strict')
;(async()=>{
 const b=await webkit.launch()
 try{
  const p=await b.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true})
  const errors=[]
  p.on('pageerror',err=>errors.push(err.message))
  const scenes=['kraftsport','pfeifen','regen','kaffee','willkommen','huepfen']
  await p.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><style>body{display:grid;grid-template-columns:1fr 1fr;background:#292139}</style>'+scenes.map(scene=>'<haus-huettchen preview mood="fein" scene="'+scene+'" context=\'{"motionScore":3}\'></haus-huettchen>').join(''))
  await p.addScriptTag({path:'custom_components/haus_panel/frontend/haus-panel.js',type:'module'})
  await p.waitForTimeout(600)
  const state=()=>p.locator('haus-huettchen').evaluateAll(huts=>huts.map(el=>[
    el.current,getComputedStyle(el.svg.querySelector('.subdued')).display,
    el.svg.getAnimations({subtree:true}).find(a=>a.animationName)?.playbackRate]))
  if(process.env.MOOD_SCREEN)await p.screenshot({path:process.env.MOOD_SCREEN})
  assert.deepEqual(await state(),scenes.map(s=>[s,'inline',0.68]))
  await p.locator('haus-huettchen').evaluateAll(huts=>huts.forEach(el=>el.setAttribute('context','{"motionScore":7}')))
  await p.waitForTimeout(300)
  assert.deepEqual(await state(),scenes.map(s=>[s,'none',1]))
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})()
