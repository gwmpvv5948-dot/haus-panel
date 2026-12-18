import css from '../src/styles.js'
import {icon} from '../src/ui.js'
const $=s=>document.querySelector(s)
$('style').textContent=css+$('style').textContent
const panel=$('#panel')
panel.innerHTML='<div class="glass gate gate-compact"><b>Garage</b><div class="slide gate-slide open" role="slider" aria-label="Impuls senden" aria-valuenow="0" aria-valuemin="0" aria-valuemax="100"><span>Impuls senden ›</span><i>'+icon('bolt')+'</i></div><button id="stop">Stopp</button></div>'
const slide=$('.slide'),knob=$('.slide i'),stop=$('#stop')
let position,direction,next,from,start,reset,until,impulses,drag
const clamp=n=>Math.min(1,Math.max(0,n))
function cancel(){
 drag=null
 knob.style.transform=''
 slide.style.setProperty('--drag',0)
 slide.ariaValueNow='0'
}
function init(p){
 cancel()
 position=p
 next=p?-1:1
 direction=impulses=reset=until=0
 $('#log').textContent='Noch kein Impuls'
 draw()
}
function draw(){
 const now=performance.now()
 if(direction){
  position=clamp(from+direction*(now-start)/8000)
  if(position===1||position===0)direction=0
 }
 const busy=now<reset,stopping=now<until
 stop.hidden=!stopping
 stop.disabled=busy
 slide.hidden=stopping
 slide.ariaDisabled=String(busy)
 $('#door').style.transform='translateY(-'+position*100+'%)'
 $('#level').textContent=Math.round(position*100)+' % offen'
 $('#relay').textContent='Shelly · '+(busy?'An':'Aus')
 $('#hint').textContent=busy?'Impuls läuft · eine Sekunde Pause':stopping?'Stopp nur während der Bewegung drücken. Auch Stopp sendet einen Impuls.':'Nach rechts schieben. Der nächste Impuls wechselt nach einem Stopp die Richtung.'
}
function pulse(isStop){
 draw()
 const now=performance.now()
 if(now<reset || isStop!==(now<until))return
 if(direction)direction=0
 else {direction=next;next=-next}
 from=position;start=now;reset=now+1000;until=isStop?0:now+8000
 $('#log').textContent=++impulses+' · '+(isStop?'Stopp':'Schieber')+' · Simulierter Impuls'
 draw()
}
knob.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0||performance.now()<reset||drag)return
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,w:slide.clientWidth-48}
 knob.setPointerCapture(e.pointerId)
}
knob.onpointermove=e=>{
 if(drag?.id!==e.pointerId)return
 if(Math.abs(e.clientY-drag.y)>50)return cancel()
 const f=clamp((e.clientX-drag.x)/drag.w)
 slide.ariaValueNow=String(Math.round(f*100))
 slide.style.setProperty('--drag',f)
 knob.style.transform='translateX('+f*drag.w+'px)'
}
knob.onpointerup=e=>{
 if(drag?.id!==e.pointerId)return
 const send=e.clientX-drag.x>=(drag.w+48)/2&&Math.abs(e.clientY-drag.y)<50
 cancel()
 if(send)pulse(false)
}
knob.onpointercancel=knob.onlostpointercapture=cancel
stop.onclick=()=>pulse(true)
$('#closed').onclick=()=>init(0)
$('#opened').onclick=()=>init(1)
init(0);setInterval(draw,50)
