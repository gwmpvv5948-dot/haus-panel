// Use the same expression and tempo in the studio and on the live figure.
export function motionTempo(score) {
  return [0.55,0.6,0.68,0.75,0.85,0.92,1,1,1.08,1.15][score-1] ?? 1
}

export function moodPose(p, score) {
  if (!score || score===7 || score===8) return p
  const down=score<=4
  const energy=down ? 0.35+score*0.1 : score<=6 ? 0.87 : 1.1
  const pose={...p}
  for(const key of ['tilt','feet','lift','roof','stretch']){
    const factor=score>=9 && key!=='lift' ? 1 : energy
    pose[key]=Math.min(key==='lift'?12:Infinity,p[key]*factor)
  }
  if(score>=9) return {...pose,blush:100,open:Math.min(100,p.open+14)}
  for(const side of ['left','right']){
    pose[side+'Arm']*=energy
    pose[side+'Elbow']*=energy
    if(down){
      pose[side+'Eye']*=0.68+score*0.055
      pose[side+'Brow']=score<=2 ? -80 : 48
    }
  }
  if(!down) return {...pose,smile:p.smile*0.55,open:p.open*0.6}
  return {...pose,smile:-105+score*12,open:0,width:78,blush:15,
    gazeY:p.gazeY*0.4+38,gazeX:p.gazeX*0.65}
}
