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
      const h=document.querySelector('haus-panel'),m=h.m
      h.hass.user.is_admin=true
      m.C.routine={zone:'Europe/Berlin',shared:true,admin:true}
      m.S.entities['script.huettchen_guten_morgen']={state:'off'}
      m.S.entities['input_datetime.huettchen_morgenroutine_abschluss']={state:'2000-01-01 00:00:00',attributes:{timestamp:946681200}}
      const Original=Date
      window.Date=class extends Original{constructor(...a){super(...(a.length?a:['2026-12-21T06:00Z']))}}
      h.queue()
    })
    const gear=p.locator('.routine-edit')
    await gear.waitFor()
    const size=await gear.boundingBox()
    assert.ok(size.width>=44 && size.height>=44)
    await p.evaluate(()=>{
      const h=document.querySelector('haus-panel')
      h.m.S.entities['input_datetime.huettchen_morgenroutine_abschluss'].attributes.timestamp=+new Date()/1000
      h.queue()
    })
    await gear.waitFor({state:'detached'})
    await p.locator('[data-action="details"]').first().evaluate(e=>e.click())
    await p.locator('[data-action="editRoutine:night"]').waitFor()
    assert.equal(await p.locator('[data-action="editRoutine:morning"]').count(),1)
    await p.evaluate(()=>{
      const h=document.querySelector('haus-panel')
      h.m.S.demo=false
      h.hass.callService=()=>{throw Error('Editing must never run a script')}
    })
    await p.locator('[data-action="editRoutine:night"]').evaluate(e=>e.click())
    assert.equal(new URL(p.url()).pathname,'/config/script/edit/huettchen_gute_nacht')
    await p.evaluate(()=>document.querySelector('haus-panel').action('editRoutine:morning'))
    assert.equal(new URL(p.url()).pathname,'/config/script/edit/huettchen_guten_morgen')
    assert.deepEqual(errors,[])
    console.log('Both gear menus and shared completion OK')
  }finally{await b.close()}
})()
