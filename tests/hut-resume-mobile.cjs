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
      const hut = document.querySelector('haus-huettchen')
      let hidden = false
      Object.defineProperty(document, 'hidden', {configurable:true, get:()=>hidden})
      const visibility = value => {
        hidden = value
        document.dispatchEvent(new Event('visibilitychange'))
      }
      for(let i=0;i<5;i++){
        hut.enqueue({scene:'willkommen',name:'Alex'})
        hut.advance()
        hut.enqueue({scene:'willkommen',name:'Alex'})
        const old = hut.svg
        visibility(true)
        hut.enqueue({scene:'willkommen',name:'Alex'})
        visibility(false)
        const current = hut.svg
        visibility(false)
        if(current!==hut.svg) throw Error('duplicate resume')
        if(old.isConnected || hut.queue.length || hut.event || hut.current!=='huepfen')
          throw Error('stale animation after unlock')
        const layers=[...hut.shadowRoot.children].filter(n=>n.matches('svg,.stage,.fallen'))
        if(layers.length!==1) throw Error('overlapping scenes: '+layers.length)
      }
      window.dispatchEvent(new Event('pagehide'))
      hut.setAttribute('mood','alarm')
      hut.setAttribute('scene','sirene')
      window.dispatchEvent(new Event('pageshow'))
      if(hut.current!=='sirene' || hut.paused) throw Error('alarm not restored')
    })
    assert.deepEqual(errors, [])
    console.log('Five unlocks, duplicate visibility events and alarm on return OK')
  } finally {await b.close()}
})()
