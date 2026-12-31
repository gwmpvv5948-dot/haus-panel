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
    await p.waitForSelector('[data-action="security"]')
    await p.locator('.orb[data-action="security"]').click()
    const shot = async (name) => {
      await p.waitForTimeout(430)
      await p.screenshot({ path: 'Vorschau/' + name + '.png' })
    }
    await shot('Sicherheit')
    assert.equal(await p.locator('.sc-grid button').count(), 6)
    const thumb = p.locator('.sc .gate-hold')
    await thumb.dblclick()
    assert.equal(await thumb.count(), 1)
    const box = await thumb.boundingBox()
    await p.mouse.move(box.x + 22, box.y + 22)
    await p.mouse.down()
    await p.mouse.move(box.x + 305, box.y + 22, { steps: 10 })
    assert.equal(await thumb.count(), 1)
    await p.mouse.up()
    await p.mouse.move(box.x + 22, box.y + 22)
    await p.mouse.down()
    await p.waitForTimeout(1100)
    await p.mouse.up()
    await p.locator('[data-action=gateConfirmAction]').click()
    await p.waitForSelector('.sc-run')
    await p.evaluate(() => {
      const el = document.querySelector('haus-panel')
      el.m.S.entities['binary_sensor.riegel'].state = 'off'
      el.m.S.travel.start -= 4100
      el.m.S.pulseUntil = 0
      el.queue()
    })
    await shot('Garage-Fahrt')
    await p.locator('.sc-stop').click()
    await p.waitForSelector('.sc [data-gate-hold=pulse]')
    await p.evaluate(() => {
      const el = document.querySelector('haus-panel'),
        S = el.m.S
      S.stopped = null
      S.pulseUntil = 0
      S.entities[el.m.C.gate.contact].last_changed = new Date().toISOString()
      S.entities[el.m.C.gate.contact].state = 'on'
      el.queue()
    })
    await p.locator('.sc-history button').first().click()
    await p.locator('.sc-history').scrollIntoViewIfNeeded()
    await shot('Garage-Offen')
    const point = p.locator('.sc-axis button.sc-garage').last()
    const pointBox = await point.boundingBox()
    assert.equal(pointBox.width, 44)
    assert.equal(pointBox.height, 44)
    await point.tap()
    await p.locator('.sc-history [role=status]').waitFor()
    assert.equal(await p.locator('.sc [data-gate-hold=close]').count(), 1)
    assert.deepEqual(errors, [])
  } finally {
    await b.close()
  }
})()
