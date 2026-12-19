import { btn, icon } from './ui.js'
import { connect, linkedUser, musicSetup } from './music-account.js'

const url = 'https://accounts.spotify.com/authorize?'
const link = (href, label) =>
  `<a class="sp-go" href="${href}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`
const button = (action, label) => btn('ml:spotify:' + action, label, label, 'sp-go')
const start = button('start', 'Spotify verbinden')
const note = 'Deine Musik bleibt privat („Nur ich“). Melde dich mit deinem eigenen Spotify-Premium-Konto an.'

export function setupView(m) {
  const v = m.S.library, step = v.step
  let title = 'Dein Spotify', text = note, controls = start
  if (v.problem) {
    title = 'Verbindung prüfen'
    text = v.problem
    controls = btn('ml:open','Erneut prüfen','','sp-go') +
      `<a href="${musicSetup}" target="_blank" rel="noopener noreferrer">Music Assistant öffnen</a>`
  } else if (v.busy) {
    title = 'Einen Moment …'
    text = 'Deine Verbindung wird geprüft.'
    controls = ''
  } else if (step?.type === 'external' && step.url?.startsWith(url)) {
    title = 'Bei Spotify anmelden'
    text = 'Bestätige dein eigenes Konto auf der Spotify-Seite. Kehre danach hierher zurück. Die Einrichtung geht automatisch weiter.'
    controls = link(m.esc(step.url), 'Spotify öffnen')
  } else if (step?.type === 'progress') {
    const pairing = step.step_id === 'soloist_pairing'
    title = pairing ? 'Spotify koppeln' : 'Verbindung wird hergestellt'
    text = pairing ? 'Öffne die Spotify-App im selben WLAN und spiele einen Song. Tippe auf das Lautsprecher-Symbol und wähle „Music Assistant Pairing“. Kehre dann zu Hüttchen zurück.' : 'Bitte warte einen Moment …'
    controls = ''
  } else if (step?.step_id === 'soloist_terms') {
    title = 'Wiedergabe einrichten'
    text = 'Spotify Soloist spielt deine Musik ab. Erlaubst du Music Assistant, Soloist von Spotify herunterzuladen, auf diesem Server zu speichern und automatisch zu aktualisieren?'
    controls = button('agree','Download und Updates erlauben') +
      '<a href="https://developer.spotify.com/documentation/soloist" target="_blank" rel="noopener noreferrer">Über Soloist ↗</a><a href="https://www.spotify.com/legal/end-user-agreement/" target="_blank" rel="noopener noreferrer">Spotify-Nutzungsbedingungen ↗</a>'
  } else if (step?.step_id === 'soloist_api_key') {
    title = 'Persönlicher Soloist-Schlüssel'
    text = 'Wähle bei Spotify „Generate API Key“. Kopiere den Schlüssel und füge ihn hier ein. Music Assistant speichert ihn verschlüsselt. Verwende dafür dein vertrauenswürdiges Heimnetz.'
    controls = link('https://developer.spotify.com/dashboard/soloist','Schlüssel bei Spotify erstellen') +
      '<input type="password" class="sp-key" placeholder="Soloist API Key" aria-label="Soloist API Key" autocomplete="off" autocapitalize="off" spellcheck="false">' +
      button('key','Weiter zur Kopplung')
  } else if (step?.step_id === 'developer_optin') {
    title = 'Fast fertig'
    text = 'Speichere dein privates Spotify-Konto für „Meine Musik“. Ein zusätzlicher Entwicklerschlüssel ist nicht erforderlich.'
    controls = button('finish','Privat verbinden')
  }
  return `<div class="ml sp-setup" data-key="${m.esc(step?.step_id || 'start')}">
    <div class="sp-emblem">${icon('music',30)}</div>
    <small>${m.esc(v.person || m.S.first || 'Mein Profil')} · Nur ich</small>
    <h3>${title}</h3><p role="status">${text}</p>
    ${v.error ? '<p role="alert">'+m.esc(v.error)+'</p>' : ''}
    ${controls}
    ${step && !v.busy ? btn('ml:spotify:cancel','Abbrechen') : ''}
  </div>`
}

const storageKey = id => 'haus:spotify-setup:' + id
function remember(id, flow) {
  try {
    if (flow) sessionStorage.setItem(storageKey(id),flow)
    else sessionStorage.removeItem(storageKey(id))
  } catch {}
}
export function pendingSetup(id) {
  try { return sessionStorage.getItem(storageKey(id)) } catch { return null }
}

export async function setupAction(host, action, reopen) {
  const {m,hass} = host, {S,C} = m, v = S.library
  const id = hass.user?.id
  const active = () => host.m === m && host.hass.user?.id === id && S.library === v &&
    S.mpTab === 'library' && host.detail?.[1] === v.id
  if (!id || id !== C.musicUser || !v?.setup || !active() || v.busy || v.request) return
  clearTimeout(v.timer)
  v.request = true
  v.busy = action !== 'poll'
  v.error = ''
  const input = action === 'key' && host.$('.sp-key')
  const key = input ? input.value.trim() : ''
  if (input) input.value = ''
  if (v.busy) host.queue()
  try {
    const call = v.call ??= await connect(hass)
    const flow_id = v.step?.flow_id || pendingSetup(id)
    if (action !== 'poll') {
      const me = await call('auth/me')
      const links = await call('auth/user/providers')
      // Administrator-created sources are shared by default on this server.
      if (!active() || !linkedUser(id,me,links) || me.role !== 'user') {
        v.problem = 'Die private Einrichtung benötigt ein verknüpftes persönliches Benutzerkonto.'
        return
      }
      v.person = me.display_name || me.username
    }
    let step
    if (action === 'cancel') {
      if (flow_id) await call('config/flows/abort',{flow_id})
      remember(id,null)
      v.step = null
      return
    }
    if (action === 'start' && !flow_id) {
      const sources = await call('config/providers',{provider_domain:'spotify'})
      if (!active()) return
      const me = await call('auth/me')
      if (sources.some(s => s.access?.owner === me.user_id)) {
        v.problem = 'Dein Konto hat bereits eine Spotify-Quelle. Prüfe, ob sie aktiv und auf „Nur ich“ gestellt ist.'
        return
      }
      step = await call('config/providers/setup',{provider_domain:'spotify'})
    } else if (flow_id && ['resume','poll','start'].includes(action)) {
      step = await call('config/flows/get',{flow_id})
    } else {
      const values = {
        agree:['soloist_terms',{soloist_download_consent:true}],
        key:['soloist_api_key',{soloist_api_key:key}],
        finish:['developer_optin',{use_developer_key:false}],
      }[action]
      if (!flow_id || !values || v.step?.step_id !== values[0] || !active()) return
      if (action === 'key' && !key) { v.error='Bitte füge deinen Soloist-Schlüssel ein.'; return }
      step = await call('config/flows/submit',{flow_id,values:values[1]})
    }
    if (!step?.flow_id || (flow_id && step.flow_id !== flow_id)) throw Error()
    remember(id,step.flow_id)
    if (!active()) return
    if (step.type === 'form' && step.step_id === 'playback_backend' && !Object.keys(step.errors || {}).length)
      step = await call('config/flows/submit',{flow_id:step.flow_id,values:{playback_backend:'soloist'}})
    if (!active()) return
    if (step.type === 'finish') {
      remember(id,null)
      return await reopen()
    }
    if (step.type === 'abort') throw Error()
    if (step.type === 'external' && !step.url?.startsWith(url)) throw Error()
    if (step.type === 'form' && !['soloist_terms','soloist_api_key','developer_optin'].includes(step.step_id)) throw Error()
    v.step = step
    if (Object.keys(step.errors || {}).length)
      v.error = step.step_id === 'soloist_api_key' ? 'Schlüssel oder Kopplung prüfen und erneut versuchen.' : 'Spotify konnte die Verbindung nicht bestätigen. Bitte versuche es erneut.'
    if (['external','progress'].includes(step.type)) {
      v.timer = setTimeout(() => {
        if (active()) void setupAction(host,'poll',reopen)
      },1800)
    }
  } catch {
    // A completed flow may disappear before the next poll. Verify the source again.
    remember(id,null)
    if (!active()) return
    if (action === 'poll' || action === 'resume' || action === 'finish') return await reopen()
    v.step = null
    v.problem = 'Die Spotify-Einrichtung wurde unterbrochen. Prüfe die Verbindung und versuche es erneut.'
  } finally {
    v.busy = v.request = false
    if (active()) host.queue()
  }
}
