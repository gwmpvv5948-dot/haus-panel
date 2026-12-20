// Static imports ensure the element is registered before HA assigns its panel data.
import {createHash} from 'node:crypto'
import {readFile, writeFile} from 'node:fs/promises'

const frontend = new URL('../custom_components/haus_panel/frontend/', import.meta.url)
const bundle = await readFile(new URL('haus-panel.js', frontend))
const revision = createHash('sha256').update(bundle).digest('hex').slice(0,16)
await writeFile(new URL('panel-loader.js', frontend), "import './haus-panel.js?build=" + revision + "'\n")
