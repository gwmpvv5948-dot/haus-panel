import { connect } from './music-account.js'
import { spotifyTrack, queueModePlayer } from './player-queue.js'
import { btn } from './ui.js'

export function parseLyrics([plain,lrc]) {
  const raw = lrc || plain || ''
  const offset = Number(raw.match(/\[offset:([+-]?\d+)\]/i)?.[1] || 0)/1000
  const lines = []
  for (const row of raw.split(/\r?\n/)) {
    const stamps = [...row.matchAll(/\[(\d+):(\d{1,2}(?:[.:]\d+)?)\]/g)]
    const text = row.replace(/\[\d+:[\d.:]+\]|<\d+:[\d.:]+>/g,'').trim()
    for (const [,min,sec] of stamps)
      lines.push({time:Math.max(0,+min*60+Number(sec.replace(':','.'))-offset),text:text || '♪'})
  }
  lines.sort((a,b)=>a.time-b.time)
  return {lines,plain:lines.length ? '' : plain || raw}
}

const clean = s => String(s||'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'')
export function lyricSource(m,id) {
  const song=m.attr(id)
  const active=m.attr(queueModePlayer(m,id,'transport'))
  if (active!==song && spotifyTrack(active.media_content_id) &&
      clean(active.media_title)===clean(song.media_title) &&
      (!song.media_artist || clean(active.media_artist)===clean(song.media_artist))) return active
  return song
}
export async function lookupLyrics(call,a,provider) {
  const spotify = spotifyTrack(a.media_content_id)
  let track
  const uri=spotify && (provider ? provider+'://track/'+spotify :
    /^spotify--[\w-]+:\/\/track\//.test(a.media_content_id) ? a.media_content_id : null)
  if (uri) track = await call('music/item_by_uri',{uri}).catch(()=>null)
  if (!track && a.media_title && a.media_artist) {
    const result = await call('music/search',{search_query:a.media_artist+' '+a.media_title,
      media_types:['track'],limit:12,...(provider?{providers:[provider]}:{})})
    track = result.tracks?.find(t=>clean(t.name)===clean(a.media_title) &&
      t.artists?.some(x=>clean(x.name) && clean(a.media_artist).includes(clean(x.name))) &&
      (!t.duration || !a.media_duration || Math.abs(t.duration-a.media_duration)<8))
  }
  if (!track) return {lines:[],plain:''}
  return parseLyrics(await call('metadata/get_track_lyrics',{track}))
}

export function syncLyrics(host) {
  const {m}=host
  if (!m || host.detail?.[0]!=='media' || !['lyrics','karaoke'].includes(m.S.mpTab)) return
  const id=host.detail[1], a=lyricSource(m,id), user=host.hass.user?.id
  const key=JSON.stringify([user,id,a.media_title,a.media_artist,a.media_content_id])
  if (m.S.lyric?.key===key || !m.S.online) return
  const lyric=m.S.lyric={key,lines:[],loading:true}
  host.queue()
  if (!a.media_title) { lyric.loading=false; return }
  const account=m.C.account
  connect(host.hass).then(call=>lookupLyrics(call,a,account && account.id===user ? account.provider : null))
    .then(data=>Object.assign(lyric,data))
    .catch(()=>{lyric.error=true})
    .finally(()=>{lyric.loading=false; if(host.m===m && m.S.lyric===lyric) host.queue()})
}

export function lyricPosition(m,id) {
  const target=queueModePlayer(m,id,'transport')
  const source=lyricSource(m,id)
  const a=source.media_position!=null ? source : m.attr(id)
  const updated=Date.parse(a.media_position_updated_at)
  return Number(a.media_position||0)+(m.state(target)==='playing' && Number.isFinite(updated)
    ? Math.max(0,(Date.now()-updated)/1000) : 0)
}
export function seekTarget(m,id) {
  const target=queueModePlayer(m,id,'transport')
  return [target,id].find(k=>m.attr(k).supported_features & 2)
}

export function tickLyrics(host) {
  const {m}=host
  if (!m || host.detail?.[0]!=='media' || !['lyrics','karaoke'].includes(m.S.mpTab)) return
  const lines=m.S.lyric?.lines
  if (!lines?.length) return
  const time=lyricPosition(m,host.detail[1])
  const index=lines.findLastIndex(l=>l.time<=time)
  const box=host.$('.mp-lines')
  if (!box || box.currentLine===index && (index<0 || box.children[index]?.classList.contains('singing'))) return
  box.currentLine=index
  box.querySelector('.singing')?.classList.remove('singing')
  const row=box.children[index]
  row?.classList.add('singing')
  box.scrollTo({top:row ? row.offsetTop-(box.clientHeight-row.offsetHeight)/2 : 0,
    behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
}

export function lyricsView(m,id,play) {
  const {esc,S}=m, a=m.attr(id), l=S.lyric
  const seek=seekTarget(m,id)
  const inside = !l || l.loading ? '<p role="status">Liedtext wird geladen …</p>' :
    l.lines.length ? '<div class="mp-lines" data-key="'+esc(l.key)+'">'+l.lines.map(({text},i)=>
      seek ? btn('mp:line:'+i,esc(text),'','ly-line') : '<div class="ly-line">'+esc(text)+'</div>').join('')+'</div>' :
    l.plain ? '<div class="mp-plain">'+esc(l.plain)+'</div>' :
    '<p role="status">'+(l.error?'Abruf fehlgeschlagen.':'Kein Liedtext für diesen Titel verfügbar.')+' '+btn('mp:lyricsRetry','Erneut suchen','','chip')+'</p>'
  const next=S.mpQueue?.[S.mpQueueMA ? 1 : Number(a.queue_position||1)]
  return '<div class="ly-title"><b>'+esc(a.media_title||'Kein Titel')+'</b><small>'+esc(a.media_artist)+'</small></div>'+
    inside+'<div class="mp-controls">'+play+(m.attr(queueModePlayer(m,id,'transport')).supported_features & 32 ? btn('mp:next','›','Weiter','glass'):'')+'</div>'+
    (S.mpTab==='karaoke' ? '<div class="ly-next">'+(next?'Danach · '+esc(next.name||next.media_title||next.title):'')+
      btn('mp:party','Party & QR-Code','','chip')+'</div>':'')
}
