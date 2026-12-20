// SVG coordinates are shared by all four depth planes, including the touch rig.
const repeat = (n, fn) => Array.from({length:n}, (_,i)=>fn(i)).join('')
const palette = ['#FFD45C','#FF6B7A','#6BD3FF','#8CE07A','#F79AFF']
const dot = (x,y,r,color) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`
const path = (d,fill) => `<path d="${d}" fill="${fill}"/>`
const line = (d,color,width=2) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}"/>`
const arm = d => line(d,'#2F9E86',6)
const move = (cls,art,delay=0,pivot='60 113') => {
  const [x,y]=pivot.split(' ')
  return `<g class="oc-${cls}" style="transform-box:view-box;transform-origin:${x}px ${y}px;animation-delay:-${delay}s">${art}</g>`
}
const tilt = (angle,art) => `<g style="transform-box:view-box;transform-origin:0 0" transform="rotate(${angle} 60 18)">${art}</g>`
const rays = (x,y,r,count,color) => repeat(count,i=>{
  const a=i*Math.PI*2/count, X=k=>x+k*Math.cos(a), Y=k=>y+k*Math.sin(a)
  return line(`M${X(r*.38)} ${Y(r*.38)}L${X(r)} ${Y(r)}`,color,1.6)+dot(X(r+3),Y(r+3),1.1,color)
})
const smile=line('M39 76q8-10 16 0M65 76q8-10 16 0','#24203A',3.6)
const laugh=smile+path('M47 89H73Q60 108 47 89','#24203A')+`<ellipse cx="60" cy="96" rx="5" ry="2.5" fill="#ff7a91"/>`
const cheeks=dot(34,88,5,'#ED9EAB')+dot(86,88,5,'#ED9EAB')
const sparkle=(x,y)=>move('blink',path(`M${x} ${y-4}l1 3 3 1-3 1-1 3-1-3-3-1 3-1z`,'#ffecaa'),x%3*.45)
export const garland='<g class="advent-wire">'+line('M28 52Q41 49 60 26Q79 49 92 52','#1E3A2E',1.5)+
  [29,41,51,69,79,91].map((x,i)=>{
    const y=[51,45,36,36,45,51][i]
    return `<g data-lamp="${x} ${y}" style="transform-box:view-box;transform-origin:0 0">`+
      line(`M${x} ${y}v3`,'#1E3A2E')+move('blink',dot(x,y+4,2.9,palette[i%4]),i%2*.6)+'</g>'
  }).join('')+'</g>'
const flakes = (n,offset) => repeat(n,i=>move('flake',dot(2+(i*41+offset)%119,-11,2+i%3*.4,'white'),(i*.83+offset*.17)%4))
function fireworks(midnight) {
  const sites=[[18,18,16],[103,15,13],[100,39,11],[4,51,8]]
  if(midnight) sites.push([34,4,9],[119,53,8],[15,34,11],[85,5,8])
  return sites.map(([x,y,r],i)=>{
    const color=palette[i%4], delay=i*.6+(i >= 4 ? .3 : 0)
    return move('trail',line(`M${x} ${y}v10`,color,1.4),delay)+move('burst',rays(x,y,r,12,color),delay,x+' '+y)
  }).join('')
}
function disco(){
  const beams=repeat(3,i=>move('beam',`<path opacity=".2" d="M21 15L-6 142H48Z" fill="${palette[[1,2,0][i]]}"/>`,i*.9,'21 15'))
  const facets=repeat(2,group=>move('mirror',repeat(25,i=>{
    const x=i%5-2,y=Math.floor(i/5)-2
    if(x*x+y*y>6 || i%2!==group) return ''
    return `<rect x="${19+x*3.6}" y="${13+y*3.6}" width="3.3" height="3.3" fill="${['#fff','#bcd8ff','#fee79c','#e4c6ff'][i%4]}"/>`
  }),group*.25))
  return beams+line('M21 -12V15','#dad4ff',1)+dot(21,15,9,'#8885ac')+facets+
    repeat(4,i=>move('note',`<text x="${i%2?108:22}" y="57" font-size="15" fill="${palette[i]}">${i%2?'♪':'♫'}</text>`,i*.51))
}
const tree=path('M109 87h6v24h-6z','#945632')+path('M112 70l-12 18h6l-9 15h30l-9-15h6z','#2E8B57')+
  dot(110,84,2,'#60dcbf')+dot(106,96,2,'#ff748b')+dot(118,93,2,'#ffd56a')+sparkle(112,69)
const gift='<rect x="-3" y="96" width="23" height="18" rx="2" fill="#e23b4a"/>'+line('M8 96v17','#ffd45c',3)+
  line('M-3 96h23M8 96C-6 97 0 83 8 96C16 83 22 97 8 96','#ffd45c',2)
const cake='<rect x="94" y="99" width="28" height="13" rx="3" fill="#FFB3C6"/>'+line('M94 100q3-4 7 0t7 0t7 0t7 0M93 112h31','white',3)+
  line('M108 97v-10','#6bd3ff',3)+line('M107 90h2m-2 4h2','white',1)+move('flame',path('M108 86q-4-3 0-9q4 6 0 9','#ffc94a'),0,'101 80')
const confetti=repeat(10,i=>move('paper',move('spin',`<rect x="${(i*47)%120}" y="-12" rx=".8" width="4" height="6.5" fill="${palette[i%5]}"/>`,i*.17,((i*47)%120+2)+' -9'),i*.32))
const sea=move('sea',path('M-40 103'+ 'q6-5 12 0t12 0'.repeat(8)+'v40h-192z','#368eab'))
const palm=move('palm',line('M3 121Q-1 83 10 46','#AA733B',6)+line('M1 103h5M1 88h5M3 73h5M6 57h5','#704828',1)+
  path('M10 46Q-18 29-19 53Q-9 37 10 46Q-4 15-14 26Q-1 27 10 46Q9 20 24 16Q15 27 10 46Q35 19 43 40Q30 30 10 46Q32 37 38 55Q26 43 10 46','#36bf86')+dot(9,47,3,'#90532c')+dot(14,48,3,'#734523'),0,'3 119')
const drink=move('sip',arm('M94 86Q109 89 108 76')+line('M108 77l-4-12m1 13 7-2','white')+
  path('M94 63l18-6-5 14z','#ffa13e')+dot(111,58,4,'white')+dot(111,58,3,'#ffdb67')+
  line('M104 62l-8-10','#ff6488')+line('M106 59l-3-10','#ddd',1)+path('M98 52q3-9 12-4','#6bd3ff'),0,'94 86')
const shades=path('M33 69h54v4H33zM34 68h24v7q0 7-7 7H41q-7 0-7-7zM62 68h24v7q0 7-7 7H69q-7 0-7-7z','#201c32')+move('shine',line('M40 79l6-9M68 79l6-9','#fff',2.4))+line('M50 91q10 8 20 0','#24203a',3.5)
const caps={
  schnee:line('M12 55L60 16L108 55','white',8)+[27,42,79,92].map(x=>dot(x,21+Math.abs(60-x)*.81,3.2,'white')).join('')+'<rect x="74" y="20" width="16" height="7" rx="3.5" fill="white"/>',
  weihnachten:move('cap',path('M43 18C47-11 84-10 89 16L83 18Q71 1 74 19Z','#E23B4A')+dot(87,17,5.5,'white'),0,'60 20')+'<rect x="41" y="13" width="36" height="9" rx="4.5" fill="white"/>'+garland,
  silvester:tilt(-10,'<rect x="48" y="-6" width="24" height="25" rx="3" fill="#1E1B2E"/>'+line('M50 13H70','#ffc94a',4)+line('M52 -2V8','#494662',2)+'<ellipse cx="60" cy="18" rx="18" ry="4" fill="#1E1B2E"/>'),
  geburtstag:tilt(8,path('M47 18L60-6L72 18Z','#7C5CFF')+dot(60,-4,4.5,'#ff72ad')+dot(60,6,2,palette[0])+dot(55,14,2,palette[0])+dot(65,13,2,palette[0])),
  urlaub:'<ellipse cx="60" cy="18" rx="31" ry="5" fill="#E8C170"/>'+path('M45 17Q45 0 60 0T75 17','#f5d485')+line('M47 13H73','#df5045',3),
}
export function festive(s, snow=false, midnight=false){
  const art={hat:caps[s]||'',behind:'',front:'',expression:cheeks+laugh}
  if(s==='schnee'||(s==='weihnachten'&&snow)){
    art.behind=flakes(10,0)
    art.front=flakes(4,23)
  }
  if(s==='schnee'){
    art.expression=cheeks+[47,73].map(x=>dot(x,74,11,'white')+dot(x,70.5,5,'#24203A')+dot(x+2,68.5,1.6,'white')).join('')+
      '<ellipse cx="60" cy="93" rx="6" ry="7"/>'+dot(60,97,2.5,'#ff8699')+move('catch',dot(60,-10,2.7,'white'))
    art.front+=move('hill',path('M-15 112Q0 107 22 111Q39 106 60 110Q78 105 99 111Q115 107 136 112V145H-15Z','#F4FAFF'),0,'60 131')
  }
  if(s==='weihnachten'){
    art.behind+=sparkle(20,8)+sparkle(93,1)+sparkle(7,28)+sparkle(103,21)
    art.front+='<g style="transform-box:view-box;transform-origin:0 0" transform="translate(9 -4)">'+gift+'</g><g style="transform-box:view-box;transform-origin:0 0" transform="translate(-7 -3)">'+tree+'</g>'
  }
  if(s==='silvester'){
    art.behind=fireworks(midnight)
    art.expression+=move('cheer',arm('M25 86Q10 87 13 63'),0,'25 86')+arm('M94 85Q104 87 109 78')+
      line('M109 78L121 57','#b7c8db')+move('star',rays(121,57,6,8,'#ffe792'),0,'121 57')+
      repeat(6,i=>move('spark',dot(121+Math.cos(i*1.047)*6,57+Math.sin(i*1.047)*6,1.3,'#fff5b0'),i*.11,'121 57'))
  }
  if(s==='geburtstag'){
    art.behind=confetti
    art.expression+=arm('M26 88Q15 98 9 94')+move('balloon',line('M9 94Q3 64 10 42','#ffd8f2',1)+
      '<ellipse cx="10" cy="30" rx="11" ry="13" fill="#FF6B7A"/>'+dot(7,25,3,'#ffa9be'),0,'9 94')
    art.front='<g style="transform-box:view-box;transform-origin:0 0" transform="translate(-7 -6)">'+cake+'</g>'
  }
  if(s==='party'){
    art.behind=disco()
    art.expression=cheeks+smile+dot(60,92,4,'#7857ea')+move('horn',line('M62 92h25','#ff619e',6)+line('M67 90v4m6-4v4m6-4v4m6-4v4','#ffe571',2),0,'60 92')
    art.lights='<g data-plane="partyMask">'+repeat(6,i=>move('spot',dot(9+i*16,65+i%3*15,5+i%3,palette[i%5]),i*.3))+'</g>'
  }
  if(s==='urlaub'){
    art.behind=sea+palm+dot(100,16,7,'#ffc94a')+move('sun',rays(100,16,14,8,'#ffc94a'),0,'100 16')
    art.expression=cheeks+shades+drink
    art.front=path('M-12 113Q60 101 132 113V144H-12Z','#F2D38A')+dot(21,117,1.4,'#dabb6b')+dot(95,114,1.5,'#dabb6b')
  }
  return art
}

export const festiveStyle = `
:host([data-fest]) :is(.stage,svg[role=img]){clip-path:circle(51.42857% at center)}
:host([data-fest]) [transform]{transform-box:view-box;transform-origin:0 0}
.stage .partyMask{clip-path:inset(48.57% 24.29% 17.14% round 6%);opacity:.48}
.schnee .body{animation:ocSway 3s ease-in-out infinite}
.weihnachten .body{animation:ocRock 1.2s ease-in-out infinite}
:is(.silvester,.geburtstag) .body{animation:ocHop .8s ease-in-out infinite}
.party .body{animation:ocDance .7s ease-in-out infinite}
.urlaub .body{animation:ocLean 5s ease-in-out infinite}
.oc-flake{animation:ocFall 4s linear infinite}
.oc-paper{animation:ocFall 3.2s linear infinite}
.oc-spin{animation:ocTurn 1.1s linear infinite}
.oc-catch{animation:ocCatch 4s linear infinite}
.oc-hill{animation:ocGrow 8s ease-in-out infinite alternate}
.oc-cap{animation:ocCap 2.4s ease-in-out infinite}
.oc-blink{animation:ocBlink 1.2s ease-in-out infinite}
.oc-burst{animation:ocBurst 2.4s ease-out infinite}
.oc-trail{animation:ocTrail 2.4s linear infinite}
.oc-star{animation:ocFlash .24s steps(2) infinite}
.oc-spark{animation:ocSpark .7s ease-out infinite}
.oc-cheer{animation:ocCheer .5s ease-in-out infinite}
.oc-balloon{animation:ocFloat 2.6s ease-in-out infinite}
.oc-flame{animation:ocFlame .35s ease-in-out infinite alternate}
.oc-mirror{animation:ocBlink .5s steps(2) infinite}
.oc-beam{animation:ocBeam 3s ease-in-out infinite}
.oc-spot{animation:ocSpot 1.8s linear infinite}
.oc-note{animation:ocNote 2s linear infinite}
.oc-horn{animation:ocHorn 1.4s ease-in-out infinite}
.oc-palm{animation:ocPalm 4s ease-in-out infinite}
.oc-sun{animation:ocTurn 10s linear infinite}
.oc-sea{animation:ocSea 2.4s linear infinite}
.oc-shine{animation:ocBlink 3s ease-in-out infinite}
.oc-sip{animation:ocSip 4.4s ease-in-out infinite}
@keyframes ocSway{0%,100%{transform:rotate(-2deg)}50%{transform:rotate(2deg)}}
@keyframes ocRock{0%,100%{transform:rotate(-2.5deg)}25%,75%{transform:translateY(-2%)}50%{transform:rotate(2.5deg)}}
@keyframes ocHop{0%,100%{transform:scale(1.05,.94)}45%{transform:translateY(-5%) scale(1,.96)}}
@keyframes ocDance{0%,100%{transform:rotate(-6deg)}25%,75%{transform:translateY(-3%)}50%{transform:rotate(6deg)}}
@keyframes ocLean{0%,100%{transform:rotate(-1deg)}50%{transform:rotate(-5deg)}}
@keyframes ocFall{0%{transform:translate(0,-4%)}30%{transform:translate(4%,28%)}70%{transform:translate(-4%,72%)}100%{transform:translate(0,104%)}}
@keyframes ocCatch{0%{transform:translateY(0)}96%{transform:translateY(73.57%);opacity:1}99%,100%{transform:translateY(73.57%);opacity:0}}
@keyframes ocGrow{from{transform:scaleY(.82)}to{transform:scaleY(1.06)}}
@keyframes ocCap{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(6deg)}}
@keyframes ocBlink{50%{opacity:.23}}
@keyframes ocBurst{0%,18%{transform:scale(.1);opacity:0}20%{opacity:1}55%{transform:scale(1);opacity:1}84%,100%{transform:scale(1.13);opacity:0}}
@keyframes ocTrail{0%{transform:translateY(48%);opacity:0}8%{opacity:1}19%,100%{transform:translateY(0);opacity:0}}
@keyframes ocFlash{to{transform:rotate(44deg)}}
@keyframes ocSpark{to{transform:scale(2.5);opacity:0}}
@keyframes ocCheer{0%,100%{transform:rotate(-10deg)}50%{transform:rotate(14deg)}}
@keyframes ocFloat{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg) translateY(-2.86%)}}
@keyframes ocFlame{to{transform:scale(.8,.72) rotate(9deg)}}
@keyframes ocBeam{0%,100%{transform:rotate(-24deg)}50%{transform:rotate(24deg)}}
@keyframes ocSpot{from{transform:translateX(-20%)}to{transform:translate(65%,8%)}}
@keyframes ocNote{0%{opacity:0}30%{opacity:1}100%{transform:translate(6%,-45%);opacity:0}}
@keyframes ocHorn{0%,100%{transform:scaleX(.16)}40%,70%{transform:scaleX(1)}}
@keyframes ocPalm{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}
@keyframes ocTurn{to{transform:rotate(360deg)}}
@keyframes ocSea{to{transform:translateX(-17.1429%)}}
@keyframes ocSip{0%,63%,100%{transform:none}78%,88%{transform:translate(-19%,16%) rotate(-16deg)}}
:host(:is([motion=off],[motion=blink])) [class^=oc-]{animation:none!important}
@media(prefers-reduced-motion:reduce){
  :host([data-fest]) *,.oc-blink{animation:none!important}
  .oc-flake,.oc-paper{transform:translateY(40px)}
  .oc-flake:nth-child(2n),.oc-paper:nth-child(2n){transform:translateY(84px)}
  .oc-flake:nth-child(3n),.oc-paper:nth-child(3n){transform:translateY(60px)}
  .oc-catch{transform:translateY(69px)}
  .oc-trail{opacity:0}
  .oc-beam:first-child{transform:rotate(-24deg)}
  .oc-beam:nth-child(2){transform:rotate(24deg)}
  [data-plane=partyMask]{clip-path:inset(58px 24px 14px round 8px);opacity:.45}
}
`
export const festiveCircles = Object.entries({
  schnee:['#3A5A8C','#16233F'],weihnachten:['#5A2A3A','#1A1A2E'],silvester:['#2A2F6A','#0E0E24'],
  geburtstag:['#6A3A6A','#1E142E'],party:['#4A2470','#140C24'],urlaub:['#2A7A9A','#143040'],
}).map(([id,[a,b]])=>`
.hut>button:has(haus-huettchen[data-fest="${id}"])::before,.hut-test haus-huettchen[data-fest="${id}"]::before{
 content:"";position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle at 50% 35%,${a},${b});animation:occasionIn .6s both;z-index:-1}
`).join('')+`
.hut>button:has(haus-huettchen[data-fest]),.hut-test haus-huettchen[data-fest]{isolation:isolate}
.hut>button:has(haus-huettchen[data-fest=geburtstag]) strong{font-size:clamp(12px,3.8cqw,16px);text-wrap:balance}
.hut-test section:has([data-fest]){flex-direction:column;text-align:center;gap:4px}
.hut-test section haus-huettchen[data-fest]{width:min(46vw,180px);border-radius:50%}
@keyframes occasionIn{from{opacity:0}to{opacity:1}}
@media(prefers-reduced-motion:reduce){.hut>button::before,.hut-test haus-huettchen::before{animation:none!important}}
`
