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
    const open = () => p.locator('[data-action="details"]').first().click()
    await open()
    await p.waitForTimeout(500)
    await p.screenshot({ path: 'Vorschau/Bereiche-Layer.png' })
    assert.equal(await p.locator('.ar-card').count(), 6)
    assert.match(await p.locator('.ar-body').innerText(), /165 l heute/)
    await p.evaluate(() => {
      const el = document.querySelector('haus-panel'),
        m = el.m
      m.S.entities[m.C.house].state = '456'
      m.S.entities[m.C.car].state = 'unavailable'
      el.queue()
    })
    await p.waitForSelector('.ar-card:has-text("456 W")')
    assert.match(await p.locator('.ar-card').last().innerText(), /–/)
    for (const key of ['security', 'lights', 'heat', 'fan', 'water', 'circuits', 'car']) {
      await p.locator('.ar [data-action="detail:' + key + '"]').click()
      await p.waitForSelector('.ar', { state: 'detached' })
      assert.equal(await p.evaluate(() => document.querySelector('haus-panel').detail[0]), key)
      await p.evaluate(() => document.querySelector('haus-panel').close())
      await open()
    }
    await p.setViewportSize({ width: 320, height: 640 })
    await p.waitForTimeout(450)
    assert.ok(await p.locator('.ar-body').evaluate((e) => e.scrollWidth <= e.clientWidth))
    const grip = await p.locator('.sheet-grip').boundingBox()
    await p.mouse.move(grip.x + 52, grip.y + 10)
    await p.mouse.down()
    await p.mouse.move(grip.x + 52, grip.y + 176, { steps: 10 })
    await p.mouse.up()
    await p.waitForSelector('dialog[open]', { state: 'hidden' })
    assert.deepEqual(errors, [])
  } finally {
    await b.close()
  }
})()
