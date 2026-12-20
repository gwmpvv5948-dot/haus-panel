import { audioKey } from './hut-listening-lines.js'
import { playback, listening } from './hut-media.js'
import { tone } from './hut-tone.js'

const weekdays=['sunDay','mon','tue','wed','thu','fri','sat']

// Only read sensors already used by Puls. Missing readings never imply an event.
export function topicsFor(m,context={},now=new Date()) {
  const {C,hut,ambience}=m
  const topics=[weekdays[now.getDay()]]
  const weather=m.state(hut.eventWeather || C.weather)
  const sunny=weather==='sunny'
  const open=C.windows?.some(id=>m.state(id)==='on')
  const holiday=C.homeStatus && m.state(C.homeStatus)==='Urlaub'
  const heating=(C.rooms || []).some(({climate})=>climate &&
    !['off','unavailable','unknown',undefined].includes(m.state(climate)) &&
    m.attr(climate)?.hvac_action==='heating')
  if (heating) topics.push(open?'heatWindow':'heat')
  if (holiday && open) topics.push('holidayWindow')
  if (C.house && m.watts?.(C.house)>5000) {
    topics.push('power')
    if(sunny) topics.push('sunPower')
  }
  if(sunny) topics.push('sun')
  if(['rainy','pouring','lightning-rainy'].includes(weather)) topics.push('rain')
  if(['snowy','snowy-rainy','snow','sleet'].includes(weather)) topics.push('snow')
  const media=playback(m)
  if(Object.hasOwn(listening,media)) topics.push(audioKey(media,tone(ambience.mood)))
  if(media==='tanzen')
    topics.push(tone(ambience.mood)==='sour'?'grumpyDance':'music')
  if(context.advent) topics.push('advent')
  if(context.hairDay) topics.push('wind')
  const special={geburtstag:'birthday',weihnachten:'christmas',urlaub:'holiday',
    silvester:now.getMonth()===0?'newYear':'eve'}[context.special]
  if(special) topics.push(special)
  return topics
}

export function touchTopic(action,now,pushedAt) {
  if(action==='push' && now.getMonth()===11 && [24,25,26].includes(now.getDate())) return 'christmasPush'
  if(action==='pet' && pushedAt && now-pushedAt>=0 && now-pushedAt<60000) return 'makeUp'
}
