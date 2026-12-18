const { webkit } = require('playwright-core')
const assert = require('node:assert/strict')
;(async () => {
  const b = await webkit.launch()
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true })
    const errors = []
    p.on('pageerror', (err) => errors.push(String(err)))
    await p.setContent(
      '<style>haus-huettchen{width:160px}</style><button><haus-huettchen mood="fein" label="Alles fein"></haus-huettchen><strong>Alles fein</strong></button>',
    )
    await p.addScriptTag({
      path: 'custom_components/haus_panel/frontend/haus-panel.js',
      type: 'module',
    })
    await p.waitForFunction(() => document.querySelector('haus-huettchen').visible)
    await p.evaluate(() => {
      const el = (window.el = document.querySelector('haus-huettchen'))
      el.setAttribute('context', JSON.stringify({ weather: 'regen' }))
      el.idleAt = 0
      el.setAttribute('disabled-scenes', 'kraftsport pfeifen rauchringe paket willkommen')
      el.advance()
      if (el.current !== 'regen') throw Error('idle weather')
      el.removeAttribute('disabled-scenes')
      el.enqueue({ scene: 'paket' })
      el.enqueue({ scene: 'willkommen', name: 'Alex' })
      if (el.current !== 'regen') throw Error('event interrupted a cycle')
      window.changes = []
      const fn = el.advance.bind(el)
      el.advance = () => {
        fn()
        changes.push([el.current, el.nextElementSibling.textContent])
        for (const a of el.svg.getAnimations({ subtree: true })) a.playbackRate = 8
      }
      for (const a of el.svg.getAnimations({ subtree: true })) a.playbackRate = 8
    })
    await p.waitForFunction(() => changes.length >= 6, null, { timeout: 6500 })
    assert.deepEqual(await p.evaluate(() => changes.slice(0, 6)), [
      ['paket', 'Alles fein'],
      ['paket', 'Alles fein'],
      ['willkommen', 'Willkommen, Alex'],
      ['willkommen', 'Willkommen, Alex'],
      ['willkommen', 'Willkommen, Alex'],
      ['huepfen', 'Alles fein'],
    ])
    await p.evaluate(() => {
      el.advance = Object.getPrototypeOf(el).advance
      const set = (c) => el.setAttribute('context', JSON.stringify(c))
      const step = (want) => {
        el.advance()
        if (el.current !== want) throw Error(el.current + ' != ' + want)
      }
      let clock = el.time()
      el.time = () => clock
      set({ window: true, base: 'fenster' })
      el.setAttribute('mood', 'hinweis')
      step('fenster')
      clock += 29999
      step('fenster')
      clock++
      step('klopfen')
      step('fenster')
      set({ window: true, base: 'fenster', overdue: true })
      step('klopfen')
      step('fenster')
      step('fenster')
      set({})
      step('umschauen')
      for (let i = 0; i < 2; i++) {
        clock += 7999
        step('umschauen')
        clock++
        step('zeigen')
        step('umschauen')
      }
      delete el.time
      el.setAttribute('mood', 'alarm')
      el.setAttribute('scene', 'sirene')
      el.lastInput -= 61000
      step('sirene')
      el.setAttribute('mood', 'nacht')
      el.setAttribute('scene', '')
      set({ base: 'muetze', clear: false })
      step('muetze')
      el.starAt = 0
      step('muetze')
      set({ base: 'muetze', clear: true })
      if (el.starAt - el.time() < 299900) throw Error('star too soon')
      el.starAt = 0
      step('stern')
      step('muetze')
      step('muetze')
      set({ base: 'decke', clear: false })
      step('decke')
    })
    await p.emulateMedia({ reducedMotion: 'reduce' })
    await p.waitForTimeout(350)
    assert.deepEqual(await p.evaluate(() => [el.current, el.shadowRoot.getAnimations().length]), [
      'decke',
      0,
    ])
    assert.deepEqual(errors, [])
    console.log('Weather, deliveries, greeting, windows, siren, star and reduced motion OK')
  } finally {
    await b.close()
  }
})()
