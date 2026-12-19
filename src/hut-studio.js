import { dances, playDance } from './hut-dances.js'
import { figure } from './hut-scenes.js'
import { mountRig } from './hut-rig.js'
import { controls, gestures, neutral, maxFrames, parseMotion, playMotion } from './hut-motion.js'

const storageKey = 'haus:huettchen:studio:1'
const tabs = { eyes: 'Augen', face: 'Mund', arms: 'Arme', body: 'Körper', sequence: 'Ablauf' }
const style = `
:host{display:block;min-height:0;flex:1;overflow:auto;overscroll-behavior:contain;color:white;padding:0 16px 22px}
*{box-sizing:border-box}
button,select,input{font:inherit;color:inherit;min-width:0}
button,select{border:1px solid #fff2;background:#ffffff0e;border-radius:13px;font-size:14px;padding:8px 10px;min-height:42px}
button{cursor:pointer}
button:disabled{opacity:.42}
button:active{background:#ffffff30}
button:focus-visible,select:focus-visible,input:focus-visible{outline:2px solid #9bf7d9}
select{color-scheme:dark;flex:1}
section{position:sticky;top:0;z-index:2;border-radius:21px;padding:9px 12px;background:radial-gradient(ellipse at 23% 60%,#435074,#323250 63%,#393255);display:flex;align-items:center;gap:12px}
section>div{flex:1;min-width:0;display:grid;gap:7px}
section svg,section haus-huettchen{width:42%;max-height:154px;overflow:visible}
section [hidden]{display:none}
section small{font-size:12px;color:#cef7e9;line-height:1.3}
nav,.row{display:flex;gap:5px;margin:10px 0}
nav button,.row button{flex:1;padding-inline:4px}
nav button{font-size:13px;border-color:transparent}
[aria-pressed=true],.accent{color:#acffe6;background:#55eaca23;border-color:#96ebd44d}
label{display:grid;grid-template-columns:115px 1fr 40px;gap:6px;align-items:center;font-size:14px;min-height:39px}
input{width:100%;margin:0;accent-color:#86e6cc;height:32px}
output{text-align:right;font-variant-numeric:tabular-nums;color:#c4f7ed}
p{font-size:13px;line-height:1.45;color:#e3ddf2}
.moves{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
.moves button{padding:6px 2px;min-height:44px;font-size:13px}
.moves button:last-child{grid-column:1/-1}
.row.views button{font-size:13px}
.moves-title{margin:12px 0 7px;font-size:13px;color:#cef7e9}
.track{display:flex;gap:6px;flex-wrap:wrap}
.track button{min-width:44px}
@media(max-width:365px){:host{padding-inline:10px}nav button{font-size:11px}label{grid-template-columns:98px 1fr 37px;font-size:13px}}
`

export function registerStudio() {
  if (customElements.get('hut-studio')) return
  customElements.define(
    'hut-studio',
    class extends HTMLElement {
      constructor() {
        super()
        this.pose = { ...neutral }
        this.frames = []
        this.danceScore = 7
        this.ms = 550
        this.tab = 'eyes'
        this.attachShadow({ mode: 'open' }).innerHTML = `<style>${style}</style>
      <section>${figure('fein', 'huepfen')}<div>
      <small role="status">Originalpose</small>
      <select aria-label="Geste auswählen">${Object.keys(gestures)
        .map((k) => `<option>${k}</option>`)
        .join('')}</select>
      <button data-do="demo" class="accent">Geste ansehen</button>
      <button data-do="auto">Alltag ansehen</button></div></section>
      <div class="row views" role="group" aria-label="Ansicht">
        <button data-view="auto" aria-pressed="true">Auto</button>
        <button data-view="front" aria-pressed="false">Vorne</button>
        <button data-view="side" aria-pressed="false">Seite</button>
        <button data-view="back" aria-pressed="false">Hinten</button>
      </div>
      <div class="moves-title">Tänze · Antippen für Vorschau</div>
      <div class="moves">${Object.keys(dances).map(name=>`<button data-do="dance" data-move="${name}" aria-pressed="false">${name}</button>`).join('')}</div>
      <div class="row" role="group" aria-label="Tanzlaune">
        <button data-score="3" aria-pressed="false">Mürrisch</button>
        <button data-score="7" aria-pressed="true">Fröhlich</button>
        <button data-score="10" aria-pressed="false">Glücklich</button>
      </div>
      <nav>${Object.entries(tabs)
        .map(([k, v]) => `<button data-tab="${k}">${v}</button>`)
        .join('')}</nav>
      <div class="editor"></div>
      <div class="row"><button data-do="reset">Originalpose</button><button class="accent" data-do="add">+ Pose merken</button></div>
      <div class="row"><button data-do="save">Lokal sichern</button><button data-do="load">Laden</button></div>
      <p>„Lokal sichern“ speichert die aktuelle Pose und einen Ablauf auf diesem Gerät. Die Vorschau verändert den Puls nicht.</p>`
        this.$ = (selector) => this.shadowRoot.querySelector(selector)
        this.draw = mountRig(this.shadowRoot)
        this.shadowRoot.addEventListener('input', (e) => {
          const el = e.target
          if (!el.name) return
          this.stop()
          if (el.name === 'ms') this.ms = +el.value
          else this.pose[el.name] = +el.value
          el.nextElementSibling.textContent = el.value
          this.draw(this.pose)
          this.status('Eigene Pose')
        })
        this.shadowRoot.addEventListener('click', (e) => {
          const { tab, do: action, index } = e.target.dataset
          if (e.target.matches('.views button')) {
            if(this.live) this.stop()
            const view=e.target.dataset.view
            this.draw.view=view==='auto'?null:view
            for(const b of this.shadowRoot.querySelectorAll('.views button'))
              b.setAttribute('aria-pressed',String(b===e.target))
            if(!this.cancel) this.draw(this.pose)
            return
          }
          if (e.target.dataset.score) {
            this.danceScore=Number(e.target.dataset.score)
            for(const b of this.shadowRoot.querySelectorAll('[data-score]'))
              b.setAttribute('aria-pressed',String(b===e.target))
            if(!this.$('.moves [aria-pressed=true]'))
              this.$('[data-move="'+(this.lastDance || 'Disco')+'"]').click()
            return
          }
          if (!tab && !action && index === undefined) return
          const active = !!this.live
          this.stop()
          if (action === 'auto' && !active) return this.previewIdle()
          if (tab) this.tab = tab
          if (index !== undefined) {
            this.pose = { ...this.frames[index].pose }
            this.ms = this.frames[index].ms
            this.status('Pose ' + (+index + 1))
          }
          if (action === 'dance') {
            const name=e.target.dataset.move
            e.target.setAttribute('aria-pressed','true')
            this.lastDance=name
            this.cancel=playDance(this.draw,name,()=>this.danceScore,()=>{
              this.cancel=null
              this.draw(this.pose)
              this.resetDance()
              this.status('Vorschau beendet')
            })
            this.status('♫ ' + name)
            return
          }
          if (action === 'demo') return this.play(gestures[this.$('select').value])
          if (action === 'play') return this.play(this.frames)
          if (action === 'reset') {
            this.pose = { ...neutral }
            this.status('Originalpose')
          }
          if (action === 'add' && this.frames.length < maxFrames) {
            this.frames.push({ ms: this.ms, pose: { ...this.pose } })
            this.status('Pose ' + this.frames.length + ' hinzugefügt')
          }
          if (action === 'undo') {
            this.frames.pop()
            this.status('Letzte Pose entfernt')
          }
          if (action === 'save') {
            try {
              localStorage.setItem(
                storageKey,
                JSON.stringify({ pose: this.pose, frames: this.frames }),
              )
              this.status('Lokal gesichert')
            } catch {
              this.status('Speichern nicht möglich')
            }
          }
          if (action === 'load') {
            try {
              const saved = JSON.parse(localStorage.getItem(storageKey))
              const pose = parseMotion({ frames: [{ ms: 500, pose: saved.pose }] })[0].pose
              this.frames = saved.frames.length ? parseMotion({ frames: saved.frames }) : []
              this.pose = pose
              this.status('Geladen')
            } catch {
              this.status('Keine gültige Sicherung')
            }
          }
          this.render()
        })
        this.render()
      }
      status(text) {
        this.$('small').textContent = text
      }
      previewIdle() {
        const el = document.createElement('haus-huettchen')
        const life = JSON.parse(this.getAttribute('life'))
        el.setAttribute('context', JSON.stringify({ life }))
        el.setAttribute('mood', 'fein')
        el.setAttribute('idle', 'normal')
        el.setAttribute('preview-idle', '')
        el.setAttribute('label', 'Autonome Vorschau')
        this.$('section svg').setAttribute('hidden', '')
        this.$('section').prepend(el)
        this.live = el
        this.$('[data-do=auto]').textContent = 'Alltag beenden'
        this.status('Alltag · ' + life.mood)
      }
      resetDance(){
        this.$('.moves [aria-pressed=true]')?.setAttribute('aria-pressed','false')
      }
      stop() {
        this.resetDance()
        if (this.live) {
          this.live.remove()
          this.live = null
          this.$('section svg').removeAttribute('hidden')
          this.$('[data-do=auto]').textContent = 'Alltag ansehen'
          this.status('Eigene Pose')
        }
        if (!this.cancel) return
        this.cancel()
        this.cancel = null
        this.draw(this.pose)
        this.status('Angehalten')
      }
      disconnectedCallback() {
        this.stop()
      }
      play(frames) {
        this.status('Vorschau läuft')
        this.cancel = playMotion(this.draw, { frames }, neutral, () => {
          this.cancel = null
          this.draw(this.pose)
          this.resetDance()
          this.status('Vorschau beendet')
        })
      }
      render() {
        this.draw(this.pose)
        for (const b of this.shadowRoot.querySelectorAll('[data-tab]'))
          b.setAttribute('aria-pressed', String(b.dataset.tab === this.tab))
        this.$('[data-do=add]').disabled = this.frames.length >= maxFrames
        const range = (k, title, min, max, value, step = 1) =>
          `<label>${title}<input type="range" name="${k}" aria-label="${title}" min="${min}" max="${max}" step="${step}" value="${value}"><output>${value}</output></label>`
        this.$('.editor').innerHTML =
          this.tab === 'sequence'
            ? `${range('ms', 'Dauer (ms)', 80, 3000, this.ms, 10)}
        <p>${this.frames.length} von ${maxFrames} Posen · Dauer vor dem Hinzufügen wählen. Tippe auf eine Nummer, um die Pose zu laden.</p>
        <div class="track">${this.frames.map((f, i) => `<button data-index="${i}" aria-label="Pose ${i + 1}, ${f.ms} Millisekunden">${i + 1}</button>`).join('')}</div>
        <div class="row"><button data-do="undo" ${this.frames.length ? '' : 'disabled'}>Letzte entfernen</button>
        <button data-do="play" class="accent" ${this.frames.length ? '' : 'disabled'}>Abspielen</button></div>`
            : Object.entries(controls[this.tab])
                .map(([k, [title, min, max]]) => range(k, title, min, max, this.pose[k]))
                .join('') +
              (this.tab === 'arms'
                ? '<p>Hebe zuerst einen Arm an. Bei 0 bleibt der Arm hinter dem Haus verborgen.</p>'
                : '')
      }
    },
  )
}
