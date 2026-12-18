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
const groups = [
  [
    'fein',
    'Alles fein',
    '#65dfbf',
    ['', 'Hüpfen', 'Standard'],
    ['pfeifen', 'Pfeifen', 'Leerlauf'],
    ['rauchringe', 'Rauchringe', 'Leerlauf'],
    ['kraftsport', 'Kraftsport', '3–4 Wiederholungen'],
    ['tanzen', 'Tanzen', 'Musik läuft'],
  ],
  [
    'hinweis',
    'Hinweis',
    '#ffbd52',
    ['', 'Umschauen', 'Standard'],
    ['zeigen', 'Aufs „!“ zeigen', 'Alle 30 Sekunden'],
    ['lupe', 'Lupe', 'Beim Öffnen'],
  ],
  [
    'alarm',
    'Alarm',
    '#ff7066',
    ['', 'Ängstlich umschauen', 'Standard'],
    ['sirene', 'Sirene', 'Alarmanlage ausgelöst'],
    ['verstecken', 'Verstecken', 'Nach einer Minute'],
  ],
  [
    'nacht',
    'Nachtruhe',
    '#979fff',
    ['', 'Schnarchen', 'Standard'],
    ['saegen', 'Starkes Schnarchen', 'Alle paar Minuten'],
    ['traeumen', 'Träumen', 'Alle paar Minuten'],
    ['wegnicken', 'Wegnicken', 'Bei Nachtbeginn'],
    ['sabbern', 'Sabbern', 'Ab 2 Uhr'],
  ],
]
const html = `<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Hüttchen · Alle Animationen</title><style>
*{box-sizing:border-box}body{margin:0;color:#faf8ff;background:radial-gradient(ellipse at 38% 25%,#382238,transparent 47%),radial-gradient(ellipse at 85% 72%,#142d37,transparent 50%),#110f1c;font:15px system-ui;min-height:100vh}
main{max-width:1220px;margin:auto;padding:28px 4vw}header,section{display:flex;align-items:center;gap:14px}header{justify-content:space-between;margin-bottom:15px}
h1,h2,p{margin:0}h1{font-size:clamp(23px,3vw,34px);letter-spacing:-.04em}p,small{color:#c1bacc}p{margin-top:5px;font-size:14px}
section{border-top:1px solid #ffffff19;padding:19px 0}h2{font-size:19px;min-width:16%}h2:before{content:'';display:inline-block;width:10px;height:10px;background:var(--tone);border-radius:50%;margin-right:9px}
article{width:16%;text-align:center;display:grid;justify-items:center;gap:3px}span{width:85%;max-width:144px;aspect-ratio:1;border:1.6px solid var(--tone);border-radius:50%;display:grid;place-items:center;background:radial-gradient(circle at 50% 32%,#ffffff19,transparent),color-mix(in srgb,var(--tone) 6%,transparent);margin-bottom:5px}
haus-huettchen{width:80%}b{font-size:14px}small{font-size:12px}
button{color:white;background:#ffffff0d;font:inherit;border:1px solid #ffffff38;border-radius:30px;padding:10px 18px;cursor:pointer}button:hover{background:#ffffff20}
@media(max-width:850px){section{flex-wrap:wrap;justify-content:center}h2{width:100%}article{width:29%}}
@media(max-width:530px){section{justify-content:flex-start}article{width:47%}main{padding:18px 4vw}button{padding:8px 12px;font-size:13px}}
</style><main><header><div><h1>Hüttchen · Animationen</h1><p>16 Szenen in der Puls-Kugel</p></div><button>Alle pausieren</button></header>
${groups.map(([mood, title, color, ...items]) => `<section style="--tone:${color}"><h2>${title}</h2>${items.map(([s, name, when]) => `<article><span><haus-huettchen preview mood="${mood}" scene="${s}" label="${name}"></haus-huettchen></span><b>${name}</b><small>${when}</small></article>`).join('')}</section>`).join('')}
</main><script>${outputFiles[0].text}
const btn=document.querySelector('button')
let stopped=false
btn.onclick=()=>{stopped=!stopped;document.querySelectorAll('haus-huettchen').forEach(el=>el.toggleAttribute('freeze',stopped));btn.textContent=stopped?'Alle abspielen':'Alle pausieren'}
</script></html>`
await writeFile('Mockup/huettchen-animationen.html', html)
