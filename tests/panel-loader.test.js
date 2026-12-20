import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'

test('HA loads the current bundle via a static import without an asynchronous bootstrap',async()=>{
  const base = new URL('../custom_components/haus_panel/frontend/',import.meta.url)
  const bundle = await readFile(new URL('haus-panel.js',base))
  const revision = createHash('sha256').update(bundle).digest('hex').slice(0,16)
  const loader = await readFile(new URL('panel-loader.js',base),'utf8')
  assert.equal(loader.trim(), "import './haus-panel.js?build=" + revision + "'")
})
