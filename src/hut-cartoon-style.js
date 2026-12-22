// Keyframes use SVG coordinates. The compositor moves full 140-unit layers.
const frames=[]
function motion(name,seconds,keys,ease='ease-in-out'){
  for(const soft of [false,true]){
  const body=keys.split(';').map(k=>{
    const [at,...parts]=k.split(' ')
    const values=parts.map(p=>{
      let v=p.slice(1)
      if(soft && p[0]!=='o' && name!=='Wheel' && name!=='Badge'){
        const base=p[0]==='s'?1:0
        v=v.split(',').map(n=>(Number(n)+base)/2).join(',')
      }
      switch(p[0]){
        case 'x':case 'y':return 'translate'+p[0].toUpperCase()+'('+(+v/1.4).toFixed(3)+'%)'
        case 'r':return 'rotate('+v+'deg)'
        case 's':return 'scale('+v+')'
        default:return ''
      }
    }).join(' ').trim()
    const opacity=parts.find(p=>p.startsWith('o'))
    return at.split(',').map(a=>a+'%').join(',')+'{'+(values?'transform:'+values+';':'')+(opacity?'opacity:'+opacity.slice(1):'')+'}'
  }).join('')
  const key='ct'+name+(soft?'Soft':'')
  frames.push(`${soft?'.ctSoft ':''}.ct${name}{animation:${key} ${seconds}s ${ease} infinite}@keyframes ${key}{${body}}`)
  }
}
const snap='cubic-bezier(.3,1.6,.5,1)'
motion('gummi',2.6,'50 y-1')
motion('Bob',1.2,'50 y-2')
motion('Wave',2.6,'0,7,100 s.55;16,70 s1.32;78 s.45;85 s.66;94 s.55',snap)
motion('Elbow',.36,'0,100 r-24;50 r24')
motion('Hand',.36,'0,100 r-34;50 r34')
motion('lachanfall',3,'0,100 r-3;18,82 r-24')
motion('Shake',.14,'0,100 r-2.5;50 r2.5 y-1.5')
motion('Ha',1.6,'0 o0;25 o1;100 y-48 o0')
for(const [side,x] of [['L',-13],['R',13]]){
  motion('Tear'+side,1,'0,85,100 o0;25 x'+x+' y-6 o1;80 x'+x+' y13 o0')
  motion('Sweat'+side,4,'0,39,58,100 o0;43 o1;58 x'+x+' y13 o0')
}
motion('doppelblick',4,'38,55 s1;41 s1.06,.94;46 y-9 s.94,1.08;52 s1.06,.94')
motion('Pupil',4,'0,92,100 s1;24,38 x-5 y1;39,82 s.45')
motion('Eye',4,'38,92 s1;41 s1.48;44,82 s1.38')
motion('Shock',4,'0,38 o0;39,100 o1')
motion('Start',4,'0,38 o1;39,100 o0')
motion('Badge',4,'0,39 s0;45,100 s1',snap)
motion('dachflug',3,'14,33,83 s1;18 s1.04,.92;24 s.97,1.06;62 s1;70 s1.08,.88;75 s.98,1.03')
motion('Jitter',.09,'0,100 x-.8;50 x.8')
motion('Lid',3,'18,70,82 y0 r0;24 y-36 r-14;43 y-40 r9;62 y-36 r-3;76 y-5')
motion('Steam',3,'0,20,45,100 o0;22 s.6 o.9;45 y-16 s1.6 o0')
motion('Flash',3,'0,19,66,100 o0;24,58 o1')
motion('panik',4,'25 x4;70 x-3')
motion('Wheel',.22,'100 r360','linear')
motion('Row',.2,'0,100 r-30;50 r30')
motion('Run',.26,'0,100 r9;50 y-4 r9')
motion('Dust',.9,'0 o0 s.4;20 o1;100 x-30 y-5 s1.6 o0')
motion('Speed',.4,'0 o0;20 o.8;100 x-30 o0')
motion('zerfliessen',6,'14,86 y0 s1;42,74 y24 s1.04,1;80 y-8 s.96,1.06')
motion('Pool',6,'0,13,83,100 s.5,1 o0;42,74 s1 o1')
motion('Rain',6,'0,10,82,100 y-8 o0;28,74 y5 o1')
motion('Drop',.7,'0 o0;20 o1;100 y32 o0')
motion('Drip',6,'0,16,40,100 o0;20 o1;40 y24 o0')
motion('langziehen',4,'0,59,100 s1;32.5,38.75 s.8,1.42;43 s1.14,.7;49 s.94,1.12;54 s1.04,.96')
motion('Touch',4,'0,39,100 o0;4,38 o1')
motion('Zing',4,'0,38,47,100 o0;41 o1')
motion('Oh',4,'0,56 o1;57,100 o0')
motion('Smile',4,'0,56 o0;57,100 o1')
motion('gruen',2.2,'0,100 r-3;50 r3')
motion('Fan',.3,'0,100 r-14;50 r16')
motion('Tint',2.4,'0,100 o.45;50 o.85')
motion('Cough',2.2,'0,40,100 o0;8 o.8;40 x-38 y-9 s1.9 o0')
motion('Fog',5,'0,100 x-5 o.45;50 x5 o.45')
export const cartoonStyle=frames.join('')+`
.ctArt{clip-path:circle(51.42857% at center)}
.ctTub{clip-path:inset(0 0 12.86% 0)}

.ctSoft .ctEye,.ctSoft .ctLid{animation:none}
.ctArt.pulling .layer{animation-play-state:paused!important}
.ctArt.rebound .layer{animation-iteration-count:1;animation-fill-mode:both}
`
