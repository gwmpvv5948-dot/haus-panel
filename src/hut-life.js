import { houseSleep } from './hut-sleep.js'
import { temper } from './hut-temper.js'
const activities = {
  pfeifen: 'Pfeift ein Lied', kraftsport: 'Macht Sport', tanzen: 'Tanzt',
  ruhen: 'Ruht sich aus', traeumen: 'Träumt',
}
const needs = {
  joy: 'Zufriedenheit', energy: 'Energie', comfort: 'Wohlbefinden',
  affection: 'Zuneigung', interest: 'Beschäftigung',
}

export async function syncLife(host, action = {}) {
  const m = host.m
  if (!m || (!m.S.demo && !host.options.life_store)) return
  if (m.lifeSaving && !action.interaction && !action.pet && !action.shove && !action.plan) return
  m.lifeSaving = !!(action.interaction || action.pet || action.shove || action.plan)
  const request = m.lifeRequest = (m.lifeRequest || 0) + 1
  try {
    let life
    if (m.S.demo) {
      life = { ...(m.life || { days: 1, mood: 'Fröhlich', activity: 'pfeifen',
        joy: 78, energy: 85, affection: 65, comfort: 90, interest: 72 }) }
      if (action.pet) {
        life.affection = Math.min(100, life.affection + 4)
        life.activity = 'kuscheln'
        life.mood = 'Glücklich'
      }
    } else {
      const journal = host.detail?.[0] === 'journal' && m.life?.traits
      life = await host.hass.callWS({ type: 'haus_panel/life', ...(journal ? {journal:true} : {}), ...action })
    }
    if (host.m !== m || !host.isConnected || request !== m.lifeRequest) return
    m.life = life
    if(life.shared && !m.S.demo){
      const shared=life.shared
      m.temperState={upset:Date.now()+shared.angry_ms}
      clearTimeout(host.sharedTimer)
      if(shared.angry_ms) host.sharedTimer=setTimeout(()=>{
        if(host.isConnected && host.m===m) host.queue()
      },shared.angry_ms+20)
      if(!host.moodSubscribed && host.hass.connection?.subscribeEvents && host.abort){
        const {signal}=host.abort
        host.moodSubscribed=true
        let timer
        const follow=host.hass.connection.subscribeEvents(()=>{
          clearTimeout(timer)
          timer=setTimeout(()=>{
            if(!signal.aborted && !document.hidden) syncLife(host)
          },150)
        },'haus_panel_mood_changed').catch(()=>null)
        signal.addEventListener('abort',()=>{
          host.moodSubscribed=false
          clearTimeout(timer)
          clearTimeout(host.sharedTimer)
          follow.then(stop=>stop?.())
        },{once:true})
      }
      if(!m.visited && !document.hidden && m.hut?.life){
        m.visited=true
        if(!action.interaction) return syncLife(host,{interaction:'visit'})
      }
    }
    host.queue()
    return true
  } catch {
    if (host.m === m && (action.interaction || action.pet || action.plan)) host.toast('Hüttchen ist gerade nicht erreichbar')
    return false
  } finally {
    if (request === m.lifeRequest) m.lifeSaving = false
  }
}

export function lifeSheet(m) {
  if (!m.life) return ''
  const sleep = houseSleep(m)
  const l = sleep ? {...m.life, activity:'traeumen'} :
    sleep===false && m.life.activity==='traeumen' ? {...m.life, activity:'ruhen'} : m.life
  const feeling = temper(m)
  const scene = ['pfeifen', 'kraftsport', 'tanzen', 'traeumen'].includes(l.activity) ? l.activity : ''
  return `<div class="ar"><header><h2 id="heading">Hüttchens Alltag</h2>
    <button class="ar-close" data-action="close" aria-label="Schließen">×</button></header>
    <div class="ar-body hut-life"><section data-life="${m.esc(l.activity)}">
    <haus-huettchen preview mood="${l.activity === 'traeumen' ? 'nacht' : 'fein'}"
      scene="${scene}" motion="${m.hut.motion}" idle="off" disabled-scenes="${m.esc(m.hut.disabled.join(' '))}"
      label="${m.esc(l.mood)}"></haus-huettchen><small>${m.S.demo ? 'Demo · ' : ''}Tag ${l.days}</small>
    <h3>${feeling.mood}</h3>${activities[l.activity] || ''}</section>
    ${Object.entries(needs).map(([key, title]) =>
      `<label>${title}<progress max="100" value="${l[key]}"></progress><span>${l[key]} %</span></label>`).join('')}
    ${l.traits ? '<button class="ar-menu" data-action="book:days">Tagebuch &amp; Charakter</button>' : ''}
    <h3>Laune · ${feeling.mood} · ${feeling.score}/10</h3>
    <meter aria-label="Laune" min="1" max="10" value="${feeling.score}" style="width:100%"></meter>
    <small>Basis 6${Object.entries(feeling.factors).filter(([,n])=>n).map(([k,n])=>' · '+k+' '+(n>0?'+':'')+n).join('')}</small>
    <button class="ar-menu" data-action="hutPet">♥ Streicheln</button>
    <button class="ar-menu" data-action="hutPush">Schubsen</button>
    <button class="ar-menu" data-action="hutPress">Fest drücken</button>
    <small>Wenn die Laune sichtbar ist, lass den Finger auf mir und streiche in beliebiger Richtung hin und her. Ein leichter Schubs kostet einen Launepunkt, ein kräftiger Schubs oder Wurf zwei. Halte mich eine Sekunde fest, um mich zu drücken. Alle 30 Minuten klingt ein Punkt der Berührungen ab.</small>
    <button class="ar-menu" data-action="trial:start">Testmodus öffnen</button>
    <button class="ar-menu" data-action="studio">Animationsstudio</button>
    <button class="ar-menu" data-action="hutOptions">Hüttchen einstellen</button></div></div>`
}

export const lifeStyle = `
.hut-life section haus-huettchen{display:block;width:94px;aspect-ratio:1;margin:auto}
.hut-life section[data-life=kuscheln]:after{content:'♥';position:absolute;top:17px;left:calc(50% + 28px);font-size:26px;color:#ffadcb}
.hut-life section{position:relative;text-align:center;border-radius:22px;padding:20px;background:linear-gradient(125deg,#b395ff33,#54d8ca22)}
.hut-life section h3{margin:5px 0;font-size:24px;color:inherit}
.hut-life label{display:grid;grid-template-columns: minmax(108px,1fr) 1fr 48px;align-items:center;gap:8px;font-size:14px;padding:10px 0}
.hut-life progress{width:100%;height:10px;accent-color:#86e6cc}
.hut-life span{text-align:right;font-variant-numeric:tabular-nums}
.hut-life small{display:block;line-height:1.45;opacity:.8;margin:8px 0}
.hut-life [data-action=hutPet]{justify-content:center;color:#ffbfd1}
.hut[data-life] button{touch-action:none}
.hut[data-life=kuscheln] button:after{content:'♥';position:absolute;top:10%;right:19%;color:#ffa5bf;font-size:16cqw}
@media(prefers-reduced-motion:no-preference){
.hut-test section[data-life=kuscheln]:has([motion=full]):after{animation:hutLove 1.4s ease-out 3}
.hut-life:not(.hut-test) section[data-life=kuscheln]:has([motion=full]):after,.hut[data-life=kuscheln]:has([motion=full]) button:after{display:none}
[data-life=ruhen] haus-huettchen[motion=full]{animation:hutRest 5s ease-in-out infinite;transform-origin:50% 85%}
}
@keyframes hutLove{from{transform:translateY(35%) scale(.6)}to{transform:translateY(-45%);opacity:.2}}
@keyframes hutRest{50%{transform:rotate(-5deg) scale(1.02,.93)}}
`

export const trialStyle = `
.hut-test section{display:flex;align-items:center;text-align:left;gap:14px;padding:12px 16px}
.hut-test section haus-huettchen{margin:0;width:88px;flex:none}
.hut-test section[data-life=kuscheln]:after{left:79px;top:8px}
.hut-test section small{margin:0}
.hut-test label{padding:4px 0}
.hut-test input{width:100%;margin:0;min-width:0;height:34px;accent-color:#86e6cc}
.trial-row{display:flex;gap:7px;margin:6px 0}
.trial-row select,.trial-row button{color:inherit;background:#ffffff12;border:1px solid #ffffff24;border-radius:13px;font:inherit;font-size:14px;min-height:44px;padding:6px;min-width:0;flex:1 auto;color-scheme:dark}
.trial-row select{flex:1 1 0}
.trial-row button:last-child[data-action="detail:hutLife"]{background:#86e6cc26;color:#acffe9}
`
