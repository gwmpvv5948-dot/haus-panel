import { build } from 'esbuild'
import { writeFile } from 'node:fs/promises'
const {outputFiles} = await build({
  stdin: { contents: "import {registerHut} from './src/hut-figure.js';registerHut()", resolveDir: process.cwd() },
  bundle: true, minify: true, write: false,
})
await writeFile('Mockup/huettchen-zerdruecken.html', `<!doctype html>
<html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Hüttchen zerdrücken</title>
<style>
*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at 9% 0%,#203637,transparent 42%),radial-gradient(ellipse at 95% 70%,#2c2148,transparent 45%),#110f1c;color:white;font:16px system-ui;min-height:100vh}
main{max-width:980px;margin:auto;padding:5vh 5vw;--tone:#65dfbf}
h1{font-size:clamp(28px,5vw,46px);letter-spacing:-.04em;margin:0}p{color:#c6c3d2;line-height:1.55;margin:.5em 0}
nav,section{display:flex;gap:18px;flex-wrap:wrap}nav{margin:28px 0;align-items:end}
select{appearance:none;padding-right:25px}select,button{font:inherit;color:inherit}select,nav button{display:block;background:#252537;border:1px solid #ffffff36;border-radius:14px;padding:11px 15px;margin-top:6px;cursor:pointer}
label{color:#e1dfea;font-size:14px}nav button{font-size:14px}article{flex:1 1 270px;text-align:center;padding:15px 0}
.orb{position:relative;display:grid;place-items:center;aspect-ratio:1;width:min(92%,340px);margin:auto;border:2px solid color-mix(in srgb,var(--tone) 65%,transparent);border-radius:50%;background:radial-gradient(ellipse at 50% 30%,#ffffff24,transparent 72%),#ffffff06;cursor:pointer;touch-action:none;padding:0;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-touch-callout:none}
haus-huettchen{width:91%}h2{font-size:20px;margin:18px 0 0}article p{font-size:14px}
#loop{pointer-events:none}#loop:after{content:'';position:absolute;left:36%;top:35%;width:28%;height:32%;border-radius:50%;background:#F6CDB0;opacity:0;transform:scale(.7);transition:opacity .15s,transform .2s}
#loop.hit:after{opacity:.5;transform:scale(1)}
@media(prefers-reduced-motion:reduce){#loop:after{transition:none;transform:none}}
</style>
<main><h1>Hüttchen zerdrücken</h1><p>Drück auf das Hüttchen und halte es fest. Beim Loslassen federt es zurück.</p>
<nav><label>Status<select id="mood"><option value="fein">Alles fein</option><option value="hinweis">Hinweis</option><option value="alarm">Alarm</option><option value="nacht">Nachtruhe</option></select></label>
<label>Stärke<select id="power"><option value="gentle">Sanft</option><option value="normal" selected>Normal</option><option value="strong">Kräftig</option></select></label>
<button id="pause">Schleife pausieren</button></nav>
<section><article><button class="orb" id="try" aria-label="Hüttchen drücken"></button><h2>Zum Ausprobieren</h2><p>Tippen, halten oder über die Figur wischen.</p></article>
<article><button class="orb" id="loop" tabindex="-1" aria-hidden="true"></button><h2>Ablauf in Schleife</h2><p>Alle 3,2 Sekunden mit angedeuteter Fingerkuppe.</p></article></section></main>
<script>${outputFiles[0].text}</script>
<script>
const statusBox=document.querySelector('#mood'),strength=document.querySelector('#power'),loopBox=document.querySelector('#loop'),toggle=document.querySelector('#pause')
let timer,release,playing=true
function press(type) {
 const b=loopBox.getBoundingClientRect()
 loopBox.classList.toggle('hit',type==='pointerdown')
 loopBox.dispatchEvent(new PointerEvent(type,{isPrimary:true,pointerId:3,clientX:b.x+b.width*.5,clientY:b.y+b.height*.51}))
}
function cycle(){
 press('pointerdown')
 release=setTimeout(()=>press('pointerup'),960)
 timer=setTimeout(cycle,3200)
}
function update(){
 clearTimeout(timer);clearTimeout(release)
 loopBox.classList.remove('hit')
 const mood=statusBox.value
 document.querySelector('main').style.setProperty('--tone',({fein:'#60dbba',hinweis:'#ffbd52',alarm:'#ff7066',nacht:'#8c96f0'})[mood])
 for(const b of document.querySelectorAll('.orb')){
   const h=document.createElement('haus-huettchen')
   h.setAttribute('mood',mood)
   h.setAttribute('strength',strength.value)
   h.setAttribute('scene',({fein:'huepfen',hinweis:'umschauen',alarm:'sirene',nacht:'schnarchen'})[mood])
   h.setAttribute('preview','');h.setAttribute('squish','')
   if(b!==loopBox)h.setAttribute('vibration','')
   b.replaceChildren(h)
 }
 if(playing)timer=setTimeout(cycle,600)
}
toggle.onclick=()=>{playing=!playing;toggle.textContent=playing?'Schleife pausieren':'Schleife starten';update()}
statusBox.onchange=strength.onchange=update
update()
</script></html>`)
