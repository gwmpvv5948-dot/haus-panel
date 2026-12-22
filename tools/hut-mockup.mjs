import { build } from 'esbuild'
import { writeFile } from 'node:fs/promises'
const { outputFiles } = await build({
  stdin: {
    contents: "import {registerHut} from './src/hut-figure.js';registerHut()",
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  minify: true,
})
import {catalogHTML, totalPreviews, catalog} from '../src/hut-catalog.js'

const html=`<!doctype html>
<html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Hüttchen · Alle Animationen</title><style>
*{box-sizing:border-box}
body{margin:0;color:#faf8ff;background:radial-gradient(ellipse at 12% 0%,#1c373c,transparent 48%),radial-gradient(ellipse at 90% 80%,#322239,transparent 48%),#100e1c;background-attachment:fixed;font:15px system-ui}
main{width:min(100%,430px);margin:auto;padding:24px 14px 52px}
header{display:flex;align-items:center;justify-content:space-between;margin-bottom:16px}
h1{font-size:27px;letter-spacing:-.04em;margin:4px 0}
p,small{color:#c6c2d4;line-height:1.45}p{font-size:14px;margin:0 12px 16px}
header small{color:#75e0c3;font-weight:700}
button,input{font:inherit;border:1px solid #fff3;background:#ffffff0b;color:inherit;border-radius:20px;padding:10px 14px}
input{display:block;width:100%;margin-bottom:20px;font-size:16px}input::placeholder{color:#c6c2d4}
details{margin:10px 0;background:#ffffff06;border:1px solid #ffffff1f;border-radius:18px}
summary{font-size:17px;font-weight:700;cursor:pointer;padding:15px}summary::marker{color:#75e0c3}
.hut-demo{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px 10px;padding:4px 8px 18px}
article{text-align:center;overflow-wrap:anywhere;--tone:#65dfbf}
article[data-mood=hinweis]{--tone:#ffbd52}article[data-mood=alarm]{--tone:#ff7066}article[data-mood=nacht]{--tone:#979fff}
span{display:grid;place-items:center;overflow:hidden;margin:0 auto 8px;width:95%;aspect-ratio:1;border:1.5px solid var(--tone);border-radius:50%;background:radial-gradient(ellipse at 50% 35%,color-mix(in srgb,var(--tone) 23%,#191527),#151326)}
haus-huettchen{display:block;width:90%;aspect-ratio:1}article small{display:block;margin:3px 4px}
</style><main><header><div><small>HÜTTCHEN · ${catalog.length} RUBRIKEN</small><h1>Animationen</h1></div><button>Pausieren</button></header>
<input type="search" aria-label="Animationen durchsuchen" placeholder="${totalPreviews} Vorschauen durchsuchen">
<div id="empty" hidden>Keine passende Animation gefunden.</div>
${catalogHTML()}</main><script>${outputFiles[0].text}</script>
<script>
const btn=document.querySelector('button')
let stopped=false
btn.onclick=()=>{stopped=!stopped;document.querySelectorAll('haus-huettchen').forEach(el=>el.toggleAttribute('freeze',stopped));btn.textContent=stopped?'Abspielen':'Pausieren'}
document.querySelector('input').oninput=e=>{
  const q=e.target.value.toLowerCase().trim().replaceAll('2','₂')
  for(const section of document.querySelectorAll('details')){
    const title=section.querySelector('summary').textContent.toLowerCase()
    for(const card of section.querySelectorAll('article'))card.hidden=!title.includes(q)&&!card.textContent.toLowerCase().replaceAll('2','₂').includes(q)
    section.hidden=!section.querySelector('article:not([hidden])')
    section.open=q?!section.hidden:section===document.querySelector('details')
  }
  document.querySelector('#empty').hidden=!!document.querySelector('details:not([hidden])')
}
</script></html>`
await writeFile('Mockup/huettchen-animationen.html',html)
