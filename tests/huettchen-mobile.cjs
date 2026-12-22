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
    const hut = p.locator('.hut haus-huettchen')
    assert.equal(await hut.getAttribute('mood'), 'fein')
    await p.evaluate(() => {
      const h = document.querySelector('haus-panel'),
        m = h.m
      window.vibes = []
      Object.defineProperty(navigator, 'vibrate', { value: (v) => window.vibes.push(v) })
      m.hut.sensors = ['binary_sensor.water']
      m.S.entities['binary_sensor.water'] = {
        state: 'on',
        attributes: { friendly_name: 'Wasser Keller' },
      }
      h.queue()
    })
    await p.locator('haus-huettchen[mood=alarm]').waitFor()
    await p.evaluate(() => document.querySelector('haus-panel').queue())
    await p.waitForTimeout(700)
    assert.deepEqual(await p.evaluate(() => window.vibes), [60])
    assert.equal(await hut.locator('[role=img]').count(), 1)
    assert.equal(await hut.locator('[role=img]').getAttribute('aria-label'), 'Alarm: Wasser Keller')
    await p.locator('[data-action=hut]').tap()
    assert.deepEqual(await p.evaluate(() => document.querySelector('haus-panel').detail), [
      'info',
      'binary_sensor.water',
    ])
    await p.evaluate(() => document.querySelector('haus-panel').close())
    await p.emulateMedia({ reducedMotion: 'reduce' })
    await p.waitForTimeout(200)
    assert.equal(
      await hut.evaluate(
        (el) => el.shadowRoot.querySelector('[role=img]').getAnimations({ subtree: true }).length,
      ),
      0,
    )
    await p.evaluate(() => document.querySelector('haus-panel').show('details'))
    await p.locator('[data-action="detail:hutLife"]').tap()
    assert.equal(await p.locator('.hut-life progress').count(), 5)
    const bar = p.locator('.hut-life meter')
    const before = Number(await bar.getAttribute('value'))
    await p.locator('[data-action=hutPush]').tap()
    await p.locator('.hut-life meter[value="'+Math.max(1,before-2)+'"]').waitFor()
    await p.locator('[data-action=hutPress]').tap()
    await p.locator('.hut-life meter[value="'+Math.max(1,before-3)+'"]').waitFor()
    await p.locator('[data-action=hutPet]').tap()
    assert.equal(await p.evaluate(() => document.querySelector('haus-panel').m.life.affection), 65)
    await p.locator('[data-action=hutPet]').tap()
    await p.locator('.hut-life meter[value="'+Math.max(1,before-2)+'"]').waitFor()
    assert.equal(await p.evaluate(() => document.querySelector('haus-panel').m.life.affection), 69)
    await p.locator('[data-action="trial:start"]').tap()
    const preview = p.locator('.hut-test')
    await preview.locator('[data-trial=preset]').selectOption({ label: 'Müde' })
    assert.equal(await preview.locator('h3').textContent(), 'Müde')
    await preview.locator('[data-trial=energy]').fill('90')
    assert.equal(await preview.locator('h3').textContent(), 'Entspannt')
    await preview.locator('[data-trial=scene]').selectOption('kraftsport')
    await preview.locator('[data-trial=motionScore]').fill('2')
    assert.equal(await preview.locator('haus-huettchen').evaluate(el => el.current), 'kraftsport')
    assert.equal(await preview.locator('h3').textContent(), 'Verärgert')
    await preview.locator('[data-trial=scene]').selectOption('sirene')
    assert.equal(await preview.locator('haus-huettchen').evaluate(el => el.current), 'sirene')
    await preview.getByText('Animationsstudio').tap()
    const studio = p.locator('hut-studio')
    await p.emulateMedia({ reducedMotion: 'no-preference' })
    await studio.getByText('Alltag ansehen').tap()
    await studio.locator('.alive .restFace').waitFor()
    await studio.getByText('Alltag beenden').tap()
    await studio.locator('[name=leftEye]').fill('0')
    await studio.getByText('Arme',{exact:true}).tap()
    await studio.locator('[name=rightArm]').fill('105')
    await studio.getByText('+ Pose merken').tap()
    await studio.getByText('Lokal sichern',{exact:true}).tap()
    await studio.getByText('Originalpose',{exact:true}).last().tap()
    assert.equal(await studio.locator('[name=rightArm]').inputValue(), '0')
    await studio.getByText('Laden',{exact:true}).tap()
    assert.equal(await studio.locator('[name=rightArm]').inputValue(), '105')
    await studio.getByText('Ablauf',{exact:true}).tap()
    await studio.getByText('Abspielen',{exact:true}).tap()
    await studio.getByText('Vorschau beendet').waitFor()
    await p.locator('[data-action=studioBack]').tap()
    assert.equal(await preview.locator('[data-trial=scene]').inputValue(), 'sirene')
    await preview.locator('[data-action="trial:12"]').tap()
    assert.equal(await preview.locator('h3').textContent(), 'Geborgen')
    await preview.locator('[data-action="trial:reset"]').tap()
    assert.equal(await preview.locator('[data-trial=energy]').inputValue(), '85')
    await preview.locator('[data-action="trial:pet"]').tap()
    await preview.locator('[data-action="detail:hutLife"]').tap()
    assert.equal(await p.evaluate(() => document.querySelector('haus-panel').m.life.affection), 69)
    await p.locator('[data-action=hutOptions]').tap()
    assert.equal(await p.locator('.hut-demo haus-huettchen').count(), 83)
    assert.equal(await p.locator('.hut-options [name^=packages]').count(), 0)
    const overview = await p.locator('.hut-demo').textContent()
    for (const text of ['Zufällig bei', 'Zufällig oder bei Heimkehr', 'Regen bei jeder Temperatur', 'Gelber Alarm für ein Fenster', 'Alarm nach Sonnenuntergang'])
      assert.ok(overview.includes(text))
    await p.locator('.hut-options summary').first().tap()
    await p.locator('.hut-catalog details summary').filter({hasText:'Wetter'}).tap()
    await p.locator('.hut-demo [scene=sonne]').waitFor()
    await p.locator('.hut-options summary').first().tap()
    await p.getByText('Hüttchen zerdrücken', { exact: true }).first().tap()
    assert.ok(await p.locator('[name=squish]').isChecked())
    assert.ok(await p.locator('[name=vibration]').isChecked())
    assert.equal(await p.locator('[name=sound]').isChecked(), false)
    assert.equal(await p.locator('[name=strength]').inputValue(), 'normal')
    await p.locator('[name=strength]').selectOption('strong')
    await p.locator('[name=squish]').tap()
    await p.locator('[name=enabled]').tap()
    await p.locator('[data-action=hutSave]').tap()
    await hut.waitFor({ state: 'detached' })
    const prefs = await p.evaluate(() => JSON.parse(localStorage.getItem('haus:huettchen')))
    assert.equal(prefs.strength, 'strong')
    assert.equal(prefs.squish, false)
    assert.equal(errors.length, 0)
    console.log('Mobile Hüttchen OK')
  } finally {
    await b.close()
  }
})()
