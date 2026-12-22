const roof='#1D6253', gold='#FFE08A', pink='#FF8FA8'
const g=(c,s,t='')=>`<g class="${c}"${t?' transform="'+t+'"':''}>${s}</g>`
const dot=(x,y,r,f,ry=r)=>`<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${ry}" fill="${f}"/>`
const path=(d,f)=>`<path d="${d}" fill="${f}"/>`
const line=(d,w,f)=>`<path d="${d}" fill="none" stroke="${f}" stroke-width="${w}"/>`
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const gradient=(id,a,b,alpha)=>`<radialGradient id="${id}" cx="43%" cy="40%" r="55%"><stop stop-color="${a}" stop-opacity="${alpha}"/>${b?'<stop offset=".6" stop-color="'+b+'" stop-opacity=".2"/>':''}<stop offset="1" stop-color="${b||a}" stop-opacity="0"/></radialGradient>`
const duvet='M80 117V31Q80 26 86 26H112Q126 26 126 42V101Q126 117 110 117Z'
const defs=`<defs>
<linearGradient id="nsBody" x2="0" y2="1"><stop stop-color="#3D8B77"/><stop offset=".75" stop-color="#3A8370"/><stop offset="1" stop-color="#286356"/></linearGradient>
<linearGradient id="nsBed"><stop stop-color="#7062E4"/><stop offset=".5" stop-color="#7C6CF0"/><stop offset="1" stop-color="#7466EA"/></linearGradient>
${gradient('nsLight','#ABA1FF','#8E80F8',.55)+gradient('nsSeam','#4A3CB8','',.7)+gradient('nsShade','#4A3CB8','',.45)}
<clipPath id="nsCover">${path(duvet,'white')}</clipPath>
<clipPath id="nsCircle">${dot(60,60,72,'white')}</clipPath>
<clipPath id="nsDream">${dot(22,16,22,'white',15)}</clipPath></defs>`
const feet=dot(44,118,9,'#214D43',7)+dot(76,118,9,'#214D43',7)
const top=path('M14 61L60 24L106 61Z',roof)+line('M14 61L60 24L106 61',13,roof)
const panel=g('hut-solar',path('M-9-4.5H9V4.5H-9Z','#3A4C8C')+line('M-3-4V4M3-4V4M-9 0H9',.8,'#6C82D0'),'translate(84 44) rotate(40)')
const back=feet+path('M24 58H96V90Q96 114 78 114Q62 114 60 101Q58 114 42 114Q24 114 24 90Z','url(#nsBody)')+
  line('M60 101V86',2,'#234E43')+line('M32 46V32',12,roof)+top+
  repeat(3,i=>line('M'+(45-10*i)+' '+(34+i*10)+'q'+'5 6 10 0 '.repeat(3+i*2),1.6,'#154639'))+panel
const side=line('M-5 120H126',2,'#2B305E')+dot(26,110,32,'#8C96F0',10)+line('M1 106Q24 99 50 106',2,'#B3BEFF')+
  g('nsBreath',g('',back,'translate(-4 6) rotate(-90 60 60)'))+
  g('nsBed',path(duvet,'url(#nsBed)')+'<g clip-path="url(#nsCover)">'+
  [47,85].map(y=>dot(98,y,16,'url(#nsLight)',19)+dot(112,y+3,10,'url(#nsShade)',20)).join('')+
  dot(103,66,16,'url(#nsSeam)',4.5)+'</g>'+line('M80 117V31Q80 26 86 26',3,'#B3A8FF')+dot(81,46,4,roof))
const heart=path('M0 4Q-7-1-3-3Q-1-4 0-2Q3-5 4-2Q5 1 0 4',pink)
const star=(x,y)=>g('nsTwinkle',path('M0-3L1-1L3 0L1 1L0 3L-1 1L-3 0L-1-1Z',gold),`translate(${x} ${y})`)
const zz=x=>[0,1].map(i=>`<text class="nsZ" x="${x+i*9}" y="${29-i*16}" style="animation-delay:-${1.5*i}s" font-size="${14-i*4}" font-weight="800" fill="#C3CBFF">z</text>`).join('')
const face=happy=>g('',feet,'translate(0 -5)')+path('M24 58H96V97Q96 110 87 110H33Q24 110 24 97Z','url(#nsBody)')+
  line('M82 45V32',12,roof)+top+line('M21 57L60 26',3,'#63968D')+panel+
  line('M39 76q8 7 16 0M65 76q8 7 16 0',3.3,'#24203A')+
  (happy?dot(34,88,5,'#DC92A2')+dot(86,88,5,'#DC92A2')+line('M50 92q10 8 20 0',3,'#24203A'):dot(60,93,3,'#263E48',2.4))
const bubble=g('nsBubble',dot(66,100,11,'#BFE6FF47')+line('M55 100a11 11 0 1 1 22 0a11 11 0 1 1-22 0M59 95q3-4 8-3',1,'#DDF2FF'))+
  g('nsPop',repeat(6,i=>g('',line('M66 86v-4',1.3,'#DDF2FF'),'rotate('+i*60+' 66 100)')))
const bear='#C98A4B',sand='#E0B080'
const teddy=g('nsBear',dot(99,109,11,bear,12)+dot(99,111,6,sand)+
  [91,106].map(x=>dot(x,86,5,bear)+dot(x,86,2.7,sand)).join('')+
  dot(99,94,10,bear)+dot(99,97,5,sand,4)+dot(99,95,1.5,'#503323')+line('M93 92h2M103 92h2',1.4,'#503323'))+
  line('M89 81Q99 85 94 105',6,roof)+g('',g('nsHeart',heart),'translate(87 52)')+g('',g('nsHeart nsLate',heart),'translate(103 41)')
const dots=(x,y)=>dot(x,y,3,'#ffffff55')+dot(x-5,y+7,2,'#ffffff55')
function sheep(){
  const n=1+Math.floor(Math.random()*94)
  return g('nsCloud',dots(86,35)+`<path d="M83 25Q73 21 80 13Q78 4 89 6Q96-6 105 5Q118 3 117 13Q128 23 115 26Q110 36 100 31Q88 37 83 25Z" fill="#ffffff2e" stroke="#ffffff55"/>`+
    line('M95 18h13M95 22h13M97 16v9M106 16v9',1.6,bear)+
    g('nsJump',line('M99 13v3M104 13v3',1.5,'#252137')+dot(101,12,6,'white',3)+dot(101,10,3,'white')+dot(107,11,2.5,'#252137'))+
    repeat(3,i=>`<text class="nsCount" style="animation-delay:-${[0,3.2,1.6][i]}s" opacity="${i?0:1}" x="81" y="24" font-weight="800" font-size="7" fill="${gold}">${n+i}</text>`))
}
function dream(kind){
  const sun=g('nsSun',dot(31,20,kind==='sun'?8:6,'#FFCA48'))
  const gift=path('M24 14h12v10H24Z','#E7AB62')+line('M30 14v10M24 17h12',1.5,'#FFF2CA')
  return g('nsCloud',dots(38,35)+dot(22,16,22,'#FFD9A038',15)+'<g clip-path="url(#nsDream)">'+
    (kind==='gift'?gift:sun)+path('M-1 25Q10 19 24 25T46 23V34H-1Z','#6FD39A')+
    g('nsKite',line('M10 11q-3 5 1 8',.7,'white')+path('M10 2l5 5-5 5-5-5Z','#FF6B7A'))+
    g('',heart,kind==='visit'?'translate(31 11) scale(1.7)':'translate(37 7)')+'</g>'+
    '<ellipse cx="22" cy="16" rx="22" ry="15" fill="none" stroke="#ffffff55"/>')
}
const swing=star(60,-8)+g('nsSwing',line('M2 82L60-8L118 82',.9,'#8184B2')+
  g('',face(false),'translate(15.6 16) scale(.74)')+path('M2 82Q60 152 118 82Q60 128 2 82Z',gold)+line('M14 93Q60 128 106 93',1.5,'#FFEFAC'))
const walk=g('nsWalk',g('nsStep',face(false)+line('M93 78q10 3 19-2M93 88q10 3 19-2',6,roof)+
  g('nsCap',path('M44 40Q64 2 95 25Q70 15 76 40Z','#596BD4')+line('M44 40q16-6 32 0',3,'white')+dot(95,25,5,'white'))))
export function sleepArt(s,context={}){
  const right=['traum','rotz'].includes(s)
  const sky=star(right?11:49,10)+star(s==='schafe'?24:107,18)+
    (s==='mond'?'':g('nsTwinkle',path('M0-9A9 9 0 1 0 9 3A8 8 0 0 1 0-9',gold),right?'translate(99 10)':'translate(14 12)'))
  let art
  switch(s){
    case 'seite':art=side+zz(29);break
    case 'mond':art=swing+zz(96);break
    case 'wandeln':art=walk+zz(23);break
    case 'teddy':art=g('nsHug',face(true)+teddy)+zz(28);break
    case 'rotz':art=g('nsFlinch',face(false)+bubble);break
    case 'traum':art=g('nsBreath',face(true))+dream(context.night?.dream);break
    case 'schafe':art=g('nsBreath',face(false))+sheep();break
    default:return ''
  }
  return `<svg class="nacht nsArt ${s}" viewBox="-10 -10 140 140" role="img" stroke-linecap="round" stroke-linejoin="round">${defs}<g clip-path="url(#nsCircle)">${sky+art}</g></svg>`
}

export const nightStyle=`
.nsArt g[transform],.nsArt .nsSwing,.nsArt .nsWalk,.nsArt .nsBed,.nsArt .nsStep,.nsArt .nsHug,.nsArt .nsBear,.nsArt .nsBreath{transform-box:view-box;transform-origin:60px 60px}
.nsArt g[transform]{transform-origin:0 0}
.nsArt .nsBed,.nsArt .nsBreath{transform-origin:60px 118px}
.nsArt .nsSwing{transform-origin:60px -8px}
.nsArt .nsBear{transform-origin:99px 110px}
.nsArt .nsHug{transform-origin:60px 110px}
.nsPop{opacity:0}
.nsLate{opacity:.55}
@media(prefers-reduced-motion:no-preference){
:host(:not([motion=off],[motion=blink])) .nsArt {
${Object.entries({
  Breath:'3',Bed:'3',Swing:'4',Walk:'9',Step:'.9',Cap:'1.8',Hug:'3.6',Bear:'3.6',
  Z:'3',Heart:'3',Twinkle:'3.5',Bubble:'3.2',Pop:'3.2',Flinch:'3.2',Cloud:'2.4',Jump:'1.6',
  Count:'4.8',Sun:'4',Kite:'2.4'
}).map(([name,d])=>'& .ns'+name+'{animation:ns'+name+' '+d+'s '+(['Count','Walk','Jump'].includes(name)?'linear':'ease-in-out')+' infinite}').join('')}
& .nsLate{animation-delay:-1.5s}
}
}
@keyframes nsBreath{50%{transform:scale(1.02,.97)}}
@keyframes nsBed{50%{transform:scale(1.02,1.045)}}
@keyframes nsSwing{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(7deg)}}
@keyframes nsWalk{0%,100%{transform:translateX(-17px)}47%{transform:translateX(17px)}50%{transform:translateX(17px) scaleX(-1)}97%{transform:translateX(-17px) scaleX(-1)}}
@keyframes nsStep{0%,100%{transform:rotate(-3deg)}50%{transform:translateY(-3px) rotate(3deg)}}
@keyframes nsCap{0%,100%{transform:rotate(-6deg)}50%{transform:rotate(6deg)}}
@keyframes nsHug{50%{transform:rotate(4deg)}}
@keyframes nsBear{50%{transform:rotate(-6deg)}}
@keyframes nsZ{0%{opacity:0;transform:translateY(12px)}35%{opacity:.9}100%{opacity:0;transform:translateY(-16px) scale(.6)}}
@keyframes nsHeart{0%{opacity:0}30%{opacity:1}100%{opacity:0;transform:translateY(-20px)}}
@keyframes nsTwinkle{50%{opacity:.4}}
@keyframes nsBubble{0%,100%{transform:scale(.15)}32%{transform:scale(.7)}53%{transform:scale(.55)}83%{transform:scale(1);opacity:1}89%,99%{transform:scale(1.25);opacity:0}}
@keyframes nsPop{0%,83%,97%,100%{opacity:0}88%{opacity:1;transform:scale(1.1)}}
@keyframes nsFlinch{84%,98%{transform:none}89%{transform:translateY(-4px)}}
@keyframes nsCloud{50%{transform:translateY(-2px)}}
@keyframes nsJump{0%{opacity:0;transform:translateX(-13px)}8%{opacity:1}25%{transform:translate(-6.5px,-6px)}50%{transform:translateY(-8px)}75%{transform:translate(6.5px,-6px)}96%{opacity:1}100%{opacity:0;transform:translateX(13px)}}
@keyframes nsCount{0%,33.32%{opacity:1}33.33%,100%{opacity:0}}
@keyframes nsSun{50%{transform:translateY(-5px)}}
@keyframes nsKite{0%,100%{transform:rotate(-8deg)}50%{transform:rotate(8deg)}}
`
