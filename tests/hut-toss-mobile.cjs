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
for(const width of [320,390,440]){
  await p.setViewportSize({width,height:844})
  await p.waitForTimeout(150)
  const ring=await p.locator('.hut').boundingBox()
  const x=ring.x+ring.width/2,y=ring.y+ring.height/2
  await p.mouse.move(x,y)
  await p.mouse.down()
  await p.waitForTimeout(460)
  const grabbed=p.locator('.grabbed')
  await grabbed.waitFor()
  const pose=()=>grabbed.evaluate(el=>[
    el.querySelector('[data-hut-arm] path').getAttribute('d'),
    Array.from(el.querySelectorAll('ellipse')).map(node=>node.style.transform).join()
  ])
  const before=await pose()
  await p.mouse.move(x-26,y)
  await p.waitForTimeout(75)
  const after=await pose()
  assert.notEqual(before[0],after[0])
  assert.notEqual(before[1],after[1])
  const hut=p.locator('.hut haus-huettchen')
  assert.ok(await hut.evaluate(el=>parseFloat(el.style.translate)<-5))
  if(width===320){
    await p.waitForTimeout(300)
    await p.mouse.up()
    await p.waitForTimeout(350)
    assert.equal(await grabbed.count(),0)
    assert.equal(await p.locator('.tumble').count(),0)
    assert.equal(await hut.evaluate(el=>el.style.translate),'')
    await p.mouse.move(x,y)
    await p.mouse.down()
    await p.waitForTimeout(460)
    await p.mouse.move(x-26,y)
  }
  await p.mouse.move(x+30,y)
  await p.mouse.up()
  await p.waitForTimeout(60)
  assert.equal(await grabbed.count(),0)
  assert.equal(await p.locator('.tumble').count(),1)
  assert.equal(await hut.evaluate(el=>el.style.translate),'')
  for(const [dx,dy] of [[85,0],[0,-80],[-70,60]]){
    await p.mouse.move(x-dx/2,y-dy/2)
    await p.mouse.down()
    await p.mouse.move(x+dx/2,y+dy/2)
    await p.mouse.up()
    await p.waitForTimeout(60)
    const layer=p.locator('.tumble')
    assert.equal(await layer.count(),1)
    for(const progress of [.08,.25,.52,.78,.95]){
      const info=await layer.evaluate((l,t)=>{
        const a=l.getAnimations()[0];a.pause();a.currentTime=t*a.effect.getTiming().duration
        const rect=l.getBoundingClientRect()
        return [l.querySelectorAll('svg').length,[...l.parentNode.children].filter(e=>e.matches('svg,.stage,.fallen')&&getComputedStyle(e).visibility==='visible').length,rect.x+rect.width/2,rect.y+rect.height/2]
      },progress)
      assert.deepEqual(info.slice(0,2),[1,1])
      assert.ok(Math.hypot(info[2]-x,info[3]-y)<ring.width/2)
    }
    await layer.evaluate(l=>l.getAnimations()[0].play())
  }
  await p.waitForTimeout(400)
  const dizzy=p.locator('.dizzy')
  assert.equal(await dizzy.count(),1)
  assert.equal(await dizzy.evaluate(el=>[...el.querySelectorAll('.roof-lock')].filter(lock=>lock.getAnimations().length).length),10)
  assert.equal(await dizzy.locator('.swirl').count(),2)
  assert.equal(await dizzy.locator('.halo path').count(),5)
  for(let i=0;i<5;i++){
    const positions=await dizzy.locator('.swirl').evaluateAll(nodes=>nodes.map(node=>{
      const eye=node.parentNode.previousElementSibling
      const center=new DOMPoint(eye.cx.baseVal.value,eye.cy.baseVal.value).matrixTransform(eye.getScreenCTM())
      const spiral=new DOMPoint().matrixTransform(node.getScreenCTM())
      return Math.hypot(center.x-spiral.x,center.y-spiral.y)
    }))
    assert.ok(positions.every(d=>d<.1),String(positions))
    await p.waitForTimeout(100)
  }
  if(width===440){
    await p.evaluate(()=>{
      const h=document.querySelector('haus-panel')
      h.m.hut.sensors=['binary_sensor.water']
      h.m.S.entities['binary_sensor.water']={state:'on',attributes:{friendly_name:'Wasser Keller'}}
      h.queue()
    })
    await dizzy.waitFor({state:'detached',timeout:1000})
  }
}
assert.equal(errors.length,0)
console.log('Toss WebKit OK')
} finally {await b.close()} })()
