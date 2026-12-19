import { temper } from './hut-temper.js'
import { aiRequest, aiReaction, taskId } from './hut-ai.js'
import { figure } from './hut-scenes.js'
import { mountRig } from './hut-rig.js'
import { playMotion, neutral } from './hut-motion.js'

const style = `
:host{display:flex;flex-direction:column;min-height:0;flex:1;padding:0 16px max(16px,env(safe-area-inset-bottom));gap:10px;overflow:auto}
*{box-sizing:border-box}
section{display:flex;align-items:center;background:linear-gradient(115deg,#89d7ff21,#9976f52b);border-radius:24px;padding:8px 13px;gap:14px}
svg{width:38%;max-height:142px;overflow:visible}
section div{display:grid;gap:6px;flex:1}
small{font-size:13px;line-height:1.4;color:#dad6ec}
.log{min-height:75px;overflow:auto;flex:1;display:flex;flex-direction:column;gap:10px}
p{align-self:flex-start;border-radius:17px 17px 17px 4px;background:#ffffff13;margin:0;padding:12px 15px;max-width:92%;font-size:16px;line-height:1.4;overflow-wrap:anywhere;white-space:pre-wrap}
p.me{align-self:flex-end;background:#78eace25;border-radius:17px 17px 4px 17px}
form,footer{display:flex;gap:7px}
input,button{font:inherit;color:white;border:1px solid #ffffff26;background:#15152959;border-radius:15px;min-height:45px;padding:9px 12px}
input{flex:1;min-width:0;font-size:16px}
input::placeholder{color:#ded9f3}
button{cursor:pointer;color:#abfbe1;background:#5ee8c919;font-size:14px}
footer button{flex:1}
button:disabled{opacity:.5;cursor:default}
`

export function registerChat() {
  if (customElements.get('hut-chat')) return
  customElements.define(
    'hut-chat',
    class extends HTMLElement {
      constructor() {
        super()
        this.attachShadow({ mode: 'open' }).innerHTML = `<style>${style}</style>
    <section>${figure('fein', 'huepfen')}<div><b>Hüttchen</b><small>Ollama · lokal</small><small role="status">Bereit</small></div></section>
    <div class="log" role="log"><p>Was möchtest du mich fragen?</p></div>
    <footer><button type="button">Ein Gedanke</button><button type="button" disabled>Geste wiederholen</button></footer>
    <form><input aria-label="Nachricht an Hüttchen" placeholder="Deine Nachricht …" maxlength="240" autocomplete="off" required><button>Senden</button></form>
    <small>Nur auf Anfrage. Hüttchen erhält deine Nachricht, den letzten Austausch und seine Stimmung. Keine Gerätesteuerung. Beim Schließen wird der Verlauf hier verworfen.</small>`
        this.$ = (s) => this.shadowRoot.querySelector(s)
        this.draw = mountRig(this.shadowRoot)
        this.input = this.$('input')
        this.status = this.$('[role=status]')
        this.$('form').onsubmit = (e) => {
          e.preventDefault()
          const message = this.input.value.trim()
          if (message) this.ask(message)
        }
        this.$('footer button').onclick = () => this.ask('')
        this.$('footer button:last-child').onclick = () => this.play()
      }
      disconnectedCallback() {
        this.cancel?.()
      }
      add(text, mine) {
        const log = this.$('.log')
        const p = document.createElement('p')
        p.textContent = text
        if (mine) p.className = 'me'
        log.append(p)
        while (log.children.length > 14) log.firstElementChild.remove()
        log.scrollTop = log.scrollHeight
      }
      play() {
        this.cancel?.()
        const { host } = this
        if (
          !this.reply ||
          host.m.hut.motion !== 'full' ||
          matchMedia('(prefers-reduced-motion: reduce)').matches
        )
          return
        this.cancel = playMotion(this.draw, { frames: this.reply.frames }, neutral)
      }
      async ask(message) {
        const { host } = this
        if (!host || host.m.S.demo || !this.isConnected) return
        if (host.hutThinking) {
          this.status.textContent = 'Eine Antwort steht noch aus.'
          return
        }
        if (!host.hass.states[taskId] || host.hass.states[taskId].state === 'unavailable') {
          this.status.textContent = 'Lokale KI-Aufgabe nicht verfügbar.'
          return
        }
        this.input.value = ''
        this.add(message || 'Was denkst du gerade?', true)
        this.status.textContent = 'Ich überlege …'
        this.$('form button').disabled = this.$('footer button').disabled = true
        host.hutThinking = true
        let timeout
        try {
          const result = await Promise.race([
            host.hass.callWS(aiRequest({...host.m.life, ...temper(host.m)}, message, this.previous)),
            new Promise((_, reject) => {
              timeout = setTimeout(() => reject(Error('timeout')), 60000)
            }),
          ])
          if (!this.isConnected) return
          const reply = aiReaction(result?.response?.data)
          if (message && reply.text.toLowerCase() === message.toLowerCase()) throw Error('echo')
          this.previous = JSON.stringify([message || 'Was denkst du gerade?', reply.text])
          this.reply = reply
          this.add(reply.text, false)
          this.status.textContent = reply.gesture + (message ? '' : ' · ausgewählter Gedanke')
          this.$('footer button:last-child').disabled =
            host.m.hut.motion !== 'full' || matchMedia('(prefers-reduced-motion: reduce)').matches
          this.play()
        } catch (error) {
          if (!this.isConnected) return
          this.status.textContent =
            error?.message === 'timeout' ? 'Zeitüberschreitung' : 'Keine passende Antwort'
          this.add(
            'Ollama konnte gerade keine gültige Antwort liefern. Bitte später erneut versuchen.',
            false,
          )
          if (!this.input.value) this.input.value = message
        } finally {
          clearTimeout(timeout)
          host.hutThinking = false
          this.$('form button').disabled = this.$('footer button').disabled = false
        }
      }
    },
  )
}
