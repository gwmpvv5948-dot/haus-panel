import { build } from 'esbuild'
import { writeFile } from 'node:fs/promises'
import { demoCards } from '../src/hut-demo.js'
const { outputFiles } = await build({
  stdin: {
    contents: "import {registerHut} from './src/hut-figure.js';registerHut()",
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  minify: true,
})
const html = `<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Hüttchen · Wetter und Ereignisse</title><style>
*{box-sizing:border-box}body{margin:0;color:#faf8ff;background:radial-gradient(ellipse at 38% 25%,#382238,transparent 47%),radial-gradient(ellipse at 85% 72%,#142d37,transparent 50%),#110f1c;font:15px system-ui;min-height:100vh}
main{max-width:1220px;margin:auto;padding:28px 4vw}header{display:flex;align-items:center;gap:14px;justify-content:space-between;margin-bottom:22px}
h1,h2,p{margin:0}h1{font-size:clamp(23px,3vw,34px);letter-spacing:-.04em}p,small{color:#c1bacc}p{margin-top:5px;font-size:14px}
section{display:grid;grid-template-columns:repeat(6,1fr);gap:14px;border-top:1px solid #ffffff19;padding:18px 0}
h2{grid-column:1/-1;font-size:18px;color:var(--tone)}
article{display:grid;justify-items:center;gap:3px;text-align:center}
span{width:93%;max-width:148px;aspect-ratio:1;border:1.6px solid var(--tone);border-radius:50%;display:grid;place-items:center;background:radial-gradient(circle at 50% 32%,#ffffff19,transparent),color-mix(in srgb,var(--tone) 6%,transparent);margin-bottom:5px}
haus-huettchen{width:80%}b{font-size:14px}small{font-size:12px}
button{color:white;background:#ffffff0d;font:inherit;border:1px solid #ffffff38;border-radius:30px;padding:10px 18px;cursor:pointer}
@media(min-width:851px){section:nth-of-type(2),section:nth-of-type(3){display:inline-grid;width:50%;grid-template-columns:repeat(3,1fr)}}
@media(max-width:850px){section{grid-template-columns:repeat(3,1fr)}}
@media(max-width:530px){section{grid-template-columns:repeat(2,1fr)}main{padding:18px 4vw}button{padding:8px 12px;font-size:13px}}
</style><main><header><div><h1>Hüttchen · Wetter und Ereignisse</h1><p>13 neue Szenen · Demo in Dauerschleife</p></div><button>Pause</button></header>
${[
  ['fein', 'Alles fein', '#65dfbf'],
  ['hinweis', 'Hinweis', '#ffbd52'],
  ['alarm', 'Alarm', '#ff7066'],
  ['nacht', 'Nachtruhe', '#979fff'],
]
  .map(
    ([m, title, color]) =>
      `<section style="--tone:${color}"><h2>${title}</h2>${demoCards(m)}</section>`,
  )
  .join('')}
</main><script>${outputFiles[0].text}
const btn=document.querySelector('button')
let stopped=false
btn.onclick=()=>{stopped=!stopped;document.querySelectorAll('haus-huettchen').forEach(el=>el.toggleAttribute('freeze',stopped));btn.textContent=stopped?'Abspielen':'Pause'}
</script></html>`
await writeFile('Mockup/huettchen-szenen2.html', html)
