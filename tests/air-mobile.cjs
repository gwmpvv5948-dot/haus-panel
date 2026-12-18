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
    await p.evaluate(async () => {
      await customElements.whenDefined('haus-panel')
      const el = document.querySelector('haus-panel')
      el.panel = { config: { demo: true, demoVent: 'normal', url_path: 'haus' } }
      el.narrow = true
      el.route = { path: '/puls' }
      el.hass = {
        language: 'de',
        states: {},
        user: { name: 'Alex' },
        config: { time_zone: 'Europe/Berlin' },
      }
    })
    const tap = (action) =>
      p
        .locator('[data-action="' + action + '"]')
        .first()
        .tap()
    async function view(name) {
      await p.waitForTimeout(360)
      const overflow = await p.locator(name === 'Puls' ? '.page' : 'dialog .aq').evaluate((x) => x.scrollWidth - x.clientWidth)
      assert.ok(overflow <= 1, name + ' overflow ' + overflow)
      if (process.env.AIR_PREVIEW)
        await p.screenshot({ path: process.env.AIR_PREVIEW + '/' + name + '.png' })
    }
    await p.locator('.aq-orb').waitFor()
    await view('Puls')
    await tap('luft')
    await view('Jetzt')
    await tap('aqTab:1')
    await view('Raeume')
    await tap('aqRoom:arbeitszimmer')
    await view('Verlauf')
    await tap('aqTable')
    await p.locator('.aq-scroll').waitFor()
    assert.equal(await p.locator('.aq-scroll tbody tr').count(), 288)
    for (const action of ['luft', 'ventSheet', 'heat', 'ac', 'details']) {
      console.log(action)
      if (action !== 'luft') await tap(action)
      await p.waitForTimeout(400)
      const grip = await p.locator('dialog .sheet-grip').boundingBox()
      const x = grip.x + grip.width / 2,
        y = grip.y + 9
      await p.mouse.move(x, y)
      await p.mouse.down()
      await p.mouse.move(x, y + 100, { steps: 6 })
      await p.mouse.up()
      await p.locator('dialog').waitFor({ state: 'hidden' })
    }
    assert.equal(errors.length, 0)
    console.log('Air views, table and overlay gestures passed')
  } finally {
    await b.close()
  }
})()
