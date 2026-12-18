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
      await p.waitForTimeout(500)
      const box = await p
        .locator('.mp-body')
        .evaluate((x) => [x.scrollWidth - x.clientWidth, x.scrollHeight - x.clientHeight])
      console.log(name, box)
      assert.ok(box[0] <= 1)
      await p.screenshot({ path: 'Vorschau/' + name + '.png' })
    }
    const card = p.locator('.mp-mini .track')
    await card.waitFor()
    assert.equal(await card.getAttribute('data-action'), 'media:media_player.sonos_wohnzimmer')
    await card.dispatchEvent('pointerdown', { clientX: 240, clientY: 100 })
    await card.dispatchEvent('pointerup', { clientX: 90, clientY: 100 })
    await p.waitForTimeout(350)
    await tap('media:media_player.sonos_kueche')
    const volumeStyle = () => p.locator('.mp-vol').first().evaluate(el => [
      getComputedStyle(el).backgroundColor, getComputedStyle(el, '::before').backgroundImage,
      getComputedStyle(el, '::before').boxShadow,
    ])
    await view('Radio')
    const radioSlider = await volumeStyle()
    assert.equal(await p.locator('.mp-body > .mp-art').count(), 0)
    await tap('mp:favorites')
    await p.locator('.mp-fav').waitFor()
    await tap('mp:mix')
    await view('Lautsprecher')
    const fader = await p.locator('[data-mp="media_player.sonos_esszimmer"]').boundingBox()
    await p.mouse.click(fader.x + 15, fader.y + fader.height * 0.72)
    const volume = await p.evaluate(
      () => document.querySelector('haus-panel').m.attr('media_player.sonos_esszimmer').volume_level,
    )
    assert.ok(volume > 0.22 && volume < 0.34, 'vertical ' + volume)
    await tap('mp:back')
    await p.locator('.mp-fav').waitFor()
    await tap('mp:sleep')
    await tap('mp:timer:15')
    await p.locator('.mp-foot').getByText('Aus in 15 min').waitFor()
    await tap('close')
    await p.evaluate(() =>
      document.querySelector('haus-panel').action('media:media_player.sonos_wohnzimmer'),
    )
    await view('Musik')
    assert.equal(await p.locator('.mp-fav').count(), 0)
    await tap('mp:favorites')
    await view('Favoriten')
    await tap('mp:favorites')
    await p.locator('.mp-fav').waitFor({state:'detached'})
    await tap('mp:queue')
    await p.locator('.mp-song').last().waitFor()
    assert.match(await p.locator('.mp-song').last().innerText(), /Slow Tide/)
    await tap('mp:back')
    const seek = p.locator('[data-mp="seek"]')
    const pos = () =>
      p.evaluate(
        () =>
          document.querySelector('haus-panel').m.attr('media_player.sonos_wohnzimmer').media_position,
      )
    await seek.evaluate((x) => {
      x.value = 54
      x.dispatchEvent(new Event('input', { bubbles: true }))
    })
    assert.equal(await pos(), 102)
    await seek.evaluate((x) => x.dispatchEvent(new Event('change', { bubbles: true })))
    assert.equal(await pos(), 54)
    const sheet = p.locator('.mp.sampled')
    const color = () => sheet.evaluate((el) => el.style.getPropertyValue('--a'))
    const before = await color()
    assert.deepEqual(await volumeStyle(), radioSlider)
    await p.evaluate(() => {
      const host = document.querySelector('haus-panel')
      const a = host.m.attr('media_player.sonos_wohnzimmer')
      a.media_title = 'Neuer Titel'
      a.entity_picture =
        'data:image/svg+xml,' +
        encodeURIComponent(
          '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#12cc77"/></svg>',
        )
      host.queue()
    })
    await p.waitForTimeout(1000)
    assert.notEqual(await color(), before)
    assert.deepEqual(await volumeStyle(), radioSlider)
    assert.equal(await color(), 'rgb(18,204,119)')
    await p.evaluate(() => {
      const host = document.querySelector('haus-panel')
      host.m.attr('media_player.sonos_wohnzimmer').entity_picture = '/bad-cover'
      host.queue()
    })
    await p.locator('.mp.text-only').waitFor()
    assert.equal(await p.locator('.mp-body > .mp-art').count(), 0)
    assert.equal(errors.length, 0)
  } finally {
    await b.close()
  }
})()
