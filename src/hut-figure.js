import { animateTouch } from './hut-temper.js'
import { cartoons, cartoonFigure, episode } from './hut-cartoon.js'
import { cartoonStyle } from './hut-cartoon-style.js'
import { emotionStyle, listeningDeck } from './hut-emotions.js'
import { listeningStyle } from './hut-listening.js'
import { listening } from './hut-media.js'
import { festiveStyle } from './hut-festive.js'
import { occasions } from './hut-occasions.js'
import { windMotion } from './hut-wind.js'
import { motionTempo } from './hut-expression.js'
import { dancePlayer } from './hut-dances.js'
import { welcome } from "./hut-welcome.js"
import { animateIdle } from './hut-rig.js'
import { bindPress, pressStyle, previewPress } from './hut-press.js'
import { washStyle } from './hut-wash.js'
import { nightStyle } from './hut-dreams.js'
import { scheduleNight } from './hut-night.js'
import { randomScene } from './hut-context.js'
import { composite } from './hut-layers.js'
import { figure, standard, scenes } from './hut-scenes.js'
import { style } from './hut-style.js'

// Only the main movement counts. Other animations have independent periods.
const cycle = {
  ...Object.fromEntries(Object.keys(cartoons).map(k=>[k,'ct'+k])),
  lauschen:'earTilt',radio:'radioNod',ansage:'perkUp',meldung:'consider',buch:'unwind',reklame:'impatient',
  schnee: 'ocSway',
  sonne: 'mcchill',
  kalt: 'mcscarf',
  regen: 'mcumb',
  paket: 'mcbox',
  kaffee: 'mccup',
  willkommen: 'mcbig',
  fenster: 'mcpt',
  klopfen: 'mckn',
  lampe: 'mccone',
  eis: 'mcicy',
  decke: 'mcblk',
  muetze: 'mccap',
  stern: 'mcsh',
  huepfen: 'hop',
  pfeifen: 'roll',
  rauchringe: 'puff',
  kraftsport: 'lift',
  tanzen: 'dance',
  umschauen: 'look',
  zeigen: 'point',
  lupe: 'inspect',
  angst: 'dart',
  sirene: 'alert',
  verstecken: 'hide',
  schnarchen: 'breathe',
  saegen: 'snore',
  traeumen: 'think',
  wegnicken: 'nod',
  sabbern: 'drool',
}
const sessions = new WeakSet()
const noticeInterval = 10000
const pointInterval = 8000

export function idleDelay(mood, frequency, random = Math.random()) {
  return (
    (20000 + random * 20000) *
    (mood === 'nacht' ? 6 : 1) *
    ({ rare: 2, often: 0.5 }[frequency] ?? 1)
  )
}
export function registerHut() {
  if (customElements.get('haus-huettchen')) return
  customElements.define(
    'haus-huettchen',
    class extends HTMLElement {
      static observedAttributes = [
        'context',
        'mood',
        'scene',
        'label',
        'motion',
        'idle',
        'disabled-scenes',
        'freeze',
        'squish',
      ]
      constructor() {
        super()
        this.attachShadow({ mode: 'open' }).innerHTML = '<style>' + style + cartoonStyle + washStyle + nightStyle + listeningStyle + emotionStyle + pressStyle + festiveStyle + '</style>'
        this.queue = []
        this.nextReaction = listeningDeck()
        this.media = matchMedia('(prefers-reduced-motion: reduce)')
        this.visibility = e => {
          if (e.type === 'pagehide') this.pageHidden = true
          if (e.type === 'pageshow') this.pageHidden = false
          const hidden = document.hidden || this.pageHidden
          if (hidden === this.suspended) return
          this.suspended = hidden
          if (hidden) {
            this.pause()
            this.queue.length = 0
            this.event = null
            this.remaining = 0
            this.endFall?.()
            this.endThought?.()
            this.endWelcome?.()
            this.bounce?.cancel()
            this.bounce = null
            this.shadowRoot.querySelectorAll('.pet-hearts').forEach(node=>node.remove())
            this.getAnimations().forEach(a=>a.cancel())
            return
          }
          // Replace the paused tree before WebKit can replay queued iterations.
          if (this.full && this.mood && !this.hasAttribute('preview')) {
            this.reminder = this.time() + (this.context.window ? 30000 : pointInterval)
            this.noticeAt = this.time() + noticeInterval
            this.resetIdle()
            this.nightOpening = this.mood === 'nacht'
            this.show(this.trigger || (this.musicRound ? this.current || this.normalScene() : this.base), false)
          } else this.pause()
        }
        this.update = () => this.render()
        this.interact = () => {
          this.lastInput = this.time()
          this.resetIdle()
          if (!this.event) this.remaining = 0
        }
        this.shadowRoot.addEventListener('animationiteration', (e) => {
          if (
            !this.svg.contains(e.target) ||
            (e.animationName.replace(/Soft$/, '') !== cycle[this.current] && e.animationName !== 'hutBreath') ||
            this.paused
          )
            return
          // Use the existing body beat, so freezing or pressing also pauses reactions.
          if (this.svg.dataset.listen && !this.context.reaction && !this.pressing && e.animationName === cycle[this.current]) {
            this.svg.dataset.listen = this.svg.dataset.listen === 'listen' ? this.nextReaction() : 'listen'
          }
          if (this.current === 'lupe' && !e.target.classList.contains('glass')) return
          if (this.current === 'traeumen' && !e.target.dataset.first) return
          this.advance()
        })
      }
      connectedCallback() {
        const root = this.getRootNode()
        this.opening = !sessions.has(root) && !this.hasAttribute('preview')
        this.nightOpening = this.opening
        if (!this.hasAttribute('preview') && !this.hasAttribute('catalog')) sessions.add(root)
        this.visible = false
        this.pageHidden = false
        this.suspended = document.hidden
        this.pausedAt = performance.now()
        this.offset = 0
        this.observer = new IntersectionObserver(([e]) => {
          this.visible = e.isIntersecting
          if (this.visible && this.hasAttribute('catalog') && !this.svg)this.render()
          if (this.visible && this.full && this.svg?.localName === 'svg' && !this.svg.matches('.nsArt')) this.show(this.current)
          this.pause()
        })
        this.observer.observe(this)
        this.events = new AbortController()
        const signal = this.events.signal
        this.resetPress = bindPress(this, signal)
        this.closest('button')?.addEventListener('pointerenter', e => {
          if (e.pointerType !== 'mouse' || !this.rig) return
          const box = this.getBoundingClientRect()
          this.rig.look((e.clientX-box.left)/box.width, (e.clientY-box.top)/box.height)
        }, {signal})
        document.addEventListener('visibilitychange', this.visibility, { signal })
        for (const name of ['pagehide','pageshow'])
          window.addEventListener(name, this.visibility, { signal })
        this.media.addEventListener('change', this.update, { signal })
        if (!this.hasAttribute('preview') && !this.hasAttribute('catalog'))
          for (const name of ['pointerdown', 'keydown', 'wheel'])
            document.addEventListener(name, this.interact, { signal, capture: true, passive: true })
        this.mood = null
        if(!this.hasAttribute('catalog'))this.render()
      }
      disconnectedCallback() {
        this.stopSample?.()
        clearTimeout(this.danceTimer)
        clearTimeout(this.demoWashTimer)
        clearTimeout(this.nightTimer)
        this.endFall?.()
        this.endThought?.()
        this.endWelcome?.()
        this.dancer?.stop()
        this.rig?.stop()
        clearTimeout(this.pointTimer)
        this.events?.abort()
        this.observer?.disconnect()
        this.bounce?.cancel()
      }
      attributeChangedCallback(name) {
        if(this.hasAttribute('catalog') && !this.svg)return
        if (name === 'freeze') return this.pause()
        if (this.isConnected && this.events && !this.events.signal.aborted) this.render()
      }
      get full() {
        return !['off', 'blink'].includes(this.getAttribute('motion')) && !this.media.matches
      }
      get paused() {
        return this.pausedAt != null
      }
      time() {
        return (this.pausedAt ?? performance.now()) - this.offset
      }
      pause() {
        const paused = this.suspended || document.hidden || !this.visible || this.hasAttribute('freeze')
        if (paused && !this.paused) this.pausedAt = performance.now()
        if (!paused && this.paused) {
          this.offset += performance.now() - this.pausedAt
          this.pausedAt = null
        }
        this.schedulePoint()
        for (const svg of [...this.shadowRoot.children].slice(1))
          for (const a of svg.getAnimations({ subtree: true }))
            if (paused) a.pause()
            else if (a.playState === 'paused' && !this.hasAttribute('freeze')) a.play()
        if(this.hasAttribute('wash-demo')){
          clearTimeout(this.demoWashTimer)
          if(!paused && this.full){
            const both=this.getAttribute('wash-demo')==='both'
            this.demoWashTimer=setTimeout(()=>this.show(this.current==='spuelen'?(both?'waschen':'huepfen'):'spuelen'),4800)
          }
        }
        if(this.hasAttribute('catalog') && this.context?.effect){
          if(paused || !this.full)this.stopSample?.()
          else if(!this.stopSample){
            const effect=this.context.effect
            let reset
            const run=()=>{
              if(effect==='press')reset=previewPress(this.svg)
              else animateTouch(this,effect,{x:.86,y:-.51,power:.57})
            }
            const timer=setInterval(run,5000)
            this.stopSample=()=>{
              clearInterval(timer)
              reset?.()
              this.endFall?.()
              this.stopSample=null
            }
            run()
          }
        }
        scheduleNight(this)
        this.scheduleDance()
        this.dancer?.sync()
        this.rig?.sync()
        if (paused) this.resetPress?.()
        if (this.bounce)
          paused ? this.bounce.pause() : this.bounce.playState === 'paused' && this.bounce.play()
      }
      jump() {
        if (!this.full || !this.visible || document.hidden) return
        this.bounce?.cancel()
        this.bounce = this.animate(
          [
            { transform: 'none' },
            { transform: 'translateY(-16px) scale(1.06)', offset: 0.42 },
            { transform: 'none' },
          ],
          { duration: 600, easing: 'cubic-bezier(.3,1.6,.5,1)' },
        )
      }
      allowed(s) {
        return !this.disabled.includes(s)
      }
      applyExpression() {
        if (!this.svg) return
        const score=!this.dataset.fest && this.mood==='fein' && !Object.hasOwn(cartoons,this.current) && this.current!=='zeigen' && !Object.hasOwn(listening, this.current) ? this.context.motionScore : undefined
        this.svg.classList.toggle('low-mood',score<=4)
        const rate=motionTempo(score)
        for(const animation of this.svg.getAnimations({subtree:true})){
          if(animation.animationName && animation.animationName!=='windCurl' && animation.playbackRate!==rate)
            animation.updatePlaybackRate(rate)
        }
        this.rig?.sync()
      }
      schedulePoint() {
        clearTimeout(this.pointTimer)
        if (this.context?.notice && this.mood === 'fein') {
          if(this.musicRound)return
          if (this.paused || !this.full || !this.allowed('zeigen') || this.hasAttribute('preview')) return
          this.pointTimer = setTimeout(() => {
            if (this.time() < this.noticeAt) return this.schedulePoint()
            // Skip a busy slot. Never queue a reminder behind a situation scene.
            this.noticeAt = this.time() + noticeInterval
            const ready = this.current==='gruen' || (this.current === 'huepfen' && !this.trigger) || this.svg?.dataset.listen === 'listen'
            if (ready && !this.event && !this.pressing &&
                !this.endFall && !this.endWelcome && !this.endThought && !this.getAnimations().length)
              this.show('zeigen')
            else this.schedulePoint()
          }, Math.max(0, Math.ceil(this.noticeAt - this.time())))
          return
        }
        // The 3.6 s pointing scene and 4 s look cycle do not align with the reminder.
        if (
          this.pressing || this.paused || !this.full || this.mood !== 'hinweis' || this.context.window ||
          this.current !== 'umschauen' || this.trigger || !this.allowed('zeigen') ||
          this.hasAttribute('preview')
        ) return
        this.pointTimer = setTimeout(() => {
          if (this.time() < this.reminder) this.schedulePoint()
          else this.advance()
        }, Math.ceil(this.reminder - this.time()))
      }
      resetIdle() {
        this.idleAt = this.time() + idleDelay(this.mood, this.getAttribute('idle'))
      }
      enqueue(event) {
        if(event.scene==='willkommen' && !this.allowed(event.scene) && this.allowed('gummi'))event={...event,scene:'gummi'}
        if ((!this.context.special || (this.context.special==='urlaub' && event.scene==='willkommen')) && !this.suspended && this.full && this.allowed(event.scene) && !this.hasAttribute('preview'))
          this.queue.push(event)
      }
      get base() {
        const base = this.context.base
        return this.allowed(base) && scenes[this.mood].includes(base) ? base : standard[this.mood]
      }
      resetStar() {
        this.starAt = this.time() + 300000 * (1 + Math.random())
      }
      get playingMusic(){
        const c=this.context
        return this.mood==='fein' && (c.music || (c.media ?? this.getAttribute('scene'))==='tanzen')
      }
      get musicRound(){
        return this.full && this.playingMusic && this.allowed('tanzen') &&
          !this.hasAttribute('preview') && !this.hasAttribute('preview-idle') &&
          !this.context.chore && !this.context.special && !this.intro?.length
      }
      normalScene(){
        const c=this.context, now=this.time()
        if(c.notice && now>=this.noticeAt && this.allowed('zeigen')){
          this.noticeAt=now+noticeInterval
          return 'zeigen'
        }
        if(c.green && this.allowed('gruen'))return 'gruen'
        if(!c.notice && !c.quiet && c.melt && this.allowed('zerfliessen') && now>=this.meltAt){
          this.meltAt=now+30000
          return 'zerfliessen'
        }
        if(this.getAttribute('idle')==='off' || c.quiet)return this.base
        if(!c.notice && this.allowed('lachanfall') && now+(c.joyful?900000:0)>=this.laughAt){
          this.laughAt=now+2700000+Math.random()*1800000
          return 'lachanfall'
        }
        const scene=randomScene('fein',{...c,wave:!c.notice},this.last,
          s=>s!==this.base && this.allowed(s),new Date().getHours())
        if(scene && scene!==c.weather)this.last=scene
        return scene || this.base
      }
      scheduleDance(){
        clearTimeout(this.danceTimer)
        if(!this.isConnected || this.paused || !this.context || !this.musicRound || !this.svg)return
        // Normally the animation itself ends a turn. Allow one complete cycle
        // before recovering from a missing iteration or interrupted dance frame.
        const node=this.svg
        const dance=this.current==='tanzen'
        if(this.roundEnd==null){
          const beat=!dance && node.getAnimations({subtree:true}).find(a=>
            a.animationName?.replace(/Soft$/,'')===cycle[this.current] || a.animationName==='hutBreath')
          const ms=beat && Number(beat.effect.getTiming().duration)/beat.playbackRate
          this.roundEnd=this.time()+(dance?6500:(ms || 6000)+350)
        }
        this.danceTimer=setTimeout(()=>{
          if(node!==this.svg || !this.isConnected || this.paused || !this.musicRound)return
          if(this.pressing || this.endFall || this.endThought || this.endWelcome){
            this.roundEnd=this.time()+500
            return this.scheduleDance()
          }
          if(dance)this.finishDance()
          else this.advance()
        },Math.max(0,Math.ceil(this.roundEnd-this.time())))
      }
      finishDance(){
        if(!this.musicRound)return this.show(this.trigger || this.base)
        if(--this.dancesLeft>0)return this.show('tanzen',false)
        this.remaining=0
        while(this.queue.length){
          const event=this.queue.shift()
          if(!this.allowed(event.scene) || this.context.notice)continue
          this.event=event
          if(event.scene==='willkommen' && this.allowed('gummi'))this.queue.unshift({...event,scene:'gummi'})
          return this.show(event.scene)
        }
        this.show(this.normalScene())
      }
      get trigger() {
        const preview=this.getAttribute('scene')
        if(this.hasAttribute('preview') && Object.hasOwn(cartoons,preview))return this.full?preview:this.base
        if(this.intro?.length)return this.intro[0]
        if(this.context.chore && this.mood==='fein' && !this.context.notice)return this.context.chore
        if (this.mood === 'fein' && !this.context.notice && Object.hasOwn(occasions,this.context.special)) return this.context.special
        if(this.musicRound)return null
        if(this.full && this.context.green && this.mood==='fein' && this.allowed('gruen'))return 'gruen'
        const scene = this.context.media != null && this.mood==='fein'
          ? (this.context.notice && !Object.hasOwn(listening, this.context.media) ? '' : this.context.media) : this.getAttribute('scene')
        return scenes[this.mood].includes(scene) && this.allowed(scene) ? scene : null
      }
      render() {
        const mood = this.getAttribute('mood')
        if (!Object.hasOwn(standard, mood)) return
        this.disabled = (this.getAttribute('disabled-scenes') || '').split(' ')
        const previous = this.context || {}
        this.context = JSON.parse(this.getAttribute('context') || '{}')
        if (mood === 'alarm' || mood === 'nacht' || !this.full) this.endFall?.()
        if (!this.hasAttribute('preview')) welcome(this, previous, mood)
        const choreChanged=previous.chore!==this.context.chore
        const changeFest = ['chore','special','snow','advent','midnight'].some(k => previous[k] !== this.context[k])
        if (changeFest) {
          this.event = null
          this.remaining = 0
          this.queue = previous.special === 'urlaub' && !this.context.special
            ? this.queue.filter(event => event.scene === 'willkommen') : []
          if (this.context.special || mood==='alarm'||this.context.notice) this.endThought?.()
        }
        const changed = this.mood !== mood
        this.toggleAttribute('bad-hair',!!this.context.hairDay)
        // WebKit caches variables in keyframes. Write concrete frames only on weather changes.
        if(this.full && this.context.wind){
          const wind=windMotion(this.context.wind)
          const css=':host([bad-hair]) :is(.wind-ready,.fallen) .wind-lock{'+
            'animation:windCurl '+wind['--wind-period']+' ease-in-out var(--lag) infinite!important}'+
            '@keyframes windCurl{0%,48%,100%{transform:'+wind['--breeze']+'}'+
            '18%,60%,86%{transform:'+wind['--blow']+'}31%,74%{transform:'+wind['--gust']+'}}'
          if(!this.windStyle){
            this.windStyle=document.createElement('style')
            this.shadowRoot.append(this.windStyle)
          }
          if(this.windStyle.textContent!==css) this.windStyle.textContent=css
        }else if(this.windStyle) this.windStyle.textContent=''
        if (this.rig && (changed || !this.context.life)) this.rig.stop()
        const rigChanged = !!previous.life !== !!this.context.life && this.current === 'huepfen'
        if (changeFest || rigChanged || changed || this.animated !== this.full) this.resetPress?.()
        if (changed || this.context.clear !== previous.clear) this.resetStar()
        if (changed || previous.window !== this.context.window) {
          this.knocked = false
          this.reminder = this.time() + (this.context.window ? 30000 : pointInterval)
          if (!this.event) this.remaining = 0
        }
        if (this.context.notice && (!previous.notice || changed)) this.noticeAt = this.time() + noticeInterval
        const dismissed = previous.notice && !this.context.notice && this.current === 'zeigen'
        const mediaChanged=previous.media!==this.context.media
        if (!this.context.overdue) this.knocked = false
        if (mood === 'alarm' || mood === 'nacht' || !this.full) this.queue = []
        if (!this.full || mood === 'alarm') {
          this.event = null
          this.remaining = 0
          this.bounce?.cancel()
        }
        if (changed) {
          if (this.mood && mood === 'alarm' && !document.hidden) navigator.vibrate?.(60)
          this.mood = mood
          this.lastInput = this.time()
          this.resetIdle()
        }
        const c=this.context
        const status=mood==='alarm'?'alarm':!c.quiet && (c.notice || mood==='hinweis')?'notice':''
        const transition=this.cartoonStatus!==status
        episode(this,status,Date.now())
        if(!this.full || this.hasAttribute('preview') || this.hasAttribute('preview-idle'))this.intro=[]
        this.intro=this.intro.filter(s=>this.allowed(s))
        if(this.intro.length && this.current===this.intro[0] && !transition)return
        const airChanged=c.green!==previous.green && (!this.musicRound || this.current==='gruen')
        if(transition || airChanged || !this.full)this.resetPress?.()
        if(transition || airChanged){
          this.event=null
          this.remaining=0
        }
        if(c.melt && !previous.melt)this.meltAt=this.time()
        this.laughAt ??= this.time()+2700000+Math.random()*1800000
        this.schedulePoint()
        if (this.svg) this.svg.setAttribute('aria-label', this.getAttribute('label') || mood)
        if (previous.motionScore !== this.context.motionScore) this.applyExpression()
        const switchMedia=(mediaChanged || previous.notice!==this.context.notice) && !this.context.special && !this.event && !this.pressing &&
          (this.context.media || previous.media) && (this.current!=='zeigen')
        const idle=this.getAttribute('idle')
        const sleepChanged=mood==='nacht' && (idle!==this.sleepIdle || previous.night?.min!==this.context.night?.min ||
          previous.night?.max!==this.context.night?.max || previous.base!==this.context.base || previous.night?.began!==this.context.night?.began ||
          (this.current==='mond' && !this.context.night?.moon && !this.hasAttribute('preview')) || !this.allowed(this.current))
        this.sleepIdle=idle
        if(mediaChanged || previous.notice!==c.notice || this.animated!==this.full ||
           (this.current && this.allowed('tanzen')!==this.danceAllowed))this.scheduleDance()
        this.danceAllowed=this.allowed('tanzen')
        if (transition || this.intro.length || previous.soft!==c.soft || airChanged ||
            (Object.hasOwn(cartoons,this.current) && (!this.allowed(this.current) || (c.quiet && mood!=='alarm'))) ||
            sleepChanged || switchMedia || changeFest || dismissed || rigChanged || changed || this.animated !== this.full || !this.svg || (!this.full && !this.pressing)) {
          this.animated = this.full
          const inspect =
            this.opening && !this.context.window && mood === 'hinweis' && this.allowed('lupe')
          this.opening = false
          const next = this.full || this.context.special || this.context.chore
            ? this.trigger || (this.musicRound ? this.normalScene() : inspect ? 'lupe' : this.base)
            : (this.media.matches
                ? this.trigger ||
                  (mood === 'fein' && this.getAttribute('idle') !== 'off'
                    ? this.context.weather
                    : '')
                : null) || this.base
          this.remaining = next === 'lupe' && !this.trigger ? 2 : 0
          if (!transition && !changeFest && !this.context.special && this.svg && this.full && !this.paused && changed && mood!=='nacht' && this.drawnMood!=='nacht' && !this.rig && !this.dancer && mood !== 'alarm') {
            this.remaining = 0
            return
          }
          this.show(next, !changeFest || (choreChanged && mood==='fein' && !this.context.notice))
        }
      }
      advance() {
        if(this.intro?.length && !this.pressing){
          this.intro.shift()
          this.remaining=0
          this.resetIdle()
          return this.show(this.trigger || (this.musicRound?this.normalScene():this.base))
        }
        if(this.context.night && this.mood==='nacht')return
        if (this.context.chore || this.context.special || this.pressing || this.hasAttribute('preview') || this.hasAttribute('preview-idle')) return
        const now = this.time(),
          base = this.base,
          c = this.context
        if(this.trigger==='gruen')return this.current==='gruen'?undefined:this.show('gruen')
        if(this.musicRound){
          if(this.current==='tanzen')return this.finishDance()
          if(this.endFall || this.endThought || this.endWelcome)return
          this.event=null
          this.remaining=0
          this.dancesLeft=Math.random()<.5?2:3
          return this.show('tanzen')
        }
        const playful=this.mood==='fein' && !c.notice && !c.quiet
        const canGreet = this.mood === 'fein' || c.arrival
        if (this.event) {
          if (canGreet && this.allowed(this.current) && --this.remaining > 0) return
          this.event = null
          this.remaining = 0
        }
        while (this.queue.length) {
          const event = this.queue.shift()
          if (!canGreet || !this.allowed(event.scene)) continue
          if(event.scene==='willkommen' && playful && this.allowed('gummi'))this.queue.unshift({...event,scene:'gummi'})
          if(event.scene==='gummi' && !playful)continue
          this.event = event
          this.remaining = 3
          this.resetIdle()
          return this.show(event.scene)
        }
        let next = this.trigger
        if (
          !next &&
          this.mood === 'alarm' &&
          now - this.lastInput >= 60000 &&
          this.allowed('verstecken')
        )
          next = 'verstecken'
        if (next) {
          this.remaining = 0
          this.resetIdle()
        } else if (this.mood === 'hinweis' && c.window) {
          if (this.allowed('klopfen') && (now >= this.reminder || (c.overdue && !this.knocked))) {
            next = 'klopfen'
            this.knocked = c.overdue
            this.reminder = now + 30000
          } else next = base
        } else if (this.remaining > 0 && this.allowed(this.current) && --this.remaining > 0) return
        else if (this.current !== base) {
          if (!['zeigen','zerfliessen'].includes(this.current)) this.resetIdle()
          next = base
        } else if (this.mood === 'hinweis' && now >= this.reminder && this.allowed('zeigen')) {
          this.reminder = now + pointInterval
          next = 'zeigen'
        } else if(playful && c.melt && this.allowed('zerfliessen') && now>=this.meltAt){
          next='zerfliessen'
          this.meltAt=now+30000
        } else if (this.getAttribute('idle') !== 'off') {
          if (this.mood === 'nacht' && c.clear && now >= this.starAt && this.allowed('stern')) {
            next = 'stern'
            this.resetStar()
          } else if (now >= this.idleAt) {
            const musical = !c.media && c.life?.traits?.musical || 0
            const laugh=playful && this.allowed('lachanfall') && now+(c.joyful?900000:0)>=this.laughAt
            if(laugh)this.laughAt=now+2700000+Math.random()*1800000
            next = laugh?'lachanfall':musical && c.life.energy >= 30 && !c.weather && !c.coffee &&
              this.allowed('tanzen') && this.last !== 'tanzen' && Math.random() < musical / 250
              ? 'tanzen' : c.activity && this.allowed(c.activity) && this.last !== c.activity
              ? c.activity : randomScene(
              this.mood,
              {...c,wave:playful},
              this.last,
              (s) => s !== base && this.allowed(s),
              new Date().getHours(),
            )
            if (next) {
              if (next !== c.weather) this.last = next
              this.remaining = laugh?2:(next === 'kraftsport' ? 3 : 2) + Math.floor(Math.random() * 2)
            }
            this.resetIdle()
          }
        }
        if (
          next &&
          (next !== this.current ||
            this.drawnMood !== this.mood ||
            (next === 'fenster' && this.drawnRain !== c.rain))
        )
          this.show(next)
      }
      updateGreeting() {
        const text = this.nextElementSibling
        if (text?.tagName !== 'STRONG' || this.mood === 'alarm') return
        if (['willkommen','gummi'].includes(this.current) && this.event) {
          text.textContent = this.event.name ? 'Willkommen, ' + this.event.name : 'Willkommen'
          text.style.fontSize = 'min(15px,9cqw)'
          this.greeting = true
        } else if (this.greeting) {
          text.textContent = this.getAttribute('label')
          text.style.removeProperty('font-size')
          this.greeting = false
        }
      }
      show(scene, fadeScene = true, duration=0) {
        this.roundEnd=null
        this.nightDue=duration?this.time()+duration:0
        this.retiring?.remove()
        this.retiring = null
        this.dancer?.stop()
        this.dancer = null
        this.rig?.stop()
        this.rig = null
        const old = this.svg
        if (Object.hasOwn(occasions,scene)) this.dataset.fest = scene
        else delete this.dataset.fest
        this.current = scene
        this.drawnMood = this.mood
        this.drawnRain = this.context.rain
        this.updateGreeting()
        const template = document.createElement('template')
        template.innerHTML = Object.hasOwn(cartoons,scene)?cartoonFigure(scene,this.context.soft):figure(scene === 'zeigen' ? 'hinweis' : this.event || scene === 'tanzen' ? 'fein' : this.mood, scene, this.drawnRain, this.context)
        this.svg = template.content.firstElementChild
        this.shadowRoot.append(this.svg)
        if (!this.svg.matches('.nsArt') && (this.full ? this.svg.getAnimations({ subtree: true }).length : this.hasAttribute('squish')))
          this.svg = composite(this.svg)
        if (this.full && Object.hasOwn(listening, scene) && this.svg.classList.contains('stage'))
          this.svg.dataset.listen = this.hasAttribute('preview') && this.context.reaction || 'listen'
        if (scene === 'tanzen' && this.full) {
          this.svg.classList.add('studio-dance')
          this.dancer = dancePlayer(this)
        }
        if (this.full && this.context.life && scene === 'huepfen' && this.mood === 'fein' &&
            this.svg.classList.contains('stage') && !this.hasAttribute('preview')) {
          this.svg.classList.add('alive')
          this.rig = animateIdle(this)
        }
        this.svg.classList.toggle('wind-ready',this.full)
        this.applyExpression()
        this.svg.setAttribute('aria-label', this.getAttribute('label') || this.mood)
        if (old) {
          old.setAttribute('aria-hidden', 'true')
          if (fadeScene && this.full && !this.paused) {
            const fadeMs=[old,this.svg].some(node=>node.matches('.spuelen,.waschen'))?600:200
            this.retiring = old
            this.svg.animate([{ opacity: 0 }, { opacity: 1 }], fadeMs)
            const fade = old.animate([{ opacity: 1 }, { opacity: 0 }], fadeMs)
            fade.onfinish = () => {
              old.remove()
              if (this.retiring === old) this.retiring = null
            }
          } else old.remove()
        }
        this.pause()
      }
    },
  )
}
