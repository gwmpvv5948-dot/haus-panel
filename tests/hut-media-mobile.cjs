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
          user: { name: 'Robin' },
          config: { time_zone: 'Europe/Berlin' },
        }
      })
    await init()
    await p.waitForTimeout(800)
    await p.evaluate(()=>{
      const h=document.querySelector('haus-panel'),m=h.m
      h.alarms.list=()=>[]
      for(const id of m.C.locks) m.S.entities[id].state='locked'
      for(const id of m.contacts) m.S.entities[id].state='off'
      m.hut.players=['media_player.radio']
      m.hut.start=m.hut.end='00:00'
      m.S.entities['media_player.radio']={state:'playing',attributes:{source:'Radio',media_content_type:'music'}}
    })
    const el=p.locator('.hut haus-huettchen')
    for(const [title,scene] of [['Zwei auf Eins mit Sven Oswald & Daniel Finger','radio'],['"Schenke mir ein" von Sophia Kennedy','tanzen'],['Nachrichten','meldung'],['Werbung','reklame'],['„Hallo“ von Duo','tanzen'],['Sendung mit Gast','radio']]){
      await p.evaluate(title=>{
        const h=document.querySelector('haus-panel')
        h.m.S.entities['media_player.radio'].attributes.media_title=title
        h.queue()
      },title)
      await p.waitForTimeout(500)
      const actual=await el.evaluate(e=>[e.current,e.context.media,e.context.notice])
      assert.deepEqual(actual,[scene,scene,false])
      assert.equal(await el.evaluate(e=>!!e.svg.querySelector('.listeningEar')),scene!=='tanzen')
      assert.equal(await el.evaluate(e=>e.svg.querySelectorAll('text.chatter').length),scene==='tanzen'?0:4)
    }
    await p.evaluate(()=>document.querySelector('haus-panel').action('trial:start'))
    const {audioLines}=await import('../src/hut-listening-lines.js')
    const preview=p.locator('.hut-test haus-huettchen')
    for(const id of ['lauschen','radio','buch','reklame','meldung','ansage']){
      await p.locator('[data-trial=scene]').selectOption(id)
      await p.waitForTimeout(200)
      assert.equal(await preview.evaluate(e=>e.current),id)
      assert.equal(await preview.evaluate(e=>e.svg.getAnimations({subtree:true})
        .filter(a=>['wordLeft','wordRight'].includes(a.animationName)).length),4)
      assert.equal(await preview.evaluate(e=>e.svg.querySelectorAll('.layer.listeningEar .layer.chatter').length),4)
      for(const [score,suffix] of [[3,'Sour'],[6,''],[9,'Sweet']]){
        await p.locator('[data-trial=motionScore]').evaluate((el,n)=>{
          el.value=n
          el.dispatchEvent(new Event('input',{bubbles:true,composed:true}))
        },score)
        await p.waitForTimeout(100)
        await p.locator('[data-action="thought:test"]').tap()
        await p.waitForTimeout(150)
        const text=await p.locator('.hut-test .hut-cloud').textContent()
        assert.ok(audioLines[id+suffix].includes(text),id+suffix+' '+text)
      }
    }
    assert.deepEqual(errors,[])
    console.log('Radio title transitions and all six previews OK')
  }finally{await b.close()}
})()
