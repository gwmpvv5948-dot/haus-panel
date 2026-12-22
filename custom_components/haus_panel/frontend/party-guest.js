'use strict'
const key = new URLSearchParams(location.hash.slice(1)).get('join')
const form = document.querySelector('form')
const statusText = document.querySelector('p')
const list = document.querySelector('main')
let busy = false
async function send(payload, button) {
  if (busy) return
  busy = true
  button.disabled = true
  statusText.textContent = payload.query ? 'Suche in Spotify …' : 'Wunsch wird eingereiht …'
  try {
    const response = await fetch('/api/haus_panel/party_tracks', {
      method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
      headers:{'Content-Type':'application/json'},body:JSON.stringify({key,...payload})
    })
    if(response.status===403) return expire()
    if (!response.ok) {
      statusText.textContent = ({
        403:'Party beendet oder Link abgelaufen. Bitte scanne den aktuellen QR-Code.',
        409:'Schon gewünscht oder Treffer abgelaufen. Suche erneut.',
        429:'Bitte warte einen Moment. Bei erreichtem Wunschlimit wird regelmäßig ein Platz frei.'
      })[response.status] || 'Spotify ist gerade nicht erreichbar.'
      return
    }
    const result = await response.json()
    if (result.ok) {
      button.textContent = '✓'
      statusText.textContent = 'Dein Song steht in der Warteschlange.'
      return
    }
    list.replaceChildren()
    for (const track of result.tracks) {
      const row=document.createElement('article')
      const details=document.createElement('div')
      const artist=document.createElement('span')
      const add=document.createElement('button')
      details.textContent=track.title
      artist.textContent=track.artist
      details.append(artist)
      add.textContent='Wünschen'
      add.onclick=()=>send({request:track.id},add)
      row.append(details,add)
      list.append(row)
    }
    statusText.textContent=result.tracks.length ? 'Spotify · Wähle deinen Song' : 'Keine Treffer gefunden.'
  } catch {
    statusText.textContent='Keine Verbindung zur Party.'
  } finally {
    busy=false
    button.disabled=button.textContent==='✓'
  }
}
form.onsubmit=e=>{
  e.preventDefault()
  const input=form.querySelector('input')
  input.blur()
  send({query:input.value.trim()},form.querySelector('button'))
}
if (!key) {
  form.hidden=true
  statusText.textContent='Bitte scanne den Spotify-QR-Code der Party.'
}

const el=id=>document.getElementById(id)
let page=0, fetching=false, timer, last='', expired=false
function part(tag,text) {
  const node=document.createElement(tag)
  node.textContent=text
  return node
}
function expire(){
  expired=true
  clearTimeout(timer)
  form.hidden=el('lineup').hidden=document.querySelector('nav').hidden=true
  list.replaceChildren()
  el('queue').replaceChildren()
  el('now').replaceChildren()
  el('search').hidden=false
  statusText.textContent='Party beendet oder Link abgelaufen. Bitte scanne den aktuellen QR-Code.'
}
function displayQueue(data){
  const current=data.current
  el('now').replaceChildren(part('small',data.playing?'▶  LÄUFT JETZT':'WIEDERGABE PAUSIERT'),
    part('strong',current?.title||'Kein aktueller Titel'),part('span',current?.artist||''))
  el('hint').textContent=!data.upcoming.length?'Keine weiteren Titel.':
    !data.enabled?'Abstimmung aktuell nicht verfügbar.':
    data.wait ? 'Nächste Stimme in '+Math.ceil(data.wait/60)+' Min.':'Tippe auf ↑, um einen Titel nach vorne zu holen.'
  el('queue').replaceChildren()
  for (const track of data.upcoming) {
    const row=document.createElement('article')
    const info=part('div',track.title)
    info.append(part('span',track.artist))
    row.append(info)
    if(track.boosted) row.append(part('small','↑ Vorrang'))
    else if(track.id) {
      const button=part('button','↑')
      button.setAttribute('aria-label',track.title+' hochstimmen')
      button.disabled=!!data.wait
      button.onclick=()=>loadQueue(track.id)
      row.append(button)
    }
    el('queue').append(row)
  }
  el('prev').hidden=!page
  el('next').hidden=!data.more
}
async function loadQueue(boost){
  if (expired || el('lineup').hidden || fetching || document.hidden) return
  clearTimeout(timer)
  fetching=true
  let delay=10000
  try {
    const response=await fetch('/api/haus_panel/party_tracks',{
      method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
      headers:{'Content-Type':'application/json'},body:JSON.stringify({key,queue:true,page,boost})
    })
    if(response.status===403) return expire()
    if(!response.ok){
      el('feedback').textContent=response.status===429?'Bitte kurz warten.':boost?'Titel schon vorgeladen oder Liste geändert.':'Warteschlange gerade nicht erreichbar.'
      delay=1800
      return
    }
    const data=await response.json()
    if(data.boosted) {
      el('feedback').textContent='Deine Stimme zählt. Der Titel rückt nach vorn.'
      page=0
      last=''
      delay=150
      return
    }
    const snapshot=JSON.stringify(data)
    if(snapshot!==last) displayQueue(data)
    last=snapshot
  } catch {
    el('feedback').textContent='Verbindung zur Party unterbrochen.'
  } finally {
    fetching=false
    if(!expired && !el('lineup').hidden && !document.hidden) timer=setTimeout(()=>loadQueue(),delay)
  }
}
function switchView(queue){
  if(expired) return
  el('search').hidden=queue
  el('lineup').hidden=!queue
  el('find').setAttribute('aria-pressed',String(!queue))
  el('show').setAttribute('aria-pressed',String(queue))
  clearTimeout(timer)
  if(queue) { el('feedback').textContent=''; loadQueue() }
}
el('find').onclick=()=>switchView(false)
el('show').onclick=()=>switchView(true)
function changePage(delta){
  if(fetching)return
  page=Math.max(0,page+delta)
  last=''
  el('queue').replaceChildren()
  window.scrollTo(0,0)
  loadQueue()
}
el('next').onclick=()=>changePage(1)
el('prev').onclick=()=>changePage(-1)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)loadQueue()})
if(!key)expire()
