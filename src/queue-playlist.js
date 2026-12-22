import { accountReady, personalItems } from './music-account.js'
import { nativeRows } from './queue-order.js'
import { checkmark, resolveSpotify, spotifyTrack } from './player-queue.js'

const valid = id => /^[A-Za-z0-9]{22}$/.test(id || '')
const wait = ms => new Promise(resolve=>setTimeout(resolve,ms))
const ranges = ['Gesamte Warteschlange','Ab aktuellem Song','Nur kommende Songs']

// Freeze the source when the sheet opens. Playback can advance while a name is typed.
export async function snapshot(host,id,ma,account) {
  const {C,attr} = host.m
  if (!ma) {
    const rows = await nativeRows(host.hass,id,C.queuePlayers)
    const index = rows?.[0]?.order.current - 1
    if (!rows?.[index]) throw Error('queue')
    return {index, rows:rows.map(r=>r.media_content_id), title:rows[index].media_title}
  }
  const queue_id = attr(C.players[id].music.entity).active_queue
  if (!queue_id) throw Error('queue')
  const info = await account.call('player_queues/get',{queue_id})
  const index = info.current_index, rows = []
  if (!Number.isInteger(index) || !Number.isInteger(info.items)) throw Error('queue')
  while (rows.length < info.items) {
    const page = await account.call('player_queues/items',{queue_id,limit:250,offset:rows.length})
    if (!page.length) throw Error('queue')
    rows.push(...page)
  }
  if (rows.length !== info.items || !rows[index]?.queue_item_id ||
      rows[index].queue_item_id !== info.current_item?.queue_item_id ||
      new Set(rows.map(t=>t.queue_item_id)).size !== rows.length) throw Error('changed')
  return {index,title:rows[index].media_item?.name || rows[index].name,rows:rows.map(t=>{
    const item=t.media_item || t
    const map=item.provider_mappings?.find(p=>p.provider_instance===account.provider && valid(p.item_id))
    return map && item.media_type==='track' ? 'spotify:track:'+map.item_id : item.uri || t.uri
  })}
}

function target(p,provider) {
  const maps=p?.provider_mappings || [], map=maps[0]
  if (!p?.is_editable || !p.item_id || maps.length!==1 || map.provider_instance!==provider ||
      !valid(map.item_id) || p.is_dynamic) return
  return {id:p.item_id,name:p.name,spotify:map.item_id}
}

export async function destinations(account) {
  const result=[]
  for(let offset=0;;) {
    const page=await account.call('music/playlists/library_items',{order_by:'name',summary:false,limit:100,offset})
    if (!Array.isArray(page)) throw Error('lists')
    result.push(...page.map(p=>target(p,account.provider)).filter(Boolean))
    if (page.length<100) return result
    offset+=page.length
  }
}

export function selection(v) {
  return v.rows.slice(v.range===0 ? 0 : v.index+v.range-1)
}

export async function savePlaylist(account,v,active,update,pause=wait) {
  const {provider,call}=account
  const ensure=()=>{if (!active() || provider!==v.provider) throw Error('account')}
  ensure()
  const ids=[],cache=new Map()
  for (const uri of selection(v)) {
    if (!cache.has(uri)) cache.set(uri,await resolveSpotify(account,uri))
    if (valid(cache.get(uri))) ids.push(cache.get(uri))
    ensure()
  }
  const skipped=selection(v).length-ids.length
  if (!ids.length) throw Error('tracks')
  let list, before=[]
  const read=async()=> (await personalItems(account,provider+'://playlist/'+list.spotify,true)).map(t=>spotifyTrack(t.uri))
  if (v.existing) {
    const chosen=v.lists.find(l=>String(l.id)===v.choice)
    if (!chosen) throw Error('target')
    list=target(await call('music/get_library_item',{media_type:'playlist',item_id:chosen.id,
      provider_instance_id_or_domain:'library'}),provider)
    if (!list || list.spotify!==chosen.spotify || String(list.id)!==String(chosen.id)) throw Error('target')
    before=await read()
  } else {
    if (!v.name.trim()) throw Error('name')
    ensure()
    v.started=true
    list=target(await call('music/playlists/create_playlist',{name:v.name.trim(),
      provider_instance_or_domain:provider,strict_provider_instance:true,media_types:['track']}),provider)
    if (!list) throw Error('target')
  }
  const seen=new Set(before)
  const add=ids.filter(id=>{
    if (seen.has(id)) return false
    if (v.unique) seen.add(id)
    return true
  })
  if (!add.length) throw Error('already')
  // Music Assistant skips tracks already committed by an earlier batch.
  const committed=new Set()
  const expected=[]
  for (let i=0;i<add.length;i+=100) {
    ensure()
    const batch=add.slice(i,i+100).filter(id=>!committed.has(id))
    if (!batch.length) continue
    batch.forEach(id=>committed.add(id))
    expected.push(...batch)
    update('Speichere '+i+' von '+add.length+' …')
    v.started=true
    let task=await call('music/playlists/add_playlist_tracks',{db_playlist_id:list.id,
      uris:batch.map(id=>provider+'://track/'+id)})
    for(let n=0;task?.id && ['pending','running','queued'].includes(task.status);n++) {
      if(n>=90) throw Error('timeout')
      await pause(700)
      try { task=await call('tasks/get',{task_id:task.id}) }
      catch {
        // Some linked users can edit playlists but cannot inspect system tasks.
        let verified=false
        for (const delay of [1000,2000,4000]) {
          ensure()
          await pause(delay)
          const actual=await read()
          if (expected.every((id,k)=>actual[before.length+k]===id)) {verified=true;break}
        }
        if (!verified) throw Error('unconfirmed')
        break
      }
    }
    if (!task || task.error || task.failure_count || ['failed','cancelled'].includes(task.status)) throw Error('task')
  }
  update('Prüfe Spotify …')
  for (const ms of [0,1200,2400]) {
    ensure()
    if (ms) await pause(ms)
    const after=await read()
    if (after.length===before.length+expected.length && expected.every((id,i)=>after[before.length+i]===id))
      return {name:list.name,count:expected.length,skipped,duplicates:ids.length-expected.length}
  }
  throw Error('unconfirmed')
}

export async function playlistAction(host,id,action,arg) {
  const {m}=host,{S,C}=m
  if (!C.personalMusic || C.child || S.demo || S.moving) return
  if (action==='saveQueue') {
    const back=S.mpTab, lib=back==='library'
    if (S.playlistBusy || (lib ? S.library?.category!=='queue' || S.library.query : back!=='queue')) return
    const ma=lib ? S.library.queueMA : S.mpQueueMA
    const v=S.playlistDraft={id,back,range:1,unique:true,name:'',choice:'',loading:true}
    S.mpTab='saveQueue'
    host.queue()
    try {
      if (!await accountReady(host,true)) throw Error('login')
      v.provider=C.account.provider
      Object.assign(v,await snapshot(host,id,ma,C.account))
    } catch(e) { v.error=e.message==='login'?'Bitte zuerst Spotify unter „Meine Musik“ verbinden.':'Warteschlange konnte nicht gelesen werden. Bitte erneut öffnen.' }
    finally { v.loading=false;host.queue() }
    return
  }
  const v=S.playlistDraft
  if (!v || v.id!==id || S.mpTab!=='saveQueue') return
  if (action==='back') {
    if (v.busy) return
    S.mpTab=v.back
    S.playlistDraft=null
    return host.queue()
  }
  if (!v.rows || v.busy || v.done || v.started) return
  v.error=''
  if (action==='saveRange' && ranges[Number(arg)]) v.range=Number(arg)
  if (action==='saveUnique') v.unique=!v.unique
  if (action==='saveTarget') {
    v.existing=arg==='existing'
    if (v.existing && !v.lists && !v.fetching) {
      v.fetching=true
      host.queue()
      try { v.lists=await destinations(C.account) }
      catch { v.error='Playlists konnten nicht geladen werden.' }
      finally { v.fetching=false }
    }
  }
  if (action==='saveSubmit' && !S.playlistBusy) {
    if (!selection(v).length || !(v.existing?v.choice:v.name.trim())) return
    v.busy=S.playlistBusy=true
    const update=text=>{v.progress=text;host.queue()}
    update('Prüfe Titel …')
    try {
      if (!await accountReady(host,true)) throw Error('account')
      v.done=await savePlaylist(C.account,v,()=>host.m===m && host.hass.user?.id===C.account?.id &&
        C.account?.provider===v.provider,update)
    } catch(e) {
      v.error=v.started?'Speichern nicht vollständig bestätigt. Bitte vor einem neuen Versuch die Playlist in Spotify prüfen.' :
        ({tracks:'Keine passenden Spotify-Songs gefunden.',already:'Alle Titel sind bereits in der Playlist.',
          target:'Diese Playlist ist nicht mehr bearbeitbar.'}[e.message] || 'Spotify-Konto oder Playlist konnte nicht geprüft werden.')
    } finally { v.busy=S.playlistBusy=false }
  }
  host.queue()
}

export function playlistView(m) {
  const v=m.S.playlistDraft, esc=m.esc
  if (!v) return ''
  const wrap=html=>'<div class="qs">'+html+'</div>'
  if (v.busy || v.loading) return wrap('<p role="status">'+esc(v.progress || 'Lade Warteschlange …')+'</p>')
  if (v.done) {
    const d=v.done
    return wrap('<div role="status">'+checkmark+'<h3>'+esc(d.name)+'</h3>'+d.count+' Titel gespeichert'+
      (d.duplicates?'<p>'+d.duplicates+' Wiederholungen übersprungen</p>':'')+
      (d.skipped?'<p>'+d.skipped+' Titel ohne Spotify-Zuordnung</p>':'')+'</div><button data-action="mp:back">Fertig</button>')
  }
  if (!v.rows || v.started) return wrap('<p role="alert">'+esc(v.error)+'</p>')
  const option=(action,label,on)=>'<button data-action="mp:'+action+'" aria-pressed="'+!!on+'">'+label+'</button>'
  const count=selection(v).length
  return wrap('<div class="qs-tabs">'+option('saveTarget:new','Neue Playlist',!v.existing)+option('saveTarget:existing','Bestehende',v.existing)+'</div>'+
    (v.existing ? v.fetching ? '<p>Lade Playlists …</p>' : v.lists?.length ?
      '<select aria-label="Spotify-Playlist" class="qs-choice"><option value="">Playlist auswählen</option>'+
      v.lists.map(l=>'<option value="'+esc(String(l.id))+'" '+(String(l.id)===v.choice?'selected':'')+'>'+esc(l.name)+'</option>').join('')+'</select><small>Bereits enthaltene Titel werden übersprungen. Die Sichtbarkeit der Playlist bleibt erhalten.</small>' :
      '<p>Keine bearbeitbare Spotify-Playlist gefunden.</p>' :
      '<input aria-label="Playlistname" class="qs-name" maxlength="100" placeholder="Playlistname" value="'+esc(v.name)+'"><small>Neue Playlists sind privat.</small>')+
    '<b>Titelauswahl</b><div class="qs-ranges">'+ranges.map((r,i)=>option('saveRange:'+i,r+(i===1?'<small>'+esc(v.title || '')+'</small>':''),v.range===i)).join('')+'</div>'+
    option('saveUnique',(v.unique?'✓ ':'')+'Doppelte Titel überspringen',v.unique)+
    (!v.unique && count>100 ? '<small>Bei mehr als 100 Titeln kann Music Assistant Wiederholungen in späteren Blöcken überspringen.</small>' : '')+
    (v.error?'<p role="alert">'+esc(v.error)+'</p>':'')+
    '<button class="qs-submit" data-action="mp:saveSubmit" '+(!count || !(v.existing?v.choice:v.name.trim())?'disabled':'')+'>'+count+' Titel · In Spotify speichern</button>')
}
