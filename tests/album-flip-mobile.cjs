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
      const id = 'media_player.sonos_wohnzimmer'
      h.m.C.players[id].music = { entity: 'media_player.wohnzimmer_2', entry: 'ma' }
      h.hass.callWS = async (q) => {
        const album = { name: 'Weite', uri: 'library://album/8' }
        if (q.service === 'get_queue')
          return {
            response: {
              active: true,
              current_item: { media_item: { name: 'Golden Hour Drive', album } },
            },
          }
        if (q.type === 'media_player/browse_media' && q.media_content_id === album.uri)
          return {
            children: Array.from({ length: 15 }, (_, i) => ({
              title:
                'Nordlicht Kollektiv - ' + (i === 0 ? 'Golden Hour Drive' : 'Titel ' + (i + 1)),
              media_content_id: 'spotify://track/' + i,
            })),
          }
        throw Error('unexpected request')
      }
      h.hass.callService = async (domain, service, data) => {
        window.result = { domain, service, data }
      }
      h.action('media:' + id)
    })
    await tap('album:open')
    await p.locator('.turned .mp-album-list button').last().waitFor()
    await p.waitForTimeout(550)
    assert.equal(await p.locator('.mp-album-list button').count(), 15)
    assert.equal(await p.locator('.mp-album-list [aria-current]').count(), 1)
    await tap('album:close')
    await p.waitForTimeout(550)
    assert.equal(await p.evaluate(() => window.result), undefined)
    await tap('album:open')
    await p.waitForTimeout(550)
    await tap('album:play:12')
    await p.locator('.mp-flip:not(.turned)').waitFor()
    assert.deepEqual(await p.evaluate(() => window.result), {
      domain: 'music_assistant',
      service: 'play_media',
      data: {
        entity_id: 'media_player.wohnzimmer_2',
        media_id: 'library://album/8',
        start_item: 'spotify://track/12',
        enqueue: 'replace',
        shuffle: false,
      },
    })
    assert.equal(errors.length, 0)
    console.log('Album flip OK')
  } finally {
    await b.close()
  }
})()
