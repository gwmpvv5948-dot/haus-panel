const { webkit } = require('playwright-core')
const assert = require('node:assert/strict')
;(async () => {
  const b = await webkit.launch()
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
    const errors = []
    p.on('pageerror', (err) => errors.push(err.message))
    await p.setContent('<hut-chat></hut-chat>')
    await p.addScriptTag({
      path: 'custom_components/haus_panel/frontend/haus-panel.js',
      type: 'module',
    })
    const chat = p.locator('hut-chat')
    await chat.evaluate((el) => {
      window.calls = []
      el.host = {
        m: { S: { demo: false }, hut: { motion: 'full' }, life: { mood: 'Entspannt', energy: 70 } },
        hass: {
          states: { 'ai_task.huttchen_lokal': { state: 'unknown' } },
          callWS: async (req) => {
            window.calls.push(req)
            return {
              response: {
                data: { antwort: 'Hallo!', geste: 'Winken', blick: 'mitte', haltung: 'rechts' },
              },
            }
          },
        },
      }
    })
    await p.getByRole('textbox').fill('Hallo Hüttchen!')
    await p.getByRole('button', { name: 'Senden' }).tap()
    await p.getByText('Winken', { exact: true }).waitFor({ timeout: 3000 })
    assert.equal(await chat.locator('.log p').count(), 3)
    await p.getByRole('button', { name: 'Geste wiederholen' }).tap()
    await p.waitForFunction(
      () =>
        document.querySelector('hut-chat').shadowRoot.querySelector('.body').style.rotate !==
        '0deg',
    )
    assert.equal(await p.evaluate(() => calls.length), 1)
    assert.deepEqual(errors, [])
    console.log('Mobile chat and motion replay OK')
  } finally {
    await b.close()
  }
})()
