import {build} from 'esbuild'
import {writeFile} from 'node:fs/promises'
import {cartoons} from '../src/hut-cartoon.js'
const {outputFiles}=await build({stdin:{contents:"import {registerHut} from './src/hut-figure.js';registerHut()",resolveDir:process.cwd()},bundle:true,minify:true,write:false})
const labels=['Heimkommen','Laune 10','Fenster-Hinweis','Rauchmelder','Nach dem Dachflug','Laune 1','Zug am Dach','Gelbe Luftwarnung']
await writeFile('Vorschau/Hüttchen Cartoon.html',`<!doctype html><html lang="de"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Hüttchen · Cartoon-Gesten</title>
<style>
*{box-sizing:border-box}body{background:radial-gradient(ellipse at 60% 35%,#332337,transparent 58%),#100e1c;color:white;font:14px system-ui;margin:0}
main{width:min(100%,390px);margin:auto;padding:16px 12px 40px}header{display:flex;align-items:center;justify-content:space-between}
h1{font-size:21px;margin:6px 0 14px}section{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}
article{border:1px solid #ffffff19;border-radius:20px;background:#ffffff06;padding:9px 0;text-align:center}
small{display:block;color:#c2bdcf;font-size:12px;margin:3px 0}
haus-huettchen{display:block;margin:0 auto 6px;width:78%;aspect-ratio:1;border-radius:100%;overflow:hidden;background:radial-gradient(ellipse at 50% 30%,var(--tone,#246076),#111225);border:1px solid #ffffff38}
button{color:white;background:#ffffff12;border:1px solid #ffffff24;border-radius:18px;padding:8px;font:inherit}
#pull{display:block;width:100%;touch-action:none;margin:12px 0;user-select:none}#pull haus-huettchen{width:180px}
</style><main><header><h1>Cartoon-Gesten</h1><label><input id="soft" type="checkbox"> Dezent</label></header><section>
${Object.entries(cartoons).map(([id,title],i)=>`<article style="--tone:${['#266278','#266278','#835318','#872831','#872831','#46506b','#593981','#657528'][i]}"><haus-huettchen preview mood="fein" scene="${id}"></haus-huettchen><b>${title}</b><small>${labels[i]}</small></article>`).join('')}
</section><button id="pull"><haus-huettchen squish mood="fein" idle="off"></haus-huettchen>Am Dach langsam nach oben ziehen</button>
<small>Die Vorschau wiederholt alle Szenen. Im Betrieb folgen auf den Dachflug vier Sekunden Panik-Rennen.</small></main>
<script>${outputFiles[0].text}</script>
<script>document.querySelector('#soft').onchange=e=>document.querySelectorAll('haus-huettchen').forEach(el=>el.setAttribute('context',JSON.stringify({soft:e.target.checked})))</script></html>`)
