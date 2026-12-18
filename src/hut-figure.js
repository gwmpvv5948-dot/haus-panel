import { composite } from './hut-layers.js'
import { figure, standard, scenes } from './hut-scenes.js'
import { style } from './hut-style.js'

// Only the main movement counts. Other animations have independent periods.
const cycle = {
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
        'mood',
        'scene',
        'label',
        'motion',
        'idle',
        'disabled-scenes',
        'freeze',
      ]
      constructor() {
        super()
        this.attachShadow({ mode: 'open' }).innerHTML = '<style>' + style + '</style>'
        this.media = matchMedia('(prefers-reduced-motion: reduce)')
        this.visibility = () => this.pause()
        this.update = () => this.render()
        this.interact = () => {
          this.lastInput = this.time()
          this.resetIdle()
          this.remaining = 0
        }
        this.shadowRoot.addEventListener('animationiteration', (e) => {
          if (
            !this.svg.contains(e.target) ||
            e.animationName !== cycle[this.current] ||
            this.paused
          )
            return
          if (this.current === 'lupe' && !e.target.classList.contains('glass')) return
          if (this.current === 'traeumen' && !e.target.dataset.first) return
          this.advance()
        })
      }
      connectedCallback() {
        const root = this.getRootNode()
        this.opening = !sessions.has(root) && !this.hasAttribute('preview')
        sessions.add(root)
        this.visible = false
        this.pausedAt = performance.now()
        this.offset = 0
        this.observer = new IntersectionObserver(([e]) => {
          this.visible = e.isIntersecting
          if (this.visible && this.full && this.svg?.localName === 'svg') this.show(this.current)
          this.pause()
        })
        this.observer.observe(this)
        this.events = new AbortController()
        const signal = this.events.signal
        document.addEventListener('visibilitychange', this.visibility, { signal })
        this.media.addEventListener('change', this.update, { signal })
        for (const name of ['pointerdown', 'keydown', 'wheel'])
          document.addEventListener(name, this.interact, { signal, capture: true, passive: true })
        this.mood = null
        this.render()
      }
      disconnectedCallback() {
        this.events?.abort()
        this.observer?.disconnect()
        this.bounce?.cancel()
      }
      attributeChangedCallback(name) {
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
        const paused = document.hidden || !this.visible || this.hasAttribute('freeze')
        if (paused && !this.paused) this.pausedAt = performance.now()
        if (!paused && this.paused) {
          this.offset += performance.now() - this.pausedAt
          this.pausedAt = null
        }
        for (const svg of [...this.shadowRoot.children].slice(1))
          for (const a of svg.getAnimations({ subtree: true }))
            if (paused) a.pause()
            else if (a.playState === 'paused' && !this.hasAttribute('freeze')) a.play()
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
      resetIdle() {
        this.idleAt = this.time() + idleDelay(this.mood, this.getAttribute('idle'))
      }
      get trigger() {
        const scene = this.getAttribute('scene')
        return scenes[this.mood].includes(scene) && this.allowed(scene) ? scene : null
      }
      render() {
        const mood = this.getAttribute('mood')
        if (!Object.hasOwn(standard, mood)) return
        this.disabled = (this.getAttribute('disabled-scenes') || '').split(' ')
        const changed = this.mood !== mood
        if (changed) {
          if (this.mood && mood === 'alarm' && !document.hidden) navigator.vibrate?.(60)
          this.mood = mood
          this.lastInput = this.time()
          this.reminder = this.time() + 30000
          this.resetIdle()
        }
        if (this.svg) this.svg.setAttribute('aria-label', this.getAttribute('label') || mood)
        if (changed || this.animated !== this.full || !this.svg) {
          this.animated = this.full
          const inspect = this.opening && mood === 'hinweis' && this.allowed('lupe')
          this.opening = false
          const next = this.full
            ? this.trigger || (inspect ? 'lupe' : standard[mood])
            : standard[mood]
          this.remaining = next === 'lupe' && !this.trigger ? 2 : 0
          if (this.svg && this.full && !this.paused && changed) {
            this.remaining = 0
            return
          }
          this.show(next)
        }
      }
      advance() {
        if (this.hasAttribute('preview')) return
        const now = this.time(),
          base = standard[this.mood]
        let next = this.trigger
        if (this.mood === 'alarm' && now - this.lastInput >= 60000 && this.allowed('verstecken'))
          next = 'verstecken'
        if (next) {
          this.remaining = 0
          this.resetIdle()
        } else if (this.remaining > 0 && this.allowed(this.current) && --this.remaining > 0) return
        else if (this.current !== base) {
          this.resetIdle()
          next = base
        } else if (this.mood === 'hinweis' && now >= this.reminder && this.allowed('zeigen')) {
          this.reminder += 30000
          next = 'zeigen'
        } else if (now >= this.idleAt && this.getAttribute('idle') !== 'off') {
          const choices =
            this.mood === 'fein'
              ? ['pfeifen', 'rauchringe', 'kraftsport']
              : this.mood === 'nacht'
                ? ['traeumen', 'saegen', ...(new Date().getHours() >= 2 ? ['sabbern'] : [])]
                : []
          const available = choices.filter((s) => this.allowed(s) && s !== this.last)
          next = available[Math.floor(Math.random() * available.length)]
          if (next) {
            this.last = next
            this.remaining = (next === 'kraftsport' ? 3 : 2) + Math.floor(Math.random() * 2)
          }
          this.resetIdle()
        }
        if (next && next !== this.current) this.show(next)
      }
      show(scene) {
        const old = this.svg
        this.current = scene
        const template = document.createElement('template')
        template.innerHTML = figure(this.mood, scene)
        this.svg = template.content.firstElementChild
        this.shadowRoot.append(this.svg)
        if (this.full && this.svg.getAnimations({ subtree: true }).length)
          this.svg = composite(this.svg)
        this.svg.setAttribute('aria-label', this.getAttribute('label') || this.mood)
        if (old) {
          old.setAttribute('aria-hidden', 'true')
          if (this.full && !this.paused) {
            this.svg.animate([{ opacity: 0 }, { opacity: 1 }], 200)
            const fade = old.animate([{ opacity: 1 }, { opacity: 0 }], 200)
            fade.onfinish = () => old.remove()
          } else old.remove()
        }
        this.pause()
      }
    },
  )
}
