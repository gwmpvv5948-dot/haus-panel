// Local WebKit integration test. Serve the built bundle in an isolated simulated HA page.
const { webkit } = require('playwright-core')
const assert = require('node:assert/strict')
;(async () => {
  const b = await webkit.launch({ headless: true })
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    })
    p.setDefaultTimeout(4000)
    const errors = []
    p.on('pageerror', (err) => {
      errors.push(err)
      console.error(err)
    })
    await p.route('**/*', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0"><haus-panel></haus-panel></body>',
      }),
    )
    await p.goto('http://localhost/haus')
    await p.addScriptTag({
      path: 'custom_components/haus_panel/frontend/haus-panel.js',
      type: 'module',
    })
    await p.evaluate(() => customElements.whenDefined('haus-panel'))
    const init = () =>
      p.evaluate(() => {
        const h = document.querySelector('haus-panel')
        h.panel = { config: { demo: true, url_path: 'haus' } }
        h.narrow = true
        h.route = { path: '/puls' }
        h.hass = {
          language: 'de',
          states: {},
          user: { name: 'Alex' },
          config: { time_zone: 'Europe/Berlin' },
        }
      })
    await init()
    await p.waitForTimeout(800)
    await p.evaluate(()=>{
      const h=document.querySelector('haus-panel'), m=h.m
      for(const id of m.C.locks) m.S.entities[id].state='locked'
      for(const id of m.contacts) m.S.entities[id].state='off'
      m.life.traits={}
      h.queue()
    })
    await p.waitForTimeout(300)
    const diary=p.locator('.hut-diary')
    const anchor=await diary.boundingBox()
    const ring=await p.locator('.hut').boundingBox()
    assert.ok(Math.abs(anchor.x+anchor.width/2-ring.x-ring.width/2)<1)
    assert.ok(Math.abs(anchor.y+anchor.height/2-ring.y-ring.height)<2)
    const curls=await p.evaluate(()=>{
      const host=document.querySelector('haus-panel')
      host.action('hutPet')
      const locks=host.shadowRoot.querySelector('.hut haus-huettchen').svg.querySelectorAll('.roof-lock')
      return [...locks].filter(lock=>lock.getAnimations().length).length
    })
    assert.equal(curls,10)
    const balloon=p.locator('.hut .hut-cloud')
    await balloon.waitFor()
    await p.waitForTimeout(700)
    assert.deepEqual(await diary.boundingBox(),anchor)
    const {petThoughts}=await import('../src/hut-pet-thoughts.js')
    assert.ok(petThoughts.includes(await balloon.textContent()))
    // A scene change appends the new base figure after the thought pose.
    const visibleFigures=await p.locator('.hut haus-huettchen').evaluate(el=>{
      const root=el.shadowRoot
      if(!root.querySelector('.pondering')) throw Error('Missing thought pose')
      const count=()=>[...root.children].filter(e=>e.matches('svg,.stage,.fallen') &&
        getComputedStyle(e).visibility==='visible' && getComputedStyle(e).display!=='none').length
      const before=count()
      el.show(el.current)
      return [before,count()]
    })
    assert.deepEqual(visibleFigures,[1,1])
    await balloon.tap()
    await p.waitForTimeout(500)
    assert.ok(!petThoughts.includes(await balloon.textContent()))
    await p.evaluate(()=>{
      const h=document.querySelector('haus-panel')
      h.m.hut.sensors=['binary_sensor.water']
      h.m.S.entities['binary_sensor.water']={state:'on',attributes:{friendly_name:'Wasser Keller'}}
      h.queue()
    })
    await balloon.waitFor({state:'detached'})
    assert.deepEqual(await diary.boundingBox(),anchor)
    await p.evaluate(()=>document.querySelector('haus-panel').show('hutLife'))
    assert.equal(await p.locator('[data-action="detail:hutChat"]').count(),0)
    await p.locator('[data-action="trial:start"]').tap()
    const wind=async(key,value)=>{
      await p.locator('[data-trial="'+key+'"]').evaluate((el,n)=>{
        el.value=n
        el.dispatchEvent(new Event('input',{bubbles:true,composed:true}))
      },value)
      await p.waitForTimeout(300)
      return p.locator('.hut-test haus-huettchen').evaluate(el=>{
        const curl=el.svg.querySelector('.wind-lock')
        const animations=curl.getAnimations()
        return [new DOMMatrix(getComputedStyle(curl).transform).m41,animations.length]
      })
    }
    assert.ok((await wind('wind',55))[0]>0)
    assert.ok((await wind('bearing',90))[0]<0)
    assert.equal((await wind('gust',100))[1],1)
    assert.equal((await wind('wind',0))[1],1)
    assert.equal((await wind('gust',0))[1],0)
    await p.locator('[data-action="thought:test"]').tap()
    const sample=p.locator('.hut-test .hut-cloud')
    await sample.waitFor()
    const {voices}=await import('../src/hut-tone.js')
    for(const [score,key] of [[2,'sour'],[9,'sweet']]){
      await p.locator('[data-trial="motionScore"]').evaluate((el,n)=>{
        el.value=n
        el.dispatchEvent(new Event('input',{bubbles:true,composed:true}))
      },score)
      await p.locator('[data-action="thought:test"]').tap()
      await p.waitForTimeout(300)
      assert.ok(voices[key].includes(await sample.textContent()),await sample.textContent())
    }
    await sample.waitFor({state:'detached',timeout:8000})
    assert.equal(errors.length,0)
    console.log('Thoughts, tap, alarm priority and test mode OK')
  }finally{await b.close()}
})()
