import {roofTiles, solarPanel} from './hut-props.js'

export const cartoons = {
  gummi:'Gummi-Winken', lachanfall:'Lachanfall', doppelblick:'Doppel-Blick',
  dachflug:'Dach fliegt hoch', panik:'Panik-Rennen', zerfliessen:'Zerfließen',
  langziehen:'Langziehen', gruen:'Grün im Gesicht'
}
export function episode(h,status,now){
  if(h.cartoonStatus===status)return
  h.cartoonStatus=status
  h.intro=[]
  if(status==='alarm'){
    if(now-h.lastRoof<60000)return
    h.lastRoof=now
    h.intro=['dachflug','panik']
  }else if(status==='notice')h.intro=['doppelblick']
  h.intro=h.intro.filter(s=>h.allowed(s))
}

const group=(key,art,x=60,y=113,delay=0)=>`<g class="ct${key}" style="transform-box:view-box;transform-origin:${x}px ${y}px;animation-delay:${delay}s">${art}</g>`
const path=(d,c='#24203A',w=3.5)=>`<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" vector-effect="non-scaling-stroke"/>`
const dot=(x,y,r,c='#24203A',ry=r)=>`<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${ry}" fill="${c}"/>`
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
const jade='#309F87', blue='#8FD3FF', gold='#FFE08A'
const arm=d=>path(d,jade,5)
const cloud=(x,y,c,r=4)=>dot(x-r,y,r,c)+dot(x+r,y,r,c)+dot(x,y-r*.55,r*1.15,c)
const smile=path('M50 94Q60 102 70 94')
const laugh='<path d="M47 89H73Q60 109 47 89"/>'+dot(60,95,5,'#ff7388',2.4)
const oh=dot(60,94,5,undefined,6.4)
const shape='M24 58H96V98Q96 106 88 106H32Q24 106 24 98Z'
const roof=`<g fill="${jade}"><rect x="76" y="24" width="12" height="24" rx="3"/><path d="M14 60L60 22L106 60" stroke="${jade}" stroke-width="13"/>${roofTiles}${solarPanel}</g>`
const feet=dot(45,108,9,'#387F6C',5)+dot(75,108,9,'#387F6C',5)
function house({noRoof,nofeet,eyes,front='',tint='',mouth}){
  return (nofeet?'':feet)+`<path d="${shape}" fill="url(#ctMint)"/>`+tint+(noRoof?'':roof)+
    '<g data-plane="restFace">'+dot(34,87,5,'#df9ba8')+dot(86,87,5,'#df9ba8')+
    (eyes==='none'?'':eyes)+mouth+'</g>'+front
}
function eyesFor(s,soft){
  const half=['gruen','zerfliessen'].includes(s)
  const big=['panik','dachflug'].includes(s)
  const double=s==='doppelblick'
  const brows=path('M32 57Q45 50 58 57M62 57Q75 50 88 57')
  return [47,73].map(x=>{
    const r=big&&!soft?14:11
    const px=x+(s==='panik'?2:0)
    const pupil=dot(px,74,big?3.6:s==='langziehen'?5:6)+dot(px+1.6,72,1.3,'white')
    const eye=dot(x,74,r,'white')+(double?group('Pupil',pupil,x,74):pupil)
    return double?group('Eye',eye,x,74):eye+(half?`<path fill="#5ed3b4" d="M${x-11} 75a11 13 0 0 1 22 0Z"/>`+path(`M${x-11} 75h22`):'')
  }).join('')+(half?path('M35 58L55 50M65 50L85 58'):double?group('Shock',brows):big?'':brows)
}
const drops=(shock=false)=>repeat(4,i=>{
  const x=i%2?93:27,y=i<2?71:82
  return group((shock?'Sweat':'Tear')+(i%2?'R':'L'),dot(x,y,1.4,blue,2.7),x,y,shock?i*.04:-i*.24)
})
export function cartoonFigure(s,soft){
  let behind='',front='',over='',tint='',mouth=oh,eyes='none'
  if(s==='gummi'){
    eyes=path('M39 76q8-11 16 0M65 76q8-11 16 0')
    mouth=laugh
    const hand=group('Hand',arm('M110 64L114 52')+dot(114,52,4.6,jade),110,64,-.09)
    front=arm('M26 84Q20 95 16 94')+group('Wave',arm('M94 82L103 74')+
      group('Elbow',arm('M103 74L110 64')+hand,103,74),94,82)
  }else if(s==='lachanfall'){
    eyes=path('M39 67L53 74L39 81M81 67L67 74L81 81')
    mouth=laugh
    front=arm('M26 84Q20 95 14 94M94 84Q101 95 106 94')+drops()
    behind=repeat(3,i=>group('Ha',`<text x="${86+i*8}" y="59" font-size="11" font-weight="800" fill="${gold}">ha</text>`,95,59,-i*.53))
  }else if(s==='doppelblick'){
    mouth=group('Start',smile)+group('Shock',oh)+drops(true)
  }else if(s==='dachflug'){
    mouth='<rect x="49" y="89" width="22" height="10" rx="4" fill="white" stroke="#24203a" stroke-width="2.5"/>'+path('M50 94H70M56 90V98M64 90V98',undefined,1.6)
    front=(!soft?repeat(3,i=>group('Steam',cloud(46+i*14,55,'#E8F0FF'),46+i*14,55,i*.25)):'')+
      group('Lid',roof,60,55)+group('Flash',path('M4 35l8 4M2 49h9M116 35l-8 4M118 49h-9',gold,2))
  }else if(s==='panik'){
    behind=group('Wheel',`<g stroke="${jade}" fill="none" stroke-dasharray="9 6"><circle cx="60" cy="112" r="11" stroke-width="5"/><circle cx="60" cy="112" r="6" stroke-width="3" opacity=".6"/></g>`,60,112)+
      repeat(3,i=>group('Dust',cloud(43,110,'#C9B9A6',2.8),43,110,-i*.3)+group('Speed',path(`M18 ${55+i*14}h14`,'white',2),18,55,-i*.13))
    front=group('Row',arm('M26 84Q12 82 12 66'),26,84)+group('Row',arm('M94 84Q108 82 108 66'),94,84,-.1)+drops()
  }else if(s==='zerfliessen'){
    mouth=path('M52 97q8-8 16 0')
    front=repeat(3,i=>group('Drip',dot([25,94,28][i],84,2,'#5ed3b4',5),60,80,i*.13))
    over=group('Pool',dot(60,113,50,'#4cbfa2',8.5)+dot(60,112,44,'#5ed3b4',5.5)+dot(44,110,6,'#acf1dc',1.4))+
      group('Rain',cloud(60,8,'#7D88A8',10)+'<rect x="41" y="9" width="38" height="8" rx="4" fill="#7D88A8"/>'+
        repeat(4,i=>group('Drop',path(`M${44+10*i} 18v5`,blue,2),60,18,-i*.17)))
  }else if(s==='langziehen'){
    front=group('Touch',dot(60,22,9,'#ffffff66')+dot(60,22,5,'white'))
    over=group('Zing',path('M18 30l-8-6M35 18l-5-9M60 12V1M85 18l5-9M102 30l8-6',gold,2))
    mouth=group('Oh',oh)+group('Smile',smile)
  }else if(s==='gruen'){
    tint=group('Tint',`<path d="${shape}" fill="url(#ctLime)"/>`)
    mouth=path('M48 96q4-7 8-2q4-6 8 0q4-5 8 2')
    front=group('Fan','<path d="M106 78L94 65Q101 56 115 59Z" fill="#FF8FA8"/>'+path('M106 77L98 65M106 77L104 62M106 77L111 62','#D96A86',1.3),106,78)+
      arm('M94 85Q104 86 106 78M26 84Q18 96 14 94')+group('Cough',cloud(54,96,'#B9C98A',2),54,96)
    behind=group('Fog',dot(11,31,7)+dot(23,23,6)+dot(104,45,7)+dot(114,35,5)).replaceAll('#24203A','#8A9A5A')+
      '<text x="7" y="34" fill="#eef5cf" font-size="8" font-weight="700">CO₂</text>'
  }
  if(['doppelblick','dachflug'].includes(s))over+=group(s==='dachflug'?'Red':'Badge',
    dot(104,21,11,s==='dachflug'?'#E5484D':'#F5B544')+path('M104 15v6','white')+dot(104,26,1.8,'white'),104,21)
  if(eyes==='none')mouth+=eyesFor(s,soft)
  let art=house({noRoof:s==='dachflug',nofeet:s==='panik',eyes,front,tint,mouth})
  if(s==='lachanfall'||s==='dachflug')art=group(s==='lachanfall'?'Shake':'Jitter',art)
  if(s==='panik')art=group('Run',art)
  if(s==='gummi')art=group('Bob',art)
  art=group(s,art,s==='lachanfall'?35:60)
  if(s==='zerfliessen')art='<g data-plane="ctTub">'+art+'</g>'
  return `<svg class="ctArt ${s} ${soft?'ctSoft':''}" viewBox="-10 -10 140 140" fill="#24203A" stroke-linecap="round" stroke-linejoin="round"><defs>
    <linearGradient id="ctMint" x2="0" y2="1"><stop stop-color="#66E4C2"/><stop offset=".72" stop-color="#5ED3B4"/><stop offset="1" stop-color="#49A58C"/></linearGradient>
    <linearGradient id="ctLime" x2="0" y2="1"><stop stop-color="#9BCB3A" stop-opacity="0"/><stop offset=".5" stop-color="#9BCB3A" stop-opacity=".7"/><stop offset="1" stop-color="#7FB02A" stop-opacity=".95"/></linearGradient>
    </defs><g data-plane="sq">${behind}${art}${over}</g></svg>`
}
