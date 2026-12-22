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
    await p.route('**/haus_panel_files/vehicle-xray.png', (r) =>
      r.fulfill({ path: 'custom_components/haus_panel/frontend/vehicle-xray.png' }),
    )
    const car = p.locator('.car-orb')
    await car.waitFor()
    await p.waitForTimeout(500)
    assert.ok((await car.boundingBox()).x > 195)
    if (process.env.FLEET_PREVIEW) await p.screenshot({ path: 'Vorschau/Puls-Fahrzeug.png' })
    await car.click()
    assert.equal(await p.locator('.ftabs .active').textContent(), 'Fahrzeug')
    assert.equal(await p.locator('.fleet h1').evaluate((el) => getComputedStyle(el).outlineStyle), 'none')
    await p.keyboard.press('Tab')
    await p.locator('.fback').focus()
    assert.equal(await p.locator('.fback').evaluate((el) => getComputedStyle(el).outlineStyle), 'solid')
    const wake = p.locator('.fwake')
    const online = () =>
      p.evaluate(() => document.querySelector('haus-panel').m.S.entities['sensor.demo_fleet_online'].state)
    await p.evaluate(() => {
      const h = document.querySelector('haus-panel')
      h.m.S.entities['sensor.demo_fleet_online'].state = 'off'
      h.queue()
    })
    await p.locator('.fcontrols[disabled]').waitFor()
    assert.equal(await p.locator('.fleet button:enabled:not(.fwake,.fback)').count(), 0)
    await p.locator('.fback').evaluate((el) => el.blur())
    await p.waitForTimeout(450)
    if (process.env.FLEET_PREVIEW) await p.screenshot({ path: 'Vorschau/Fahrzeug-Schlaf.png' })
    await wake.tap()
    await p.waitForTimeout(100)
    assert.equal(await online(), 'off')
    const wb = await wake.boundingBox()
    await p.mouse.move(wb.x + 50, wb.y + 20)
    await p.mouse.down()
    await p.waitForTimeout(1250)
    await p.mouse.up()
    await p.waitForTimeout(150)
    assert.equal(await online(), 'on')
    for (const i of [1, 2, 0]) {
      await p.locator('.ftabs button').nth(i).click()
      await p.waitForTimeout(500)
      assert.equal(await p.locator('.fleet iframe').count(), 0)
      if (i === 0)
        assert.equal(
          await p.locator('.fmodel').evaluate((img) => {
            const ctx = document.createElement('canvas').getContext('2d')
            ctx.drawImage(img, 0, 0)
            return ctx.getImageData(0, 0, 1, 1).data[3]
          }),
          0,
        )
      if (i === 0) assert.equal(await p.locator('.fmodel').evaluate((el) => el.naturalWidth), 1600)
      else assert.equal(await p.locator('.fleet img').count(), 0)
      if (process.env.FLEET_PREVIEW)
        await p.screenshot({ path: 'Vorschau/Fahrzeug-' + ['Status', 'Laden', 'Klima'][i] + '.png' })
      if (i === 1) {
        const bar = await p.locator('.fbar').boundingBox()
        await p.mouse.move(bar.x + bar.width * 0.8, bar.y + 18)
        await p.mouse.down()
        await p.mouse.move(bar.x + bar.width * 0.69, bar.y + 18)
        const limit = () =>
          p.evaluate(() => document.querySelector('haus-panel').m.S.entities['number.demo_fleet_limit'].state)
        assert.equal(await limit(), '80')
        await p.mouse.up()
        await p.waitForTimeout(100)
        assert.equal(await limit(), '70')
      }
    }
    const slider = await p.locator('.flock i').boundingBox()
    await p.mouse.move(slider.x + 20, slider.y + 20)
    await p.mouse.down()
    await p.mouse.move(slider.x + 170, slider.y + 20)
    await p.mouse.up()
    await p.locator('[data-gesture=frunk]').tap()
    await p.waitForTimeout(100)
    assert.match(await p.locator('.flock').textContent(), /Entriegeln/)
    assert.equal(await p.locator('[data-gesture=frunk]').count(), 1)
    const frunk = await p.locator('[data-gesture=frunk]').boundingBox()
    await p.mouse.move(frunk.x + 25, frunk.y + 25)
    await p.mouse.down()
    await p.waitForTimeout(1050)
    await p.mouse.up()
    await p.locator('[data-gesture=frunk]').waitFor({ state: 'detached' })
    await p.mouse.move(slider.x + 20, slider.y + 20)
    await p.mouse.down()
    await p.mouse.move(slider.x + 305, slider.y + 20)
    await p.mouse.up()
    await p.waitForTimeout(100)
    assert.match(await p.locator('.flock').textContent(), /^Verriegeln ›$/)
    const grip = await p.locator('.sheet-grip').boundingBox()
    await p.mouse.move(grip.x + 160, grip.y + 10)
    await p.mouse.down()
    await p.mouse.move(grip.x + 160, grip.y + 110)
    await p.mouse.up()
    await p.locator('dialog').waitFor({ state: 'hidden' })
    assert.equal(new URL(p.url()).pathname, '/haus')
    assert.deepEqual(errors, [])
  } finally {
    await b.close()
  }
})()
