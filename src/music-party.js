/*!
 * qrcode-generator · Copyright (c) 2009 Kazuhiko Arase
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
import qr from 'qrcode-generator'
import { accountReady, connect, musicSetup } from './music-account.js'
import { btn } from './ui.js'

export function partyCode(url) {
  const link=new URL(url)
  if (!['http:','https:'].includes(link.protocol) || !(link.searchParams.get('join') || new URLSearchParams(link.hash.slice(1)).get('join'))) throw Error('Link')
  const code=qr(0,'M')
  code.addData(link.href)
  code.make()
  return code.createSvgTag({cellSize:4,margin:16,scalable:true})
}

function destinations(m) {
  const found=new Map()
  for (const [id,p] of Object.entries(m.C.players)) {
    if (!p.sonos || !p.music || m.missing(id)) continue
    const a=m.attr(id)
    const members=a.group_members?.includes(id) ? a.group_members : [id]
    if (members[0]!==id) continue
    const player=p.music.playerId || m.attr(p.music.entity).active_queue
    if (player) found.set(player,{id,label:members.map(k=>m.C.players[k]?.name || m.attr(k).friendly_name || k).join(' + ')})
  }
  return found
}

export async function partyState(call) {
  const provider=await call('config/providers/get',{instance_id:'party'})
  if (!provider.enabled || !provider.values) throw Error('Plugin')
  const read=k=>{
    const item=provider.values[k]
    return typeof item==='object' ? item?.value ?? item?.default_value : item
  }
  return {enabled:!!read('enable_guest_access'),target:read('player'),name:read('party_name')||'',
    limit:read('add_queue_limit')||10,refill:read('add_queue_refill_minutes')||2,
    remote:read('mode')==='remote',karaoke:!!read('karaoke_mode')}
}

export async function partyAction(host,id,action,open=connect) {
  const {m,hass}=host, {S}=m
  if (!hass.user?.is_admin || m.C.child || S.demo || S.party?.busy) return
  const p=action==='party' ? (S.party={}) : S.party
  if (!p || (action!=='party' && S.mpTab!=='party')) return
  S.mpTab='party'
  const targets=destinations(m)
  const target=host.$('.party-target')?.value
  const limit=Number(host.$('.party-limit')?.value)
  const name=host.$('.party-name')?.value.trim().slice(0,48)
  const previous=p.state
  p.busy=true
  p.error=''
  p.svg=''
  p.catalog=''
  p.preview=false
  p.catalogNote=''
  host.queue()
  try {
    const call=await open(hass)
    const state=await partyState(call)
    if (host.m!==m || S.party!==p || host.hass.user?.id!==hass.user.id || S.mpTab!=='party') return
    p.state=state
    let values
    if (action==='partyStart' && !state.enabled && !previous?.enabled) {
      if (!targets.has(target) || !Number.isInteger(limit) || limit<1 || limit>50) {
        p.error='Bitte einen verfügbaren Player und 1 bis 50 Wünsche auswählen.'
        return
      }
      const players=await call('players/all',{return_unavailable:false})
      if (!players.some(x=>x.player_id===target) || !destinations(m).has(target)) {
        p.error='Der gewählte Player ist in Music Assistant nicht verfügbar.'
        return
      }
      values={mode:'venue',player:target,party_name:name || 'Hüttchen',enable_guest_access:true,
        enable_rate_limiting:true,add_queue_limit:limit,enable_add_queue:true,enable_boost:true,
        enable_skip_song:false,prevent_duplicate_tracks:true}
    } else if (action==='partyStop' && state.enabled && previous?.enabled && state.target===previous.target) {
      values={enable_guest_access:false}
    } else if (action==='partyScreen' && state.enabled && previous?.enabled && state.target===previous.target) {
      values={karaoke_mode:!state.karaoke}
    }
    if (values) {
      if (host.m!==m || S.party!==p || S.mpTab!=='party' || host.hass.user?.id!==hass.user.id) return
      await call('config/providers/save',{instance_id:'party',provider_domain:'party',values})
      p.state=await partyState(call)
      if (p.state.enabled!==(values.enable_guest_access ?? true)) throw Error('Status')
    }
    if (p.state.enabled && S.party===p && S.mpTab==='party') {
      const url=await call('party/url')
      p.target=await call('party/player')
      if (p.state.target && p.state.target!=='__auto__' && !p.state.remote && p.target!==p.state.target) throw Error('Player')
      p.svg=partyCode(url)
      if (!p.state.remote && hass.callApi && m.C.personalMusic) {
        try {
          if (!await accountReady(host) || m!==host.m || p!==S.party || S.mpTab!=='party') return
          const entry=Object.values(m.C.players).find(x=>x.music?.playerId===p.target)?.music.entry
          if (!entry || !m.C.account?.provider) throw Error('Account')
          const {key}=await hass.callApi('POST','haus_panel/party_session',{entry,player:p.target,provider:m.C.account.provider})
          if (!key) throw Error('Session')
          p.guestUrl=location.origin+'/haus_panel_files/party.html#join='+encodeURIComponent(key)
          p.catalog=partyCode(p.guestUrl)
        } catch { p.catalogNote='Spotify-Gästesuche noch nicht verfügbar.' }
      }
    } else if (action==='partyStop' && !p.state.enabled && hass.callApi) {
      await hass.callApi('POST','haus_panel/party_session',{stop:true}).catch(()=>{})
    }
  } catch {
    p.error='Party-Status oder QR-Code nicht bestätigt. Bitte den Gastzugang in Music Assistant prüfen.'
  } finally {
    p.busy=false
    if (host.m===m && S.party===p) host.queue()
  }
}

export function partyView(m,id) {
  const p=m.S.party, s=p?.state, {esc}=m
  if (p?.busy) return '<p role="status">Music Assistant wird abgefragt …</p>'
  const targets=destinations(m)
  const status=p?.error ? '<p role="alert">'+esc(p.error)+'</p>'+btn('mp:party','Status neu laden','','ml-open') : ''
  if (!s || p.error && !s.enabled) return status
  const leader=m.attr(id).group_members?.[0] || id
  const options=[...targets].map(([key,v])=>'<option value="'+esc(key)+'" '+(v.id===leader?'selected':'')+'>'+esc(v.label)+'</option>').join('')
  if (!s.enabled) return `<div class="party-card"><h3>Deine Party</h3>
    <label>Name<input class="party-name" maxlength="48" value="${esc(s.name||'Hüttchen')}"></label>
    <label>Lautsprecher oder Gruppe<select class="party-target"><option value="">Bitte wählen</option>${options}</select></label>
    <label>Wünsche pro Gast<input class="party-limit" type="number" inputmode="numeric" min="1" max="50" value="${s.limit}"></label>
    <small>Alle ${s.refill} Min. kommt ein Wunsch dazu. Gäste mit Link können ohne Anmeldung Titel einreihen und hochvoten. Beende die Party, um den Gastzugang zu schließen.</small>
    <small>Nutze „Meine Musik“ für die Wiedergabe. Musikwünsche landen in der Music-Assistant-Warteschlange. Direkte Spotify-Connect-Wiedergabe wird nicht übertragen.</small>
    ${options ? btn('mp:partyStart','Party starten · Gäste zulassen','','party-go') : '<p>Kein Sonos-Player verfügbar.</p>'}
    ${btn('mp:karaoke','Karaoke ohne Gäste','','ml-open')}</div>`
  const current=targets.get(p.target || s.target)
  const local=current?.id===leader && !s.remote
  return status+`<div class="party-card"><h3>${esc(s.name||'Party')}</h3>
    <small>Gastzugang aktiv · ${s.remote?'Remote':esc(current?.label||'Music Assistant')}</small>
    ${p.catalog?'<b>Spotify · Wünsche & Abstimmung</b><div class="party-code" aria-label="QR-Code für die Party">'+p.catalog+'</div><small>Einmal scannen für Suche, Warteschlange und Abstimmung. Link maximal 8 Stunden gültig. Gäste benötigen Zugriff auf diese HA-Adresse.</small>':esc(p.catalogNote)}
    ${p.catalog ? btn('mp:guestPreview',p.preview?'Vorschau schließen':'Gästeansicht testen','','ml-open') : ''}
    ${p.catalog && p.preview ? '<iframe title="Gästesuche" referrerpolicy="no-referrer" style="border:0;border-radius:16px;width:100%;height:420px" src="'+esc(p.guestUrl)+'"></iframe>' : ''}
    ${!p.catalog && p.svg?'<div class="party-code" aria-label="QR-Code für Musikwünsche">'+p.svg+'</div><b>Music Assistant · Warteschlange</b>':''}
    ${local?btn('mp:karaoke','Karaoke öffnen','','party-go')+btn('mp:queue','Warteschlange','','ml-open'):''}
    <a href="${musicSetup}/party" target="_blank" rel="noopener">Party-Dashboard · TV ↗</a>
    ${btn('mp:partyScreen','Karaoke auf dem Dashboard '+(s.karaoke?'ausschalten':'einschalten'),'','ml-open')}
    ${btn('mp:partyStop','Party beenden · Gastzugang schließen','','party-stop')}</div>`
}
