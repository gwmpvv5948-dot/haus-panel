export const occasions = {
  schnee: 'Schnee', weihnachten: 'Weihnachten', silvester: 'Silvester',
  geburtstag: 'Geburtstag', party: 'Party', urlaub: 'Urlaub',
}
export const examples = {
  schnee:'Schneefall', advent:'10.12. · Advent', weihnachten:'24.12. · Weihnachten',
  festschnee:'24.12. · Weihnachten mit Schnee', silvester:'31.12. · 23:59',
  neujahr:'01.01. · 00:00', geburtstag:'Geburtstag', party:'Party',
  urlaub:'Urlaub', urlaubHinweis:'Urlaub · Fenster offen',
}
const day = 86400000
const pad = n => String(n).padStart(2,'0')
export const birthdayHelper = id => 'input_text.huttchen_geburtstag_' + id.slice(7)
export function birthdayValue(value) {
  if (!value) return ''
  const parts = value.match(/^(\d{1,2})\.(\d{1,2})\.?$/)
  if (!parts || new Date(2000,+parts[2]-1,+parts[1]).getMonth() !== +parts[2]-1) return null
  return pad(+parts[1])+'.'+pad(+parts[2])
}
function birthdays(m, date) {
  const p = m.hut, names = new Set()
  for (const id of p.personIds || []) {
    const a = m.attr(id) || {}
    const shared = birthdayValue(m.state(birthdayHelper(id)))
    const birthday = shared ? shared.split('.').reverse().join('-') : a.birthday || a.birthdate
    if (birthday && String(birthday).slice(-5) === date)
      names.add((a.friendly_name || id.slice(7)).trim().split(/\s+/)[0])
  }
  if (p.calendar && m.state(p.calendar) === 'on') {
    const title = m.attr(p.calendar)?.message || ''
    for (const part of title.split(/[,;\n]| und /i)) {
      const name = part.replace(/(?:\d+\.\s*)?geburtstag(?: von)?|birthday|🎂/gi,'').replace(/^[\s:–-]+|[\s:–-]+$/g,'')
      if (name) names.add(name)
    }
    if (!names.size) names.add('')
  }
  return [...names]
}
export function occasion(m, mood, now) {
  if (mood==='alarm') return {}
  const p = m.hut, active = key => !p.disabled?.includes(key)
  // Independent triggers. Neither switch writes back to the home status.
  const homeParty = m.C.homeStatus && m.state(m.C.homeStatus)==='Party'
  if (mood==='hinweis'){
    // Keep an informational card accessible while the home is in Party mode.
    return homeParty && active('party') && !m.ambience?.critical && !m.ambience?.alarms ? {special:'party'} : {}
  }
  if (!['fein','nacht'].includes(mood)) return {}
  const party = p.partyEntity && m.state(p.partyEntity)
  const elapsed = now - Date.parse(party)
  if (active('party') && (homeParty || party==='on' || (p.partyEntity?.startsWith('scene.') && elapsed>=0 && elapsed<4*3600000)))
    return {special:'party'}
  const date = pad(now.getMonth()+1)+'-'+pad(now.getDate()), hour = now.getHours()
  const eve = active('silvester') && ((date==='12-31' && hour>=15) || (date==='01-01' && hour<5))
  if (mood==='nacht' && !eve) return {}
  const weather = m.state(p.eventWeather || m.C.weather)
  const snow = active('schnee') && ['snowy','snowy-rainy','snow','sleet'].includes(weather)
  const names = active('geburtstag') ? birthdays(m,date) : []
  const christmas = date >= '12-24' && date <= '12-26'
  const fourth = new Date(now.getFullYear(),11,24)
  const advent = active('weihnachten') && p.advent !== false && date < '12-24' &&
    now >= new Date(now.getFullYear(),11,24-fourth.getDay()-21)
  const empty = m.entity?.('zone.home')
  const away = p.autoHoliday && empty?.state==='0' && now-Date.parse(empty.last_changed)>=day &&
    !(p.personIds || []).some(id => m.state(id)==='home')
  const holiday = (m.C.homeStatus && m.state(m.C.homeStatus)==='Urlaub') ||
    (p.holidayEntity && m.state(p.holidayEntity)==='on')
  if (names.length) return {special:'geburtstag', greeting:p.birthdayNames!==false && names[0]
    ? 'Alles Gute, '+new Intl.ListFormat('de').format(names)+'!' : 'Alles Gute!'}
  if (eve) {
    const midnight = date==='01-01' && hour===0 && now.getMinutes()===0 && now.getSeconds()<10
    return {special:'silvester', midnight, greeting:midnight ? 'Frohes neues Jahr!' : ''}
  }
  if (active('weihnachten') && christmas) return {special:'weihnachten', snow}
  if (active('urlaub') && (holiday || away)) return {special:'urlaub'}
  return {snow, advent:!!advent}
}
export function exampleContext(id) {
  if (!Object.hasOwn(examples,id)) return {}
  if (id==='advent') return {advent:true}
  if (id==='urlaubHinweis') return {notice:true,window:true}
  if (id==='festschnee') return {special:'weihnachten',snow:true}
  if (id==='neujahr') return {special:'silvester',midnight:true,greeting:'Frohes neues Jahr!'}
  return {special:id, greeting:id==='geburtstag'?'Alles Gute, Mia und Ben!':''}
}

// Wake only for calendar boundaries, including the ten-second midnight display.
export function nextBoundary(now) {
  const boundary = (hour, second = 0) => {
    const next = new Date(now)
    next.setHours(hour,0,second,0)
    return next - now
  }
  if (now.getMonth() === 11 && now.getDate() === 31 && now.getHours() < 15) return boundary(15)
  if (now.getMonth() === 0 && now.getDate() === 1 && now.getHours() < 5)
    return boundary(0,10) > 0 ? boundary(0,10) : boundary(5)
  return boundary(24)
}
