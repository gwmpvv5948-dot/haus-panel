const each=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const dot=(x,y,r,f='white',ry=r)=>`<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${ry}" fill="${f}"/>`
const path=(d,f)=>`<path d="${d}" fill="${f}"/>`
const line=(d,f,w=2)=>`<path d="${d}" stroke="${f}" stroke-width="${w}" fill="none"/>`
const rect=(x,y,w,h,f,r=2)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"/>`
const move=(name,x,y,art,lag=0)=>`<g class="hw${name}" style="transform-box:view-box;transform-origin:${x}px ${y}px;animation-delay:-${lag}s">${art}</g>`
const arm='#2F9E86',ink='#24203A',foam='#F4F8FF'
const cheeks=dot(34,88,5,'#ED9EAB')+dot(86,88,5,'#ED9EAB')
const bubbles=n=>each(n,i=>{
  const x=[9,117,18,102,5,111,25,96,12,108][i], y=88-i%3*11,r=2.4+i%4*.85
  return move(i%2?'Float':'Drift',x,y,`<circle cx="${x}" cy="${y}" r="${r}" fill="#ffffff24" stroke="white" stroke-width="1.1"/>`+dot(x-r*.4,y-r*.4,.8),i*3.2/n)
})
const foamDots=[[-8,101,5],[1,99,5],[9,100,5],[17,101,5],[25,100,4],[33,101,4],[41,102,3],[49,102,3],[57,103,3],[65,103,3],[73,102,3],[81,101,4],[89,100,5],[97,99,5],[105,100,5],[113,99,5],[121,99,5],[129,100,5]]
const stack=each(3,i=>{
  const y=110-i*4
  return path('M17 '+y+'q3 7 9 7h15q6 0 9-7Z','#94B6D8')+
    dot(33.5,y,16.5,'white',3.3)+dot(33.5,y,12,'#739DCB',2.2)+dot(33.5,y,10,'#EAF5FF',1.5)
})
const sink=rect(-12,104,144,31,'url(#steel)')+line('M-12 118H132','#ffffff24',1)+
  move('Foam',60,104,rect(-12,99,144,6,'#D9E5F7')+
    foamDots.map(([x,y,r])=>dot(x,y+2.4,r,'#CFDDF2')).join('')+
    foamDots.map(([x,y,r])=>dot(x,y,r,foam)).join('')+
    dot(2,97,1.3)+dot(21,99,1)+dot(98,97,1.3)+dot(116,98,1))+
  [8,54,86,112].map((x,i)=>move('Pour',x,103,path(`M${x-5} 103h10v${4+i}a5 5 0 0 1-10 0Z`,'#ECF3FF'),i*.6)).join('')+
  rect(-12,101.5,144,4,'#E3E8F2')+stack
const plate=move('Dish',94,84,line('M94 84Q103 87 108 96',arm,6)+
  dot(113,89,14,'#729AC6')+dot(113,89,13)+dot(113,89,10,'#5589BC')+dot(113,89,8.5,foam)+
  line('M105 87Q106 81 113 81','white',1.5)+dot(108,96,3.8,arm)+dot(118,94,3)+dot(115,96,2)+dot(120,91,2)+
  move('Flash',104,80,path('M104 74L105 79L110 80L105 81L104 86L103 81L98 80L103 79Z','#FFF6C8')))
// Hüttchen's right hand is on the viewer's left. Keep the pad above the dishes.
const sponge=move('Reach',26,84,line('M26 84Q20 93 33.5 95',arm,5.4))+
  move('Scrub',33.5,95,rect(26.5,94,14,8,'#FFD45C')+
    rect(26.5,99.5,14,3,'#309765',1.3)+line('M29 96h3','#FFF0A3',1.2)+
    dot(33.5,94.5,3.8,arm)+dot(27,100,1.5)+dot(40,101,1.3))
// Generate synchronized CSS keyframes once. The arm flexes about the shoulder
// while the sponge stays flat on the foreshortened top plate.
function scrubFrames(reach){
  return each(25,i=>{
    const angle=i*Math.PI/12
    const x=7*Math.cos(angle),y=2.1*Math.sin(angle)
    const turn=Math.atan2(11+y,7.5+x)-Math.atan2(11,7.5)
    const scale=Math.hypot(7.5+x,11+y)/Math.hypot(7.5,11)
    const transform=reach ? `rotate(${turn.toFixed(4)}rad) scale(${scale.toFixed(4)})`
      : `translate(${(x/1.4).toFixed(3)}%,${(y/1.4).toFixed(3)}%) rotate(${(5*Math.sin(angle)).toFixed(2)}deg)`
    return `${(100*i/24).toFixed(3)}%{transform:${transform}}`
  })
}
const dish={
  defs:'<linearGradient id="steel" x2="0" y2="1"><stop stop-color="#A9B5CB"/><stop offset="1" stop-color="#6E7A92"/></linearGradient>',
  behind:each(64,i=>rect(-19+i%8*20,-19+Math.floor(i/8)*20,18,18,'#ffffff0d')),
  roof:dot(35,47,3,foam)+dot(40,44,4.6,foam)+dot(46,40,3.8,foam)+dot(49,43,2.6,foam),
  expression:cheeks+line('M39 77q8-10 16 0M65 77q8-10 16 0',ink,3.4)+dot(60,91,3.8,ink,4.9)+dot(60,91,1.7,'#FF8294',2.6)+
    line('M54 88q-1 3 0 6M66 88q1 3 0 6','#227261',1.3)+plate+
    each(2,i=>move('Note',98,30,`<text x="${96+i*7}" y="35" fill="#FFE18D" font-size="12">${i?'♫':'♪'}</text>`,i*1.2)),
  front:sink+sponge+bubbles(5)
}
const sock=path('M0 0H10V15Q10 19 19 20Q25 23 21 28Q19 30 4 24Q0 22 0 18Z','#6BA8FF')+line('M1 5H9M1 9H9','white',1.4)
const peg=(x,y)=>rect(x,y,3,6,'#E2B04A',1)
const laundryLine=line('M-14 6Q60 24 134 6','#E6DCC8',1.3)+
  move('Hang',5,10,'<g transform="translate(0 10)">'+sock+'</g>'+peg(4,7))+
  move('Hang',111,10,path('M104 10l-7 5 3 5 3-2v17h14V18l4 2 3-5-7-5q-7 5-13 0','#FFB35C')+peg(103,7)+peg(115,7),1.5)+
  each(4,i=>move('Drop',0,0,path('M'+[13,117,19,104][i]+' 40q-3 5 0 6q3-1 0-6','#8FD3FF'),i*.45))
const tub=dot(60,104,61.5,'#8C5A30',8)+dot(60,104,60,'#5FB8E0',6.5)+
  each(12,i=>dot(7+i*9,102+i%3,1+i%3*.7,foam))+
  '<g style="transform-box:view-box;transform-origin:0 0" transform="rotate(-8 108 93)">'+
  rect(95,68,27,54,'#C8955A',3.5)+rect(98,75,21,45,'#DDE3EC')+
  each(14,i=>line('M99 '+(77+3*i)+'h19','#A3AEBF',1.4))+'</g>'
const wall=path('M0 104Q60 117 120 104L113 133H7Z','#A86E3C')+
  each(5,i=>line('M'+(20+i*20)+' 109v23','#8C5A30',1))+
  line('M2 113Q60 124 118 113M6 125Q60 133 114 125','#5E6470',3)+line('M0 104Q60 117 120 104','#C08850',3.5)
const laundry={
  behind:laundryLine,
  expression:cheeks+[47,73].map(x=>dot(x,74,11)+dot(x+3,77,5.7,ink)+dot(x+5,74,1.8)).join('')+
    move('Tongue',67,92,path('M63 89Q65 99 70 95Q72 93 68 87Z',ink)+path('M65 90Q67 96 69 94L68 89Z','#FF7A8A'))+
    line('M52 87Q60 93 68 87',ink,3),
  front:tub+
    move('Rub',94,86,line('M94 86Q101 93 110 92',arm,6)+path('M103 90Q113 87 120 94L117 105Q108 105 101 100Z','#FF6B7A')+
      line('M107 99l7-5M112 103l4-3','#D94A5C',1.3)+dot(116,94,2)+dot(103,100,2)+dot(110,92,3.8,arm))+
    each(4,i=>move(i%2?'Spray':'Splash',112,92,dot(105+3*i,95-i,1.4,'#BFE7FF'),i*.25))+
    move('Sock',26,86,'<g transform="translate(8 98)">'+sock+'</g>'+line('M26 86Q19 98 14 101',arm,6)+dot(14,101,3.8,arm))+
    each(2,i=>move('Ripple',14,104,'<ellipse cx="14" cy="104" rx="7" ry="2" fill="none" stroke="white"/>',i*.8))+
    wall+bubbles(4)
}
export const washArt={spuelen:dish,waschen:laundry}
const anim={
  Foam:[1.3,'0%,100%{transform:scaleY(.94)}50%{transform:scale(1.015,1.05)}'],
  Pour:[2.6,'0%,100%{transform:scaleY(.6)}50%{transform:scaleY(1.15)}'],
  Dish:[2.4,'0%,26%,100%{transform:rotate(-55deg)}48%,60%{transform:rotate(46deg) translateY(7%)}'],
  Flash:[2.4,'0%,20%,100%{opacity:0;transform:scale(.3)}10%{opacity:1;transform:rotate(90deg) scale(1.15)}'],
  Scrub:[1.2,scrubFrames(false),'linear'],
  Reach:[1.2,scrubFrames(true),'linear'],
  Note:[2.4,'0%,100%{opacity:0}40%{opacity:1}100%{transform:translate(6%,-18%)}'],
  Hang:[3,'0%,100%{transform:rotate(-5deg)}50%{transform:rotate(5deg)}'],
  Drop:[1.8,'0%,100%{opacity:0}35%{opacity:1}100%{transform:translateY(24%)}'],
  Rub:[.5,'0%,100%{transform:rotate(-14deg)}50%{transform:rotate(12deg)}'],
  Sock:[1.6,'0%,100%{transform:rotate(6deg)}50%{transform:rotate(-16deg)}'],
  Ripple:[1.6,'0%{transform:scale(.3)}100%{opacity:0;transform:scale(1.6)}'],
  Tongue:[.5,'50%{transform:translateY(.43%)}']
}
for(const [i,sign] of ['','-'].entries()){
  anim[i?'Float':'Drift']=[3.2,`0%{opacity:0;transform:translateY(10%)}20%,82%{opacity:1}90%{transform:translate(${sign}4%,-22%) scale(1)}100%{opacity:0;transform:translate(${sign}4%,-23%) scale(1.4)}`]
  anim[i?'Splash':'Spray']=[1,`0%,100%{opacity:0}25%{opacity:1}100%{transform:translate(${sign}8%,-13%)}`]
}
export const washStyle=`
:is(.spuelen,.waschen){clip-path:circle(51.42% at center);background:radial-gradient(#2E6A96,#13233C)}
.waschen{background:radial-gradient(#3C7A6A,#14302A)}
@keyframes hwSway{0%,100%{transform:rotate(-2deg)}50%{transform:rotate(2deg)}}
@keyframes hwPush{50%{transform:scale(1.01,.98)}}
@media(prefers-reduced-motion:no-preference){
:host(:not([motion=off],[motion=blink])) .spuelen .body{animation:hwSway 1.2s ease-in-out infinite}
:host(:not([motion=off],[motion=blink])) .waschen .body{animation:hwPush .5s ease-in-out infinite}
${Object.entries(anim).map(([k,[dur,frames,timing='ease-in-out']])=>`@keyframes hw${k}{${frames}}
:host(:not([motion=off],[motion=blink])) .hw${k}{animation:hw${k} ${dur}s ${timing} infinite}`).join('\n')}
}
@media(prefers-reduced-motion:reduce){.hwDish{transform:rotate(-55deg)}}
`
