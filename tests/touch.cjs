const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
;(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true })
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
    const errors = []
    p.on('pageerror', (e) => {
      errors.push(e)
      console.log(e)
    })
    p.setDefaultTimeout(3000)
    await p.route('http://localhost/**', (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: '<meta name="viewport" content="width=device-width, initial-scale=1"><body style="margin:0"><haus-panel></haus-panel></body>',
      }),
    )
    await p.goto('http://localhost/haus')
    await p.addScriptTag({
      path: 'custom_components/haus_panel/frontend/haus-panel.js',
      type: 'module',
    })
    await p.evaluate(async () => {
      await customElements.whenDefined('haus-panel')
      window.el = document.querySelector('haus-panel')
      window.calls = []
      window.events = []
      for (const name of ['haptic', 'hass-more-info', 'hass-toggle-menu'])
        window.addEventListener(name, (e) => events.push(e.type + JSON.stringify(e.detail)))
      el.panel = { config: { demo: false, url_path: 'haus' } }
      el.narrow = true
      el.route = { path: '/raeume/kitchen' }
      const states = {
        'media_player.music': { state: 'playing', attributes: { volume_level: 0.3 } },
        'fan.test': { state: 'on', attributes: { percentage: 50 } },
        'light.kitchen': {
          state: 'on',
          attributes: { brightness: 128, supported_color_modes: ['hs'] },
        },
        'cover.test': { state: 'open', attributes: { current_position: 50 } },
        'climate.room': { state: 'heat', attributes: { temperature: 21, current_temperature: 20 } },
        'switch.a': { state: 'off', attributes: {} },
      }
      el.hass = {
        states,
        user: { id: 'a', name: 'Alex' },
        language: 'de',
        connected: true,
        connection: { subscribeEvents: async () => () => {} },
        callWS: async ({ type }) =>
          type.includes('energy')
            ? {}
            : type.includes('area_registry')
              ? [
                  { area_id: 'other', name: 'Flur' },
                  { area_id: 'kitchen', name: 'Küche' },
                ]
              : type.includes('entity_registry')
                ? Object.keys(states).map((entity_id) => ({ entity_id, area_id: 'kitchen' }))
                : [],
        callService: async (...a) => {
          calls.push(a)
          if (a[0] === 'switch') throw Error('test')
        },
      }
    })
    const session = await p.context().newCDPSession(p)
    const calls = () => p.evaluate(() => window.calls)
    const tile = (k) => p.locator('[data-id^="' + k + '."]')
    async function swipe(loc, dx, dy, wait = 0) {
      await loc.scrollIntoViewIfNeeded()
      const box = await loc.boundingBox()
      const x = box.x + box.width * 0.5,
        y = box.y + box.height * 0.52
      for (let i = 0; i <= 10; i++) {
        await session.send('Input.dispatchTouchEvent', {
          type: i ? 'touchMove' : 'touchStart',
          touchPoints: [{ x: x + (dx * i) / 10, y: y + (dy * i) / 10 }],
        })
        if (i === 0 && wait) await p.waitForTimeout(wait)
      }
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    }
    await p.waitForSelector('.tile.light')
    await p.waitForTimeout(380)
    assert.equal(await tile('cover').locator('strong').textContent(), '50 % offen')
    await tile('cover').tap()
    await tile('cover').press('Enter')
    assert.deepEqual(await calls(), [])
    for (const loc of [
      tile('cover'),
      tile('fan'),
      tile('media_player'),
      tile('switch'),
      p.locator('.climate'),
      p.locator('[data-action^="plus:"]'),
    ]) {
      const box = await loc.boundingBox()
      await swipe(loc, box.x > 170 ? -300 : 300, 0)
      await p.waitForSelector('.room h2:text("Flur")')
      await p.locator('[data-action="prevRoom"]').tap()
      await p.waitForSelector('.room h2:text("Küche")')
      await p.waitForTimeout(330)
      if (await loc.evaluate((el) => el.classList.contains("cover"))) continue
      await swipe(loc, 0, box.y > 400 ? -300 : 300)
    }
    await swipe(tile('light'), 300, 10)
    await p.waitForSelector('.room h2:text("Flur")')
    await p.locator('[data-action="nextRoom"]').tap()
    await p.waitForTimeout(650)
    assert.deepEqual(await calls(), [])
    assert.equal(await p.locator('.room h2').textContent(), 'Küche')
    await swipe(tile('light'), 0, -50)
    assert.ok((await calls())[0][2].brightness_pct > 50)
    console.log(await calls())
    assert.equal((await calls()).length, 1)
    assert.deepEqual((await calls())[0].slice(0, 2), ['light', 'turn_on'])
    await p.locator('.undo').tap()
    assert.equal((await calls())[1][2].brightness_pct, 50)
    const plus = p.locator('[data-action^="plus:"]')
    await plus.tap()
    await plus.tap()
    await p.waitForTimeout(400)
    assert.equal((await calls()).length, 2)
    await p.waitForTimeout(320)
    assert.equal((await calls()).length, 3)
    assert.equal((await calls())[2][2].temperature, 22)
    await p.locator('[data-action^="dial:"]').tap()
    await p.waitForSelector('.dial')
    await swipe(p.locator('.dial'), 95, 0)
    await p.waitForTimeout(720)
    assert.equal((await calls())[3][1], 'set_temperature')
    await p.locator('dialog .undo').tap()
    await p.locator('dialog [data-action=close]').tap()
    await p.waitForTimeout(700)
    assert.equal((await calls())[4][2].temperature, 22)
    for (const [k, service] of [
      ['fan', 'set_percentage'],
      ['media_player', 'volume_set'],
      ['cover', 'set_cover_position'],
    ]) {
      await swipe(tile(k), 0, -36, k === 'cover' ? 0 : 300)
      assert.equal((await calls()).at(-1)[1], service)
    }
    await p.waitForTimeout(5100)
    assert.equal(await p.locator('.undo').count(), 0)
    await swipe(tile('light'), 0, 40)
    const dimmed = (await calls()).at(-1)
    assert.equal(dimmed[1], 'turn_on')
    assert.ok(dimmed[2].brightness_pct < 50)
    await tile('light').tap()
    assert.equal((await calls()).at(-1)[1], 'toggle')
    await p.setViewportSize({ width: 375, height: 550 })
    await p.locator('.expand-room').tap()
    await p.waitForSelector('.expand-room[aria-expanded=true]')
    assert.equal(await p.locator('.room .tile:visible').count(), 6)
    const grid = p.locator('.room .grid')
    const scroll = await grid.evaluate((node) => {
      node.scrollTop = node.scrollHeight
      return [getComputedStyle(node).scrollbarWidth, node.scrollTop, node.offsetWidth - node.clientWidth]
    })
    assert.equal(scroll[0], 'none')
    assert.ok(scroll[1] > 0)
    assert.equal(scroll[2], 0)
    await p.locator('[data-action="nextRoom"]').tap()
    await p.waitForSelector('.room h2:text("Flur")')
    assert.deepEqual(errors, [])
    console.log('Touch OK')
  } finally {
    await b.close()
  }
})()
