// Use only the selected players' current metadata. No stream or microphone access.
export const listening = {
  lauschen:'Podcast · Zuhören', radio:'Radio · Mitnicken', ansage:'Durchsage · Hand ans Ohr',
  meldung:'Nachrichten · Nachdenken', buch:'Hörbuch · Entspannen', reklame:'Werbung · Augenrollen',
}
export function classify(a={}) {
  const lower=v=>String(v ?? '').trim().toLowerCase()
  const type=lower(a.media_content_type), source=lower(a.source), uri=lower(a.media_content_id)
  const title=lower(a.media_title), artist=lower(a.media_artist)
  if (['announcement','tts','announce'].includes(type) || /^(tts|ansage|durchsage|text.to.speech)$/.test(source) ||
      /^(?:media-source:\/\/tts|tts:)|\/api\/tts_proxy\//.test(uri)) return 'ansage'
  if (['video','movie','tvshow','channel','tv'].includes(type) || /^(tv|hdmi.*|television)$/.test(source)) return 'video'
  const radio=!!a.media_channel || /radio|tunein/.test(source) || /^(x-rincon-mp3radio|x-sonosapi-stream|radio:)/.test(uri)
  if (['ad','advertisement','commercial'].includes(type) || /^spotify:ad:/.test(uri) ||
      /^(werbung|werbeblock|advertisement|commercial break|reklame)(?:$|\s*[:|–-])/.test(title)) return 'reklame'
  if (/audiobook|audio_book|hörbuch|hoerbuch|hörspiel|audible/.test([type,source,uri,a.media_album_name].join(' ').toLowerCase())) return 'buch'
  if (['news','nachrichten'].includes(type) || ((radio || type!=='music') &&
      /^(?:radioeins\s+|ard[ -])?(nachrichten|tagesschau|weltnachrichten|news)(?:\b|$)/.test(title))) return 'meldung'
  if (/podcast|^episode$|^spoken_word$/.test(type) || /podcast/.test(source) ||
      /spotify:episode:|podcast:|\/podcast(?:s|_episode)?\//.test(uri) || /^(podcast|folge \d+|episode \d+)\b/.test(title)) return 'lauschen'
  if (/^spotify:track:|:\/\/track\//.test(uri)) return 'tanzen'
  if (/^["„“»«].+["“”«»]\s+von\s+\S/.test(title)) return 'tanzen'
  if(!artist && /\smit\s/.test(title)) return 'radio'
  if (radio) {
    // radioeins reports both programs and songs as music. Only trust track evidence.
    if (artist && title && !/\smit\s/.test(title) &&
      ![a.media_channel,a.media_album_name,source].some(v=>lower(v).includes(artist))) return 'tanzen'
    return 'radio'
  }
  if (type==='track' || (type==='music' && (title || artist)) || (title && artist && type==='audio')) return 'tanzen'
  return 'unknown'
}

// Prefer explicit speech over concurrent music, and track metadata over a bare
// station name from another entity in the same multi-room group.
const priority=['ansage','reklame','meldung','buch','lauschen','tanzen','radio','video','unknown']
export function playback(m) {
  const active=new Set()
  for (const id of m.hut?.players ?? m.hut?.available ?? []) {
    if (m.state(id)==='playing') active.add(classify(m.attr?.(id) || {}))
  }
  return priority.find(k=>active.has(k)) || ''
}
