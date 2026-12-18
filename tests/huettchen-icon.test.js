import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const read = (file) => readFileSync(new URL('../custom_components/haus_panel/' + file, import.meta.url))

test('Hüttchen: the sidebar icon is available before opening the panel', async () => {
  const window = { customIcons: { other: {} } }
  runInNewContext(read('frontend/huettchen-icon.js').toString(), { window })
  assert.ok(window.customIcons.other)
  const icons = window.customIcons.huettchen
  const [{ name }] = await icons.getIconList()
  assert.match(read('const.py').toString(), new RegExp('huettchen:' + name))
  const { path, viewBox } = await icons.getIcon(name)
  assert.equal(viewBox, '0 0 110 110')
  assert.match(path, /^M.*Z$/)
  assert.equal(await icons.getIcon('unknown'), undefined)
})

test('Hüttchen: web app, Apple and integration icons have the intended sizes', () => {
  const manifest = JSON.parse(read('frontend/home.webmanifest'))
  for (const { src, sizes } of manifest.icons) {
    const data = read('frontend/' + src)
    assert.equal(sizes, data.readUInt32BE(16) + 'x' + data.readUInt32BE(20))
  }
  for (const [file, size] of [['frontend/home.png', 1024], ['brand/icon.png', 256]]) {
    const data = read(file)
    assert.equal(data.readUInt32BE(16), size)
    assert.equal(data.readUInt32BE(20), size)
  }
})
