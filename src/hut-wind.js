// HA reports the direction the wind comes FROM. North is up on screen.
export function roofWind(state, attributes={}) {
  if(!state || ['unknown','unavailable'].includes(state)) return null
  const factor={'km/h':1,'m/s':3.6,'mph':1.609344,'kn':1.852,'kt':1.852,'ft/s':1.09728}[attributes.wind_speed_unit]
  const speed=value=>Number.isFinite(Number(value)*factor)?Math.max(0,Number(value)*factor):0
  const wind=speed(attributes.wind_speed), gust=speed(attributes.wind_gust_speed)
  const storm=['storm','stormy'].includes(state)
  if(!storm && !['windy','windy-variant'].includes(state) && wind<40 && gust<60) return null
  const bearing=attributes.wind_bearing
  const degrees=bearing!=null && bearing!=='' && Number.isFinite(Number(bearing)) ? Number(bearing) : null
  const steady=wind || (storm?75:gust?15:40)
  return {steady, peak:Math.max(steady,gust), degrees}
}

export function windMotion({steady,peak,degrees}) {
  const rad=degrees*Math.PI/180
  const x=degrees===null?0:-Math.sin(rad), y=degrees===null?0:Math.cos(rad)
  const strength=Math.min(1,peak/110)
  const pose=(speed,flutter)=>{
    const force=Math.min(1,speed/110)
    const dx=x*6*force, dy=y*4*force
    return 'translate('+dx.toFixed(2)+'px,'+dy.toFixed(2)+'px) rotate('+
      (x*29*force+flutter*strength).toFixed(1)+'deg)'
  }
  return {
    '--breeze':pose(steady*.55,-12),
    '--blow':pose(steady,10),
    '--gust':pose(peak,16),
    '--wind-period':Math.round(2300-1350*strength)+'ms',
  }
}
