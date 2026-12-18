// Local WebKit integration test. Serve the built bundle in an isolated simulated HA page.
const { webkit } = require('playwright-core')
const assert = require('node:assert/strict')
;(async () => {
  const b = await webkit.launch({ headless: true })
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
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
    await p.addScriptTag({ path: 'custom_components/haus_panel/frontend/haus-panel.js', type: 'module' })
    await p.evaluate(()=>customElements.whenDefined('haus-panel'))
    const init=()=>p.evaluate(()=>{
      const h=document.querySelector('haus-panel')
      h.panel={config:{demo:true,url_path:'haus'}}
      h.narrow=true
      h.route={path:'/puls'}
      h.hass={language:'de',states:{},user:{name:'Alex'},config:{time_zone:'Europe/Berlin'}}
    })
    await p.waitForTimeout(900)
    const durations = () => p.locator('.splash i').evaluateAll(nodes =>
      nodes.map(el => parseFloat(getComputedStyle(el).animationDuration)))
    assert.deepEqual(await durations(), [3.5, 4, 3, 4.5])
    assert.deepEqual(await p.locator('.splash i').evaluateAll(nodes =>
      nodes.map(el => getComputedStyle(el).getPropertyValue('--color').trim().slice(0,7))),
      ['#FF8A4C', '#7A5CFF', '#2EC4B6', '#FF8A4C'])
    await init()
    await p.waitForTimeout(800)
    assert.equal(await p.locator('.boot').count(),0)
    const palettes = {
      puls: ['#FF8A4C', '#7A5CFF', '#2EC4B6', '#FF8A4C'],
      raeume: ['#FFB347', '#E0607E', '#6A5CFF', '#FFB347'],
      energie: ['#FFC94D', '#2E8BFF', '#2EC4B6', '#FFC94D'],
    }
    for (const page of ['puls', 'raeume', 'energie', 'puls']) {
      await p.evaluate(page => document.querySelector('haus-panel').go(page), page)
      await p.waitForTimeout(750)
      assert.deepEqual(await durations(), [11.55, 13.2, 9.9, 14.85])
      assert.deepEqual(await p.locator('.splash i').evaluateAll(nodes =>
        nodes.map(el => getComputedStyle(el).getPropertyValue('--color').trim().slice(0,7))), palettes[page])
      assert.equal(await p.locator('.app').getAttribute('data-page'), page)
      assert.equal(await p.locator('.splash').evaluate(el => getComputedStyle(el).opacity), '0.82')
      assert.equal(await p.locator('.splash').evaluate(x=>x.getAnimations({subtree:true}).length), 4)
      assert.equal(await p.locator('.sky i').first().evaluate(el => getComputedStyle(el).animationPlayState),
        'paused')
    }
    await p.evaluate(()=>document.querySelector('haus-panel').replaceWith(document.createElement('haus-panel')))
    await init()
    await p.waitForTimeout(180)
    assert.equal(await p.locator('.boot').count(),0)
    await p.emulateMedia({reducedMotion:'reduce'})
    await p.evaluate(()=>document.querySelector('haus-panel').replaceWith(document.createElement('haus-panel')))
    await p.waitForTimeout(600)
    assert.equal(await p.locator('.splash').evaluate(x=>x.getAnimations({subtree:true}).length),0)
    await p.locator('.failed .welcome button').waitFor({timeout:9000})
    await p.locator('.welcome button').tap()
    await init()
    await p.waitForTimeout(700)
    assert.equal(await p.locator('.boot').count(),0)
    assert.equal(errors.length,0)
    console.log('ok')
  }finally{await b.close()}
})()
