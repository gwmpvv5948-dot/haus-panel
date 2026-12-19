// Distances are relative to the radius of the circle, time is in seconds.
const bound = (x, lo, hi) => Math.max(lo, Math.min(hi, x))
export function flick(dx, dy, ms, distance) {
  const length = Math.hypot(dx,dy)
  if (length < 50 || ms >= 230 || distance > length*1.22) return null
  const speed = length/Math.max(45,ms)
  const power = bound((speed-.22)/1.55*.75 + (length-50)/300, 0, 1)
  return {x:dx/length,y:dy/length,power}
}

export function flight({x:dx,y:dy,power,fromX=0,fromY=0}, start, size) {
  const duration = 1.15 + power*1.25
  const steps = Math.ceil(duration*60)
  const dt = duration/steps
  let x=fromX, y=start+fromY, vx=dx*(2.9+power*4.3), vy=dy*(2.9+power*4.3)
  const spin = Math.sign(Math.abs(dx)>.12 ? dx : -dy)
  const frames=[]
  for(let i=0;i<=steps;i++){
    const t=i/steps
    const shrink = Math.min(1,t/.085,(1-t)/.22)
    const scale=1-(.24+.16*power)*Math.sin(shrink*Math.PI/2)
    const edge=1-size*scale
    if(i){
      // A slight sideways impulse makes subsequent rebounds follow a different chord.
      const turn=spin*(1+power)*dt
      const oldX=vx
      vx=(vx-vy*turn)*Math.exp(-1.25*dt)
      vy=(vy+oldX*turn+1.6*dt)*Math.exp(-1.25*dt)
      x+=vx*dt
      y+=vy*dt
      const radius=Math.hypot(x,y)
      if(radius>edge){
        const nx=x/radius, ny=y/radius
        x=nx*edge
        y=ny*edge
        const impact=Math.max(0,vx*nx+vy*ny)
        vx-=1.79*impact*nx
        vy-=1.79*impact*ny
      }
    }
    const settle=bound((t-.62)/.38,0,1)
    const fade=1-settle*settle*(3-2*settle)
    const angle=spin*(power<.32 ? (42+power*140)*Math.sin(t*7)*fade :
      (power<.82?360:720)*(1-(1-t)**2.4)) + spin*9*Math.sin(settle*3*Math.PI)*(1-settle)
    frames.push({x:x*fade,y:(y-start)*fade,angle,scale})
  }
  return {duration:duration*1000,frames}
}

export function toss(figure, layer, gesture = {x:.86,y:-.51,power:.57}) {
  const ring=figure.closest('.hut') || figure
  const box=ring.getBoundingClientRect()
  const radius=box.width/2
  if(!radius)return
  const rect=figure.getBoundingClientRect()
  const start=(rect.top+rect.height/2-box.top-box.height/2)/radius
  const {duration,frames}=flight(gesture,start,Math.min(.78,rect.width*.48/radius))
  // The text stays in layout, but clears the flight path while the house tumbles.
  const labels = [...ring.querySelectorAll('strong,.hut-score')].map(el=>el.animate(
    [{opacity:1},{opacity:0,offset:.06},{opacity:0,offset:.81},{opacity:1}],{duration}))
  const animation=layer.animate(frames.map(({x,y,angle,scale})=>({
    transform:`translate(${x*radius}px,${y*radius}px) rotate(${angle}deg) scale(${scale})`
  })),{duration,easing:'linear',fill:'forwards'})
  animation.oncancel=()=>labels.forEach(effect=>effect.cancel())
  return animation
}
