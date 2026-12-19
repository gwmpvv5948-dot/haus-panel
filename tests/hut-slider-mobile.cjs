const { webkit } = require('playwright-core')
const assert = require('node:assert/strict')
;(async () => {
  const b = await webkit.launch()
  try {
    const p = await b.newPage({ viewport: {width: 390, height: 844}, hasTouch: true })
    const errors = []
    p.on('pageerror', e => errors.push(e.message))
    await p.setContent('<hut-studio style="width:350px"></hut-studio>')
    await p.addScriptTag({path:'custom_components/haus_panel/frontend/haus-panel.js',type:'module'})
    const editor = p.locator('hut-studio')
    const drag = async (name, read) => {
      const box = await editor.locator('input[name="'+name+'"]').boundingBox()
      const move = f => p.mouse.move(box.x+box.width*f,box.y+box.height/2)
      await move(.23)
      await p.mouse.down()
      try {
        const shapes = []
        for (const f of [.23,.52,.78]) {
          await move(f)
          shapes.push(await editor.evaluate(read))
        }
        assert.equal(new Set(shapes).size,3,name+' must redraw before pointerup')
      } finally { await p.mouse.up() }
    }
    await editor.getByRole('button',{name:'Mund'}).click()
    for (const name of ['open','smile','width'])
      await drag(name, e=>e.shadowRoot.querySelector('[data-plane=restFace] > path').getAttribute('d'))
    await editor.getByRole('button',{name:'Arme'}).click()
    for(const name of ['leftArm','rightArm','leftElbow','rightElbow','leftHand','rightHand'])
      await drag(name, e=>e.shadowRoot.querySelector('svg .body').innerHTML)
    for (const [arm, elbow, hand] of [[90,0,0],[110,34,30],[150,95,60],[45,40,-45]]) {
      const offsets = await editor.evaluate((e,[arm,elbow,hand])=>{
        for (const side of ['left','right']) Object.assign(e.pose,{
          [side+'Arm']:arm,[side+'Elbow']:elbow,[side+'Hand']:hand,
        })
        e.draw(e.pose)
        return [...e.shadowRoot.querySelectorAll('[data-hut-arm]')].map(group=>{
          const path = group.firstElementChild
          const wrist = path.getPointAtLength(path.getTotalLength()).matrixTransform(path.getScreenCTM())
          const palm = new DOMPoint(0,0).matrixTransform(group.querySelector('circle').getScreenCTM())
          return Math.hypot(wrist.x-palm.x,wrist.y-palm.y)
        })
      },[arm,elbow,hand])
      assert.equal(offsets.length,2)
      assert.ok(offsets.every(n=>n<0.1), 'Palm must stay on the wrist: '+offsets)
    }
    assert.deepEqual(errors,[])
    console.log('Live mouth and arm drag OK')
  } finally {await b.close()}
})()
