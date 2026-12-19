const {webkit}=require('playwright-core')
const assert=require('node:assert/strict')
;(async()=>{
 const b=await webkit.launch()
 try{
  const p=await b.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true})
  const errors=[]
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  await p.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><style>body{background:#24203a;color:white}haus-huettchen{width:150px}</style><haus-huettchen mood="fein" scene="tanzen"></haus-huettchen><hut-studio></hut-studio>')
  await p.addScriptTag({path:'custom_components/haus_panel/frontend/haus-panel.js',type:'module'})
  const hut=p.locator('haus-huettchen')
  await p.waitForFunction(()=>document.querySelector('haus-huettchen').svg?.dataset.move)
  const studio=p.locator('hut-studio')
  await studio.getByRole('button',{name:'Mürrisch'}).tap()
  await p.waitForTimeout(300)
  const mouth=()=>studio.evaluate(el=>el.shadowRoot.querySelector('[data-plane=restFace] > path').getAttribute('d'))
  const frown=await mouth()
  assert.ok(Number(frown.split(' ')[1].split('Q')[0])>94)
  await studio.getByRole('button',{name:'Glücklich'}).tap()
  await p.waitForTimeout(150)
  assert.notEqual(await mouth(),frown)
  await hut.evaluate(el=>el.setAttribute('context',JSON.stringify({motionScore:2})))
  await p.waitForTimeout(200)
  assert.equal(await hut.evaluate(el=>el.svg.querySelector('.restFace svg > path').getAttribute('d').split(' ')[1].split('Q')[0]),'98.05')
  const lock=()=>hut.evaluate(el=>getComputedStyle(el.svg.querySelector('.roof-lock')).transform)
  assert.notEqual(await lock(),'none')
  await hut.evaluate(el=>el.setAttribute('context',JSON.stringify({motionScore:7})))
  await p.waitForTimeout(100)
  assert.equal(await lock(),'none')
  const rows=()=>hut.evaluate(el=>[...el.svg.querySelectorAll('.curl-row')].map(r=>r.getAttribute('transform')))
  const first=await rows()
  await p.waitForTimeout(100)
  assert.equal(first.length,4)
  assert.notDeepEqual(await rows(),first)
  const buttons=p.locator('.moves button')
  assert.equal(await buttons.count(),7)
  await hut.evaluate(el=>{
    window.historyMoves=[el.lastMove]
    new MutationObserver(()=>historyMoves.push(el.lastMove)).observe(el.svg,{attributes:true,attributeFilter:['data-move']})
  })
  for(const button of await buttons.all()){
    await button.tap()
    await p.waitForTimeout(380)
    assert.equal(await button.getAttribute('aria-pressed'),'true')
    assert.ok(await p.locator('hut-studio').evaluate(el=>!el.frames.length&&el.scrollWidth<=el.clientWidth))
  }
  const view=()=>studio.evaluate(el=>el.shadowRoot.querySelector('path[fill="url(#body-fein)"]').dataset.view)
  await p.waitForTimeout(340)
  assert.equal(await view(),'back')
  for(const name of ['side','back','front','auto']){
    await studio.locator('.views button[data-view="'+name+'"]').tap()
    await p.waitForTimeout(80)
    if(name!=='auto') assert.equal(await view(),name)
  }
  await p.waitForFunction(()=>historyMoves.length>=7,null,{timeout:28000})
  const moves=await p.evaluate(()=>historyMoves)
  console.log(moves)
  assert.equal(new Set(moves.slice(0,7)).size,7)
  for(const random of [.7,.9]){
    const profiles=await hut.evaluate(async(el,random)=>{
      el.dancer.stop()
      el.moves=['Disco']
      const original=Math.random
      Math.random=()=>random
      try { el.dancer.sync() } finally { Math.random=original }
      const shell=el.svg.querySelector('path[fill="url(#body-fein)"]')
      const face=el.svg.querySelector('.restFace svg')
      const seen=[]
      const start=performance.now()
      while(performance.now()-start<3500){
        await new Promise(requestAnimationFrame)
        const local=shell.getScreenCTM().inverse()
        const center=node=>new DOMPoint(node.cx.baseVal.value,node.cy.baseVal.value).matrixTransform(node.getScreenCTM()).matrixTransform(local)
        for(const arm of el.svg.querySelectorAll('[data-hut-arm]')){
          const path=arm.firstElementChild
          const end=path.getPointAtLength(path.getTotalLength()).matrixTransform(path.getScreenCTM()).matrixTransform(local)
          const hand=center(arm.lastElementChild.firstElementChild)
          if(Math.hypot(end.x-hand.x,end.y-hand.y)>.1) throw Error('Detached hand')
        }
        for(const group of [...face.children].slice(0,2)){
          if(+face.style.opacity===0 || +group.style.opacity===0) continue
          const eye=group.children[1].firstElementChild
          const point=center(eye)
          if(!shell.isPointInFill(point)) throw Error('Detached eye')
          if(Math.abs(point.x-60)>12 && shell.dataset.view==='turning' && +group.style.opacity===1){
            const other=face.children[group===face.firstElementChild?1:0]
            if(+other.style.opacity===0 && seen.at(-1)!==Math.sign(point.x-60)) seen.push(Math.sign(point.x-60))
          }
        }
        if(seen.length && shell.dataset.view==='front') break
      }
      return seen
    },random)
    assert.deepEqual(profiles,random<.8?[1,-1]:[-1,1])
  }
  await hut.evaluate(el=>el.removeAttribute('scene'))
  await p.waitForFunction(()=>!document.querySelector('haus-huettchen').dancer,null,{timeout:5000})
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})()
