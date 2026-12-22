import { motionTempo, moodPose } from './hut-expression.js'
import { neutral, playMotion } from './hut-motion.js'
import { mountRig } from './hut-rig.js'

// Each beat describes a complete studio pose. Mirror the lead foot and arm
// together so the second half of a phrase transfers weight to the other side.
const beat = (ms, pose) => ({ms,pose:{...neutral,open:32,...pose}})
function mirror({ms,pose}) {
  const flipped={...pose}
  for(const key of ['Eye','Brow','Arm','Elbow','Hand']){
    flipped['left'+key]=pose['right'+key]
    flipped['right'+key]=pose['left'+key]
  }
  for(const key of ['tilt','feet','roof','gazeX']) flipped[key]=-pose[key]
  return {ms,pose:flipped}
}
function phrase(...steps) {
  return [...steps,...steps.map(mirror),{ms:220,pose:neutral}]
}
const wiggle='Mit Popo wackeln'
const sway=(tilt,stretch)=>beat(185,{tilt,stretch,roof:-tilt*.6,feet:tilt*.35,
  leftArm:68+tilt*3,rightArm:68-tilt*3,leftElbow:45,rightElbow:45})
export const dances={
  'Disco':phrase(
    beat(210,{stretch:-7,leftArm:47,rightArm:56,rightElbow:92,gazeX:50}),
    beat(260,{tilt:-9,feet:6,rightArm:149,rightHand:46,leftArm:22,gazeX:88,gazeY:-75,open:75}),
    beat(200,{tilt:-3,stretch:-5,rightArm:88,rightElbow:60,leftArm:40}),
    beat(260,{tilt:-10,rightArm:150,leftArm:30,feet:5,leftEye:0,roof:4,gazeY:-70}),
    beat(230,{stretch:-6,leftArm:50,rightArm:50,leftElbow:70,rightElbow:70})),
  'Roboter':phrase(
    beat(130,{leftArm:90,rightArm:90,leftElbow:90,gazeX:-95,smile:0,open:0}),
    beat(340,{leftArm:90,rightArm:90,leftElbow:90,gazeX:-95,smile:0,open:0}),
    beat(135,{tilt:-8,feet:6,leftArm:90,rightArm:90,rightElbow:90,roof:6,smile:0,width:32}),
    beat(290,{tilt:-8,feet:6,leftArm:90,rightArm:90,rightElbow:90,roof:6,smile:0,width:32,gazeX:90}),
    beat(160,{stretch:-8,leftArm:40,rightArm:40,leftElbow:90,rightElbow:90,open:0,smile:0})),
  'Dachwelle':phrase(
    beat(210,{leftArm:75,leftHand:-50,rightArm:30,tilt:-7,gazeX:-87}),
    beat(245,{leftArm:130,leftElbow:46,rightArm:45,roof:-6,gazeX:-50,gazeY:-65}),
    beat(275,{leftArm:145,rightArm:118,rightElbow:40,stretch:6,gazeY:-95,open:88}),
    beat(240,{leftArm:60,rightArm:135,rightHand:52,tilt:8,roof:6,gazeX:85}),
    beat(260,{leftArm:28,rightArm:66,stretch:-6,rightHand:-50,tilt:6})),
  'Shuffle':phrase(
    beat(180,{feet:6,tilt:-7,leftArm:32,rightArm:80,rightElbow:86,gazeX:65}),
    beat(160,{stretch:-8,leftArm:58,rightArm:58,leftElbow:65,rightElbow:65}),
    beat(190,{feet:-6,tilt:6,leftArm:80,leftElbow:80,rightArm:27,gazeX:-65}),
    beat(150,{stretch:-6,leftArm:55,rightArm:55}),
    beat(190,{lift:5,feet:6,leftArm:78,rightArm:36,tilt:-6,roof:4}),
    beat(180,{feet:6,tilt:-9,leftArm:42,rightArm:92,rightElbow:60}),
    beat(150,{stretch:-5,feet:-3,leftArm:52,rightArm:36})),
  'Hüpfparty':phrase(
    beat(260,{stretch:-10,leftArm:32,rightArm:35,leftEye:18,rightEye:18}),
    beat(160,{lift:9,stretch:6,leftArm:115,rightArm:122,open:88}),
    beat(125,{lift:12,tilt:6,leftArm:148,rightArm:148,feet:-5,gazeY:-80,open:100}),
    beat(180,{stretch:-9,leftArm:75,rightArm:80,roof:5,leftEye:0,rightEye:0}),
    beat(215,{lift:6,tilt:-6,leftArm:125,rightArm:87,open:75}),
    beat(190,{stretch:-6,leftArm:48,rightArm:54})),
  'Hip-Hop':phrase(
    beat(290,{tilt:9,stretch:-9,leftArm:84,leftElbow:95,rightArm:37,rightElbow:80,leftBrow:-50}),
    beat(235,{tilt:5,feet:-6,rightArm:120,leftArm:32,rightHand:52,gazeX:80,roof:-5}),
    beat(215,{tilt:8,stretch:-7,leftArm:78,rightArm:52,leftElbow:85,rightElbow:90,open:0}),
    beat(270,{tilt:-7,leftArm:96,rightArm:102,leftHand:-55,rightHand:55,roof:6,stretch:3}),
    beat(230,{stretch:-8,leftArm:48,rightArm:48,leftElbow:90,rightElbow:90,gazeY:80})),
  [wiggle]:[
    beat(240,{tilt:-6,feet:6,leftArm:70,rightArm:115,gazeX:95}),
    beat(220,{lift:5,stretch:4,leftArm:88,rightArm:95}),
    beat(160,{stretch:-9,leftArm:60,rightArm:60}),
    sway(10,-5),sway(-10,1),sway(9,-6),sway(-9,2),
    beat(240,{stretch:-9,leftArm:90,rightArm:90}),
    sway(-10,-5),sway(10,1),sway(-9,-6),sway(9,2),
    beat(190,{stretch:-7,leftArm:65,rightArm:65}),
    beat(220,{lift:7,feet:-6,leftArm:115,rightArm:85}),
    beat(200,{tilt:6,rightEye:0,open:70,rightArm:120}),
    {ms:220,pose:neutral}
  ],
}

// Quarter turns, evaluated on the same beat clock as the limbs.
export function danceTurn(name,position,depth){
  const edge=Math.min(position,dances[name].length-position)
  const ease=x=>{
    const t=Math.max(0,Math.min(1,x))
    return t*t*(3-2*t)
  }
  if(Math.abs(depth)===4){
    const length=dances[name].length
    // Keep the rear-facing beats of the wiggle, then continue through the opposite profile.
    if(name===wiggle){
      const half=ease(edge/1.1)+ease((edge-1.25)/1.35)
      return Math.sign(depth)*(position<=length/2?half:4-half)
    }
    return depth*ease((position-1)/(length-2))
  }
  if(name===wiggle) return ease(edge/1.1)+ease((edge-1.25)/1.35)
  if(!depth) return 0
  return ease((edge-1)/1.65)+(depth===2 ? ease((edge-3)/1.6) : 0)
}

export function playDance(draw, name, score, done){
  const options=name===wiggle ? [2,2,4,-4] : [0,1,2,4,-4]
  const depth=options[Math.floor(Math.random()*options.length)]
  const paint = (pose,position=0) => {
    draw.turn=danceTurn(name,position,depth)
    const mood=score()
    const envelope=Math.min(1,position,dances[name].length-position)
    draw.bounceCurls(envelope>0?position:null,envelope*(mood<=4?.65:1.35))
    draw(moodPose(pose,mood))
  }
  paint(neutral)
  const stop=playMotion(paint,{frames:dances[name]},neutral,done,()=>motionTempo(score()))
  return ()=>{ stop(); draw.turn=null; draw.bounceCurls(null) }
}

export function dancePlayer(hut) {
  const draw=mountRig(hut.svg)
  let cancel
  function stop(){
    cancel?.()
    cancel=null
  }
  function sync(){
    if(hut.paused || !hut.full || hut.current!=='tanzen') return stop()
    if(cancel) return
    if(!hut.moves?.length){
      const bag=Object.keys(dances)
      hut.moves=[]
      while(bag.length) hut.moves.push(...bag.splice(Math.floor(Math.random()*bag.length),1))
      if(hut.moves.at(-1)===hut.lastMove) hut.moves.push(hut.moves.shift())
    }
    const fixed=hut.hasAttribute('preview') && hut.context?.dance
    const name=hut.lastMove=Object.hasOwn(dances,fixed)?fixed:hut.moves.pop()
    hut.svg.dataset.move=name
    cancel=playDance(draw,name,()=>hut.context.motionScore,()=>{
      cancel=null
      if(hut.dancer!==player)return
      if(hut.hasAttribute('preview'))return sync()
      // Only a dedicated dance preview loops. Live music always yields the orb.
      if(hut.playingMusic)hut.finishDance()
      else hut.advance()
    })
  }
  const player={sync,stop}
  return player
}
