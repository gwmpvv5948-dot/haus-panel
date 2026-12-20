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
    await p.locator('.mp-mini').waitFor()
    await p.evaluate(() => {
      const h = document.querySelector('haus-panel')
      const id = 'media_player.sonos_kueche'
      h.m.C.likedPlaylist = 'library://playlist/9'
      h.m.C.players[id].music = { entity: id, entry: 'test' }
      h.hass.callWS = async (q) => {
        const album = {
          name: 'Späte Stunden',
          uri: 'spotify://album/1',
          media_type: 'album',
          artists: [{ name: 'Nordlicht' }],
        }
        if (q.type === 'media_player/browse_media')
          return { children: [{ title: 'Später Sommer', media_content_id: 'spotify://track/2' }] }
        if (q.service === 'search') return { response: { albums: [album] } }
        return {
          response: {
            items: Array.from({ length: 12 }, (_, i) => ({ ...album, name: album.name + ' ' + i })),
          },
        }
      }
      h.hass.callService = async (domain, service, data) => {
        window.result = { domain, service, data }
      }
    })
    const card = p.locator('.mp-mini .track')
    await card.waitFor()
    assert.equal(await card.getAttribute('data-action'), 'media:media_player.sonos_wohnzimmer')
    await card.dispatchEvent('pointerdown', { clientX: 240, clientY: 100 })
    await card.dispatchEvent('pointerup', { clientX: 90, clientY: 100 })
    await p.waitForTimeout(350)
    await tap('media:media_player.sonos_kueche')
    await tap('ml:open')
    await p.locator('.ml-list:not(.ml-grid) .ml-row').first().waitFor()
    const liked = p.getByRole('button', { name: 'Lieblingssongs', exact: true })
    assert.equal(await liked.textContent(), '')
    assert.equal(await liked.locator('svg').getAttribute('fill'), 'currentColor')
    assert.ok(await p.locator('.ml-tabs').evaluate((bar) =>
      bar.scrollWidth > bar.clientWidth &&
      [...bar.children].every((button) => getComputedStyle(button).touchAction.includes('pan-x')),
    ))
    assert.equal(
      await p.locator('.ml-tabs .current').getAttribute('data-action'),
      'ml:category:liked',
    )
    await tap('ml:category:playlist')
    await tap('ml:category:album')
    await p.locator('.ml-row').last().waitFor()
    assert.ok(
      await p
        .locator('.ml-list')
        .evaluate((el) => el.clientHeight > 120 && el.scrollHeight > el.clientHeight),
    )
    await p.locator('.ml-grid').waitFor()
    assert.equal(await p.locator('[data-action="ml:layout"]').count(), 0)
    await p.locator('.ml-grid').evaluate((el) => (el.scrollTop = 370))
    await tap('ml:browse:4')
    await p.locator('[data-action="ml:play:collection"]').waitFor()
    await tap('ml:up')
    await p.locator('.ml-grid [data-action="ml:browse:4"]').waitFor()
    assert.ok(await p.locator('.ml-grid').evaluate((el) => el.scrollTop > 0))
    await p.locator('.ml-input').fill('Spät')
    await p.locator('.ml-input').press('Enter')
    await p.getByText('Späte Stunden', { exact: true }).waitFor()
    await tap('ml:scope')
    await p.getByText('Nur Bibliothek ✓').waitFor()
    await tap('ml:browse:0')
    await p.locator('.ml-list:not(.ml-grid) [data-action="ml:add:0"]').waitFor()
    await tap('ml:add:0')
    await p.locator('[data-action="ml:add:0"] .q-check').waitFor()
    await tap('ml:next:0')
    await p.locator('[data-action="ml:next:0"] .q-check').waitFor()
    await tap('ml:play:0')
    assert.deepEqual(await p.evaluate(() => window.result.data), {
      entity_id: 'media_player.sonos_kueche',
      media_id: 'spotify://album/1',
      start_item: 'spotify://track/2',
      shuffle: false,
      enqueue: 'replace',
    })
    assert.equal(errors.length, 0)
    console.log('Mobile library OK')
  } finally {
    await b.close()
  }
})()
