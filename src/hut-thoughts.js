import {acknowledged,dismissTask,dueTask,markTask,finishedKey,finishedLines} from './hut-finished.js'
import { washKey, washPools } from './hut-wash-lines.js'
import { audioKey, audioLines } from './hut-listening-lines.js'
import { listening, playback } from './hut-media.js'
import { library } from './hut-library.js'
import { topicsFor, touchTopic } from './hut-topics.js'
import { roofWind } from './hut-wind.js'
import { personalDecks, personalLine } from './hut-personal.js'
import { tone, voices, voicedLines, replies, reminderLine } from './hut-tone.js'
import { motionTempo, moodPose } from './hut-expression.js'
import { accessThoughts } from './hut-access-thoughts.js'
import { airLines, airThought } from './hut-air-thoughts.js'
import { pushThoughts } from './hut-push-thoughts.js'
import { thoughtDeck, petThoughts } from './hut-pet-thoughts.js'
import { sayings } from './hut-sayings.js'
import { figure } from './hut-scenes.js'
import { mountRig } from './hut-rig.js'
import { neutral, playMotion } from './hut-motion.js'

const jokes = [
  'Hat der Staubsauger eigentlich Höhenangst?',
  'Ich steh auf euch. Eigentlich steh ich auf Beton.',
  'Mein Dach sitzt. Und eure Frisur?',
  'Wer hat hier eigentlich wen adoptiert?',
  'Warum heißt es Smart Home, wenn ich alles merken muss?',
  'Ob mein Schatten auch Miete zahlt?',
]
const ideas = ['Wie wär’s mit Musik und Küchentanz?', 'Wollen wir Wolken zählen?', 'Heute mal Verstecken? Ich bleib hier.']
const traits = {
  cuddly:'Mein Dach hätte gern eine Streicheleinheit.',
  cozy:'Können wir den Tag kurz auf Pause stellen?',
  playful:'Fang mich doch! Ach so. Fundament.',
  curious:'Was macht der Kühlschrank, wenn keiner guckt?',
  musical:'Kann man auf Dachziegeln Klavier spielen?',
  sunny:'Ich träume von Sonnencreme für Dachziegel.',
}
const pick = items => items[Math.floor(Math.random()*items.length)]

export function recollections(memory) {
  const lines = []
  for (const d of memory?.facts || []) {
    const when = d.age === 0 ? 'Heute' : d.age === 1 ? 'Gestern' : 'Vor '+d.age+' Tagen'
    if (d.shoves) lines.push(when+' '+d.shoves+'-mal umgeschubst. Ich führe Buch!')
    if (d.pets) lines.push(when+' '+d.pets+'-mal gekrault. Geht da noch was?')
    if (d.stress) lines.push(when+' so viel Stress. Mein Dach braucht Urlaub.')
    if (d.music) lines.push(when+' gab’s Musik. Ich summe noch.')
    if (d.rain) lines.push(when+' gab’s eine Gratisdusche fürs Dach.')
    if (d.record) lines.push(when+' ein Solarrekord. Ich strahle noch!')
    if (d.plays) lines.push(when+' hab ich gespielt. Revanche?')
  }
  return lines
}

export function thoughts(life, mood, event, recent = []) {
  const key=tone(mood)
  if(key){
    const fresh=voicedLines(key,life).filter(line=>!recent.includes(line))
    if(event && Math.random()<.2){
      const contextual=reminderLine(key,'event',event)
      if(!recent.includes(contextual)) return contextual
    }
    return pick(fresh.length?fresh:voices[key])
  }
  const dominant = Object.keys(traits).filter(k=>life.traits?.[k]>0)
    .sort((a,b)=>life.traits[b]-life.traits[a])[0]
  const needs = []
  if (life.affection < 60) needs.push('Bin ich nur noch eine Fernbedienung?')
  if (life.energy < 35) needs.push('Meine Fenster fallen gleich zu.')
  if (life.interest < 35) needs.push('Bespaßt mich mal. Ich hab hier Wurzeln.')
  if (life.comfort < 45) needs.push('So richtig gemütlich ist es gerade nicht.')
  // Keep the original weight of nine general thoughts against personal ones.
  const general = [...ideas,...jokes,...sayings].filter(line=>!recent.includes(line))
  const pool = Array(9).fill(pick(general) || pick(sayings))
  const add = (text,n) => {if(text) for(let i=0;i<n;i++) pool.push(text)}
  add(traits[dominant],5)
  add(pick(needs),8)
  add(pick(recollections(life.memory)),6)
  add(pick(life.memory?.thoughts?.filter(t=>!recent.includes(t))||[]),12)
  if (event) add(event,8)
  const fresh = pool.filter(t=>!recent.includes(t))
  return pick(fresh.length ? fresh : pool)
}

export function bubble(item) {
  if (!item) return ''
  const text = item.text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  return `<button class="hut-cloud" data-key="cloud-${item.id}" data-action="thought:reply" aria-live="polite"><i aria-hidden="true"></i>${text}</button>`
}

const samples = [
  'Gestern zweimal umgeschubst. Heute wieder auf nett?',
  'Mein Dach hätte gern eine Streicheleinheit.',
  'Fenster auf oder üben wir gerade Sauna?',
  ...ideas,...jokes,
]
export function previewThought(host) {
  const t = host.detail[1]
  t.index = (t.index ?? -1)+1
  const lines = {Müde:'Mein Gähnen hat schon ein Echo.',Glücklich:'Noch einmal kraulen und ich schnurre!',Geborgen:'Zzz … Solarstrom …',Unbehaglich:'Ich hätte gern ein bisschen mehr Gemütlichkeit.'}
  t.thought?.clear?.()
  const key=tone(t.motionScore ?? t.presetMood)
  const wash=washKey(t.scene,t.motionScore ?? Number(host.$('.hut-test [data-trial=motionScore]')?.value || 5))
  if(wash)return show(host,t,washPools[wash][t.index%washPools[wash].length])
  if(Object.hasOwn(listening,t.scene)) {
    const lines=audioLines[audioKey(t.scene,tone(t.motionScore ?? Number(host.$('.hut-test [data-trial=motionScore]')?.value || 5)))]
    return show(host,t,lines[t.index%lines.length])
  }
  show(host,t,key ? voices[key][t.index % voices[key].length] : t.index===0 && lines[t.presetMood] || samples[t.index % samples.length])
}

function show(host, target, text, reply=false) {
  const item = target.thought = {text,id:performance.now(),reply}
  host.queue()
  requestAnimationFrame(()=>{
    if (target.thought !== item || !host.isConnected) return
    const el = host.$(target===host.m ? '.hut haus-huettchen' : '.hut-test haus-huettchen')
    if (!el?.full || washKey(el.current) || Object.hasOwn(listening,el.current) || el.dataset?.fest || el.dancer || el.mood==='alarm' || el.mood==='nacht' || el.endFall || el.endWelcome) return
    // Let the bubble coexist with the scheduled badge without covering the figure.
    if (el.context?.notice && (el.current !== 'huepfen' || el.noticeAt-el.time()<500)) return
    el.endThought?.()
    const layer = document.createElement('div')
    layer.className='fallen pondering'
    layer.setAttribute('aria-hidden','true')
    layer.innerHTML=figure('fein','huepfen')
    el.shadowRoot.append(layer)
    const sad = !reply && (target.temperState?.upset>Date.now() || target.life?.energy<30)
    const pose = {...neutral,gazeX:24,gazeY:-98,leftBrow:55,tilt:-4,
      rightArm:reply?115:72,rightElbow:45,smile:sad?-50:80,open:sad?0:22}
    const draw=mountRig(layer)
    const paint=p=>draw(el.context?.motionScore<=4 ? moodPose(p,el.context.motionScore) : p)
    paint(neutral)
    const stop=playMotion(paint,{frames:[
      {ms:350,pose},{ms:780,pose:{...pose,gazeX:-28,rightHand:35}},
      {ms:650,pose:{...pose,rightArm:32}},{ms:500,pose},
    ]},neutral,undefined,()=>motionTempo(el.context?.motionScore))
    el.endThought=()=>{stop();layer.remove();el.endThought=null}
    item.clear=()=>{if(layer.isConnected) el.endThought?.()}
  })
  setTimeout(()=>{
    item.clear?.()
    if (target.thought===item) {
      target.thought=null
      if(host.isConnected)host.queue()
    }
  },6200)
}

export function replyThought(host) {
  const target=host.detail?.[0]==='hutTest' ? host.detail[1] : host.m
  if(!target.thought)return
  target.thought.clear?.()
  if(target.thought.task){
    const {task,stamp}=target.thought
    target.thought=null
    host.queue()
    return dismissTask(host,target,task,stamp)
  }
  if(target.thought.reply){ target.thought=null; host.queue(); return }
  show(host,target,pick(replies[tone(target.motionScore ?? target.ambience?.mood ?? target.presetMood)] || [...library.tap,'Ihr hört mir ja wirklich zu! ♥','Das bleibt aber unter uns, ja?','Ha! Ich wusste, ihr seid neugierig.']),true)
}

const reminders = {
  ...accessThoughts,
  water:['Könnt ihr mal nach dem Wasser schauen?'],
  luft:[],
  eg:['Licht im EG an. Liest da noch jemand?'],
  garden:['Gartenlicht an. Spielen die Igel Flutlichtfußball?'],
  music:['Musik läuft. Soll ich allein tanzen?'],
  tv:['Fernseher an. Schaut das Sofa noch?'],
}

export function badHairDay(state, attributes) {
  return !!roofWind(state,attributes)
}
const nightLines=[...library.night,'Zzz … Solarstrom …','Nur noch fünf Minuten …','Ob Schornsteine auch träumen?']
const hairLines=[...library.wind,
  'Bad Hair Day. Wer hat mein Dach geföhnt?',
  'Bad Hair Day! Ich brauche einen Dachfrisör.',
  'Bad Hair Day. Mein Kamm hat gekündigt.',
  'Bad Hair Day! Streichelt mich mal glatt.',
  'Bad Hair Day. Der Wind war beim Friseur.',
  'Bad Hair Day! Vom Wind persönlich frisiert.',
]
export function startThoughts(host, signal) {
  let timer, pending, last=0, previous, active=false
  const decks=host.reminderDecks ??= new Map(
    Object.entries({...accessThoughts,luft:airLines}).map(([topic,lines])=>[topic,thoughtDeck(lines)])
  )
  let reminderTurn=true, lastTopic
  const recent=[], used=new Set()
  const ready=(dizzy=false)=>{
    const m=host.m, el=host.$('.hut haus-huettchen')
    return !signal.aborted && !document.hidden && !host.detail && m?.S.online && m.hut?.life &&
      m.life && el?.visible && el.mood!=='alarm' && !el.pressing && (!el.endFall || dizzy) && !el.endWelcome &&
      !m.ambience?.critical
  }
  function schedule(delay) {
    clearTimeout(timer)
    if(!signal.aborted && active && !document.hidden) timer=setTimeout(spontaneous,delay)
  }
  function emit(text, interaction=false, topic, dizzy=false) {
    if(!ready(dizzy) || !text || (!interaction && (host.m.thought || Date.now()-last<10000)))return false
    last=Date.now()
    recent.push(text)
    if(sayings.includes(text)){
      used.add(text)
      if(used.size===sayings.length)used.clear()
    }
    if(recent.length>10)recent.shift()
    host.m.thought?.clear?.()
    show(host,host.m,text)
    if(topic) host.m.thought.topic=topic
    schedule(10000+Math.random()*10000)
    return true
  }
  const personal=host.personalDecks ??= personalDecks()
  const local = host.localThoughtDecks ??= new Map()
  const pools={...finishedLines,...washPools,...audioLines,wind:hairLines,night:nightLines,music:[...library.music,...reminders.music]}
  function deckFor(key) {
    if(!local.has(key)) local.set(key,thoughtDeck(pools[key] ?? library[key]))
    return local.get(key)
  }
  function namedDeck(touch){
    return touch?.name && touch.name!=='Jemand' ? personal[touch.action] : null
  }
  let lastChore
  function spontaneous() {
    if(!ready() || host.m.thought || Date.now()-last<10000) return schedule(1000)
    const m=host.m, el=host.$('.hut haus-huettchen')
    const chore=el.context?.chore
    if(chore && chore===el.current){
      const key=washKey(chore,el.context.motionScore ?? m.ambience?.mood)
      if(key){
        const deck=deckFor(key)
        if(emit(deck.peek())){
          deck.shown()
          m.thought.chore=chore
        }
        return
      }
    }
    const topics=Object.keys(reminders).filter(key=>(key!=='music'||playback(m)==='tanzen') && m.ambience?.reminders?.includes(key))
    if(reminderTurn && topics.length){
      const topic=topics[(topics.indexOf(lastTopic)+1)%topics.length]
      const voice=tone(m.ambience?.mood)
      const extra=topic==='luft' && new Date().getDay()===1 && Math.random()<.35 ? 'mondayAir'
        : topic==='music' && topicsFor(m,el.context).includes('grumpyDance') ? 'grumpyDance' : ''
      const deck=extra ? deckFor(extra) : topic==='music' ? deckFor('music') : decks.get(topic)
      const line=extra ? deck.peek() : reminderLine(voice,topic,deck?.peek() ?? pick(reminders[topic]))
      const text=topic==='luft' ? airThought(m.ambience,line) : line
      if(emit(text,false,topic)){
        if(topic==='luft') m.thought.airLine=line
        deck?.shown()
        lastTopic=topic
        reminderTurn=false
      }
      return
    }
    reminderTurn=true
    const task=el.mood==='fein' && !el.context?.special && dueTask(m)
    if(task){
      const deck=deckFor(finishedKey(task,el.context?.motionScore ?? m.ambience?.mood))
      if(emit(deck.peek())){
        deck.shown()
        Object.assign(m.thought,{task,stamp:m.machines[task].finished})
        markTask(m,task)
      }
      return
    }
    if(host.$('.hut').dataset.mood==='nacht'){
      const deck=deckFor('night')
      if(emit(deck.peek())) deck.shown()
      return
    }
    const recentTouch=m.life.shared?.recent
    if(recentTouch && recentTouch.at!==host.lastTouchAt && Math.abs(Date.now()/1000-recentTouch.at)<300){
      const deck=namedDeck(recentTouch)
      const suffix={pet:' hat mich gekrault!',push:' hat mich geschubst!',press:' drückt mich platt. Hallo?!'}[recentTouch.action]
      if(suffix && emit(deck?personalLine(deck,recentTouch.name):recentTouch.name+suffix)){
        deck?.shown()
        host.lastTouchAt=recentTouch.at
        return
      }
    }
    const hairDay=m.ambience?.hairDay
    if(hairDay && host.lastHairDay!==hairDay && emit(deckFor('wind').peek())){
      deckFor('wind').shown()
      host.lastHairDay=hairDay
      m.thought.wind=true
      return
    }
    const mood=m.ambience?.mood || m.life.mood
    const candidates=topicsFor(m,el.context)
    const audio=candidates.find(k=>Object.hasOwn(audioLines,k))
    if(audio && Math.random()<.38){
      const deck=deckFor(audio)
      if(emit(deck.peek())){
        deck.shown()
        m.thought.contextKey=audio
        return
      }
    }
    if(Math.random() < (candidates.length>1 ? .45 : .14)){
      const pairs=candidates.filter(k=>['grumpyDance','sunPower','holidayWindow','heatWindow'].includes(k))
      const key=pairs.length && Math.random()<.5 ? pick(pairs) : pick(candidates)
      const deck=deckFor(key)
      if(emit(deck.peek())){
        deck.shown()
        m.thought.contextKey=key
        return
      }
    }
    emit(thoughts(m.life,mood,previous?.event,[...recent,...used]))
  }
  host.checkThoughts=()=>{
    const m=host.m, a=m.ambience, el=host.$('.hut haus-huettchen')
    const visible=!!(a && el && m.life && m.hut?.life && !document.hidden && !host.detail)
    if(visible!==active){
      active=visible
      reminderTurn=true
      lastTopic=null
      previous=null
      clearTimeout(pending)
      schedule(10000)
    }
    if(m.thought?.task && (acknowledged(m,m.thought.task,m.thought.stamp) || m.machines?.[m.thought.task]?.finished!==m.thought.stamp || el?.mood!=='fein')){
      m.thought.clear?.()
      m.thought=null
      host.queue()
    }
    const chore=visible && el.context?.chore
    if(m.thought?.chore && m.thought.chore!==chore){
      m.thought.clear?.()
      m.thought=null
      host.queue()
    }
    if(chore && chore!==lastChore)schedule(900)
    lastChore=chore
    const topics=(a?.reminders || []).filter(key=>key!=='music'||playback(m)==='tanzen')
    if(a?.hairDay===false){
      host.lastHairDay=false
      if(m.thought?.wind){
        m.thought.clear?.()
        m.thought=null
        host.queue()
      }
    }
    if(m.thought?.contextKey && !topicsFor(m,el?.context).includes(m.thought.contextKey)){
      m.thought.clear?.()
      m.thought=null
      host.queue()
    }
    const stale=m.thought?.topic==='luft' && airThought(a || {},m.thought.airLine)!==m.thought.text
    if(m.thought?.topic && (stale || !topics.includes(m.thought.topic))){
      m.thought.clear?.()
      m.thought=null
      host.queue()
    }
    if(!visible)return
    if(a.critical || el.mood==='alarm'){
      m.thought?.clear?.()
      m.thought=null
      clearTimeout(pending)
      previous=null
      return
    }
    const rain=['rainy','pouring','lightning-rainy'].includes(m.C.weather && m.state(m.C.weather))
    const event=a.air>=3 && !topics.includes('luft') && !a.airRoom?'Puh, stickig hier…':
      m.hutWindows?.length?'Heizen wir heute die Nachbarschaft?':
      a.alarms?'Mein Dach blinkt schon vor lauter Hinweisen.':
      rain?'Immerhin wird mein Dach gewaschen.':
      el.context?.trigger==='tanzen' && playback(m)==='tanzen'?'Endlich mal Musik mit Geschmack!':
      a.count?'Ein Blick auf „Braucht dich“ wäre nett.':''
    if(chore){clearTimeout(pending);previous={event,topics};return}
    if(previous && topics.some(key=>!previous.topics.includes(key))){
      reminderTurn=true
      lastTopic=null
      if(last && ready())schedule(1500)
    }else if(!topics.length && previous && previous.event!==event && event && ready() && el.mood!=='nacht'){
      clearTimeout(pending)
      pending=setTimeout(()=>{if(previous?.event===event && !previous.topics.length)emit(reminderLine(tone(host.m.ambience?.mood),'event',event))},1500)
    }
    previous={event,topics}
  }
  const pets=host.petDeck ??= thoughtDeck(petThoughts)
  // The pet deck is grouped in sets of ten by character.
  const petVoices=host.petVoices ??= {
    sour:thoughtDeck(petThoughts.filter((_,i)=>[1,3,4,8].includes(Math.floor(i/10)))),
    sweet:thoughtDeck(petThoughts.filter((_,i)=>[0,2,5,6,7,9].includes(Math.floor(i/10)))),
  }
  const pushes=host.pushDeck ??= thoughtDeck(pushThoughts)
  host.touchThought=(action,touch)=>{
    clearTimeout(pending)
    const special=touchTopic(action,new Date(),host.pushedAt)
    if(action==='push') host.pushedAt=Date.now()
    if(action==='pet') host.pushedAt=null
    const named=!special && touch?.action===action ? namedDeck(touch) : null
    const deck=special ? deckFor(special) : named || (action==='push'?pushes:action==='pet'?(petVoices[tone(host.m.ambience?.mood)] || pets):null)
    const text=named?personalLine(deck,touch.name):deck?.peek() ?? 'Hallo? Ich bin kein Schwamm!'
    const until=Date.now()+5000
    function react(){
      if(emit(text,true,undefined,action==='push')){
        deck?.shown()
        if(named) host.lastTouchAt=touch.at
        return
      }
      if(active && Date.now()<until && !host.m?.ambience?.critical)
        pending=setTimeout(react,350)
    }
    if(action==='push') react()
    else pending=setTimeout(react,850)
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){
      active=false
      if(host.m?.thought){
        host.m.thought.clear?.()
        host.m.thought=null
      }
      clearTimeout(timer)
      clearTimeout(pending)
    }else host.queue()
  },{signal})
  signal.addEventListener('abort',()=>{clearTimeout(timer);clearTimeout(pending)},{once:true})
}

export const thoughtStyle = `
.hut>button.hut-cloud,.hut-test .hut-cloud{
  position:absolute;z-index:5;inset:auto auto 87% 50%;translate:-50% 0;
  background:transparent url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 88' preserveAspectRatio='none'%3E%3Cpath fill='%23fffdff' d='M9 49C-7 38 1 22 22 22C22 7 47 0 69 9C83 -3 116 -3 130 10C153 1 178 9 178 24C202 25 207 47 191 55C202 71 183 82 164 78C150 89 128 89 113 82C99 89 72 91 61 82C50 87 36 85 31 78C7 80 -2 62 9 49Z'/%3E%3C/svg%3E") center/100% 100% no-repeat;
  color:#28233e;
  width:76%;min-height:54px;padding:11px 14px;font-size:clamp(12px,3.3vw,14px);
  text-align:center;text-wrap:balance;overflow-wrap:anywhere;line-height:1.15;
  font-weight:600;border:0;border-radius:0;box-shadow:none;touch-action:manipulation;
}
.hut-cloud i,.hut-cloud i:before,.hut-cloud i:after{
  position:absolute;display:block;background:#fffdff;border-radius:50%;pointer-events:none
}
.hut-cloud i{top:102%;left:55%;width:8px;height:8px}
.hut-cloud i:before,.hut-cloud i:after{content:''}
.hut-cloud i:before{width:6px;height:6px;left:11px;top:9px}
.hut-cloud i:after{width:4px;height:4px;left:19px;top:16px}
.hut-test .hut-cloud{inset:50% 6px auto auto;translate:0 -50%;width:calc(100% - 112px)}
.hut-test .hut-cloud i{top:25%;left:-9px;transform:scaleX(-1)}
.hut-test section:has(.hut-cloud)>div{visibility:hidden}
@media(max-width:350px){
  .hut>button.hut-cloud{font-size:11.5px;line-height:1.11;padding:9px 10px;bottom:85%}
  .hut-test .hut-cloud{padding:10px 12px;font-size:12px}
}
@media(prefers-reduced-motion:no-preference){
 .hut:has([motion=full])>.hut-cloud,.hut-test .hut-cloud{animation:thoughtLift 6.2s both}
 .hut-cloud i{animation:puffIn .35s both}
}
@keyframes puffIn{from{translate:8px 8px;opacity:0}to{translate:0;opacity:1}}
@keyframes thoughtLift{0%{opacity:0;transform:translateY(17px)}9%,86%{opacity:1;transform:none}100%{opacity:0;transform:translateY(-13px)}}
`
