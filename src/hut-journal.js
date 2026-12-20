const traits = {
  cuddly: ['Verschmust', 'Streicheln lässt mich öfter winken und erröten.'],
  playful: ['Verspielt', 'Spielen und Streicheln bringen meine Füße zum Trippeln.'],
  cozy: ['Gemütlich', 'Nach Ruhepausen lasse ich mir beim Umschauen mehr Zeit.'],
  curious: ['Neugierig', 'Wetterwechsel und Pfeifen lassen meinen Blick weiter wandern.'],
  musical: ['Musikalisch', 'Wenn oft Musik läuft, tanze ich häufiger.'],
  sunny: ['Sonnenfreund', 'Bei Sonne und neuen Solarrekorden hüpfe ich vor Freude.'],
}
const scenes = {
  pfeifen: 'Ich habe ein Lied gepfiffen.',
  tanzen: 'Ich habe getanzt.',
  ruhen: 'Ich habe mir eine kleine Pause gegönnt.',
  kraftsport: 'Ich habe meine Arme trainiert.',
  traeumen: 'Ich war im Land der Träume.',
  kuscheln: 'Ich habe mich eingekuschelt.',
}
export function dailyStats(d) {
  const values = []
  for (const [key,label,unit] of [
    ['co2','CO₂ innen','ppm'], ['noise','Netatmo im Wohnzimmer','dB'],
    ['inside','Temperatur innen','°C'], ['outside','Wetter draußen','°C'],
  ]) {
    const pair = d.stats?.[key]
    if (!Array.isArray(pair) || pair.length !== 2 || !pair.every(Number.isFinite)) continue
    const range = [...new Set(pair)].map(n=>n.toLocaleString('de-DE',{maximumFractionDigits:1})).join('–')
    values.push(label+' · '+range+' '+unit)
  }
  for (const [key,label,unit] of [
    ['peak_w','Leistungsspitze',' W'], ['power','Stromverbrauch',' kWh'], ['heat','Heizwärme',' kWh'],
    ['water','Wasserverbrauch',' l'], ['doors','Türöffnungen',''],
  ]) {
    const n=d.stats?.[key]
    if (Number.isFinite(n)) values.push(label+' · '+n.toLocaleString('de-DE')+unit)
  }
  if (!values.length) return ''
  const until = /^\d{2}:\d{2}$/.test(d.stats_until) ? ' bis '+d.stats_until+' Uhr' : ''
  return '<details><summary>Messwerte'+until+'</summary>'+values.map(v=>'<p>'+v+'</p>').join('')+'</details>'
}
export function notes(d) {
  const lines = []
  if (d.stress) lines.push('Heute war es stressig. Mein Dach braucht jetzt erst mal Ruhe.')
  if (d.milestone)
    lines.push(
      d.milestone === 1
        ? 'Heute bin ich bei meinen Bewohnern eingezogen!'
        : 'Schon ' + d.milestone + ' Tage bei meinen Bewohnern!',
    )
  if (d.music) lines.push('Ich habe Musik gehört. Da wippen meine Füße von allein.')
  if (d.sun && d.rain) lines.push('Sonne und Regen an einem Tag. Wo ist der Regenbogen?')
  else if (d.rain) lines.push('Der Regen hat auf mein Dach getrommelt.')
  else if (d.sun) lines.push('Ich habe mir die Sonne aufs Dach scheinen lassen.')
  if (d.solar)
    lines.push(
      (d.record
        ? 'Neuer Solarrekord seit Messbeginn! '
        : 'Solarertrag bis zur letzten Messung · ') +
        d.solar.toLocaleString('de-DE', { maximumFractionDigits: 2 }) +
        ' kWh',
    )
  if (scenes[d.first]) lines.push(scenes[d.first])
  return lines
}
const format = (date) =>
  new Date(date + 'T12:00:00').toLocaleDateString('de-DE', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
export function journalSheet(m, tab, admin = false) {
  const { diary, traits: scores } = m.life
  const character = tab === 'character'
  const leader = Object.keys(traits)
    .filter((k) => scores?.[k] > 0)
    .sort((a, b) => scores[b] - scores[a])[0]
  const days = new Map(diary?.days.map(d => [d.date, {...d, story:d.story || d.evening_note}]))
  const rows = character
    ? Object.entries(traits)
        .map(
          ([k, [label, info]]) =>
            `<article><b>${label}<span>${scores?.[k] || 0} %</span></b><progress aria-label="${label}" value="${scores?.[k] || 0}" max="100"></progress><small>${info}</small></article>`,
        )
        .join('')
    : [...days.values()].filter(d => admin || d.story).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,60)
        .map(
          (d) => {
            const lines = admin ? notes(d) : []
            const hasAlerts = admin && (d.notices || d.alarms || (d.date === diary.today && m.life.attention_support))
            const details = lines.length || hasAlerts
            return `<article><b>${d.date === diary.today ? 'Heute · ' : ''}${format(d.date)}</b>
 ${d.story ? `<p>${m.esc(d.story)}</p><small>Von Hüttchen</small>` : ''}${details ? '<details><summary>Erlebnisse des Tages</summary>' : ''}
 ${hasAlerts ? `<small>Braucht dich · ${Number(d.notices || 0)} neu · ${Number(d.alarms || 0)} Warnungen/Alarme${d.stress ? ' · Stressiger Tag' : ''}</small>` : ''}
 ${lines
   .map((line) => `<p>${m.esc(line)}</p>`)
   .join('')}${details ? '</details>' : ''}${admin ? dailyStats(d) : ''}</article>`
          },
        )
        .join('') || (diary ? '<p>Ich habe noch nichts geschrieben.</p>' : '<p>Tagebuch wird geladen …</p>')
  return `<div class="ar" data-key="journal"><header><button class="ar-close" data-action="detail:hutLife" aria-label="Zurück">‹</button><h2 id="heading">Mein Tagebuch</h2><button class="ar-close" data-action="close" aria-label="Schließen">×</button></header>
 <div class="ar-body hut-book">
 <nav><button data-action="book:days" aria-pressed="${!character}">Erlebnisse</button><button data-action="book:character" aria-pressed="${character}">Charakter</button></nav>
 <section><small>${character ? 'Meine stärkste Seite' : 'Bei dir seit'}</small><strong>${character ? (leader ? traits[leader][0] : 'Ich lerne dich kennen') : diary ? format(diary.born) : 'Tag ' + m.life.days}</strong>
 <small>${character ? 'Die letzten 30 Tage prägen meine Gewohnheiten. Jeder Tag zählt nur begrenzt.' : 'Bis zu 60 Tage · Ein Eintrag pro Tag'}</small></section>
 ${admin && m.life.sources ? '<button data-action="hutOptions" class="ar-menu">Quellen für mein Tagebuch ›</button>' : ''}
 <div data-key="${character ? 'traits' : 'days'}">${rows}</div>
 </div></div>`
}
export const bookStyle = `
.hut-book nav{display:flex;padding:4px;background:#14142c65;border-radius:20px;margin:0 0 12px}
.hut-book nav button{flex:1;padding:12px;border-radius:17px;font-size:15px}
.hut-book nav [aria-pressed=true]{background:#ffffff20;color:#abfbe1}
.hut-book section,.hut-book article{background:#ffffff0b;border:1px solid #ffffff1a;border-radius:20px;padding:15px 17px;margin-bottom:10px}
.hut-book section{background:linear-gradient(120deg,#75eed521,#cb9fff24)}
.hut-book strong{display:block;font-size:22px;margin:5px 0}
.hut-book b{font-size:15px;color:#b9fae7}
.hut-book small{display:block;line-height:1.45;color:#e3ddf2;font-size:13px}
.hut-book summary{padding:12px 0;cursor:pointer;color:#b9fae7}
.hut-book p{margin:9px 0 0;line-height:1.45;font-size:15px}
.hut-book span{float:right;font-variant-numeric:tabular-nums}
.hut-book progress{width:100%;height:10px;display:block;margin:10px 0;accent-color:#86e6cc}
.hut-book .ar-menu{margin:0 0 10px}
`
