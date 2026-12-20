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
          user: { name: 'Robin' },
          config: { time_zone: 'Europe/Berlin' },
        }
      })
    await init()
    await p.waitForTimeout(800)
    await p.evaluate(()=>document.querySelector('haus-panel').action('trial:start'))
    const preview=p.locator('.hut-test haus-huettchen')
    await p.locator('[data-trial=scene]').selectOption('advent')
    await p.waitForTimeout(200)
    assert.deepEqual(await preview.evaluate(e=>{
      const wire=e.svg.querySelector('.roof .advent-wire')
      return [e.svg.querySelectorAll('.advent-wire').length,wire.querySelectorAll('[data-lamp]').length,
        wire.getAnimations({subtree:true}).filter(a=>a.animationName==='ocBlink').length]
    }),[1,6,6])
    for (const id of ['schnee','festschnee','silvester','geburtstag','party','urlaub']) {
      await p.locator('[data-trial=scene]').selectOption(id)
      await p.waitForTimeout(150)
      assert.equal(await preview.evaluate(e=>e.current),id==='festschnee'?'weihnachten':id)
    }
    const result=await preview.evaluate(e=>{
      e.removeAttribute('preview')
      e.setAttribute('context','{}')
      e.setAttribute('mood','alarm')
      const alarm=e.current
      e.setAttribute('context','{"special":"urlaub"}')
      e.setAttribute('mood','fein')
      return [alarm,e.current]
    })
    assert.notEqual(result[0],'urlaub')
    assert.equal(result[1],'urlaub')
    assert.deepEqual(errors,[])
    console.log('Anlässe OK')
  }finally{await b.close()}
})()
