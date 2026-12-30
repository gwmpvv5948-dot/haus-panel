import { loadEnergyDays } from './energy-history.js'
import { refreshLayout } from './light-layout.js'
import { pvView } from './pv.js'
import {loadRooms,authFailure,startGate} from './startup.js'
import {openSofa,showSofa,lookupSofa,updateSofa} from './sofabaton.js'
import { loadQueueArt } from './queue-order.js'
import { startThoughts, previewThought, replyThought, thoughtStyle } from './hut-thoughts.js'
import { reportCards } from './hut-attention.js'
import { hearts, touchHut } from './hut-temper.js'
import { bookStyle } from './hut-journal.js'
import { registerStudio } from './hut-studio.js'
import { albumAction } from './album-flip.js'
import { trial, updateTrial } from './hut-test.js'
import { syncLife, lifeStyle, trialStyle } from './hut-life.js'
import { eventScene } from './hut-context.js'
import { nextBoundary } from './hut-occasions.js'
import { registerHut } from './hut-figure.js'
import { observeMachines, choreTimer } from './hut-appliances.js'
import { hutStyle, initHut, tapHut, saveHut } from './huettchen.js'
import { filterMusic, libraryAction } from './music-library.js'
import { splash, auroraStyle, startSplash } from './aurora.js'
import fleetStyle from './fleet-style.js'
import {carContacts,carLids,carSoc,demoFleet} from './fleet.js'
import {bindCar,carAction} from './fleet-actions.js'
import areasStyle from './areas-style.js'
import securityStyle from './security-style.js'
import { bindSecurity, openSecurity, securityAction, securityHistory, demoSecurity } from './security.js'
import lightStyle from './light-style.js'
import { bindLights, openLights, lightAction, lightNotice } from './light-sheet.js'
import mediaStyle from './media-style.js'
import { bindPlayer, mediaAction, openPlayer, syncMedia, setVolumes } from './media-actions.js'
import { group, levels } from './media.js'
import ventStyle from './vent-style.js'
import { syncVent, bindVent, ventAction, trend } from './ventilation.js'
import { changeRoomTarget, heatingStyle, monitorValves } from './heating.js'
import { acAction, bindAC } from './ac-sheet.js'
import { acHistory } from './ac-history.js'
import { syncAC } from './ac.js'
import acStyle from './ac-style.js'
import airStyle from './air-style.js'
import { airAction } from './air-view.js'
import { loadAir } from './air-history.js'
import { bindAir } from './air-gestures.js'
import { cancelVolume, slideVolume } from './volume.js'
import { fetchForecast } from './forecast.js'
import { childHass } from './child-access.js'
import { firstRoom, radio } from './household.js'
import { loadGateHistory, mqttGate } from './gate-history.js'
import { gateDirect, gateCheck, gateBackup, gateCommand, confirmGate, gateView } from './garage.js'
import { sceneIcon } from './ui.js'
import { resolveNotice, recordWater, waterHistory } from './attention.js'
import { chooseMode } from './home-status.js'
import { editRoutine, runRoutine } from './routines.js'
import { bindViewport } from './viewport.js'
import { updateReports } from './power.js'
import { alarmMonitor } from './alarms.js'
import C from './config.js'
import { model } from './model.js'
import { discover, observe, loadPlan } from './discovery.js'
import { demo, demoAlert } from './demo.js'
import { actions } from './actions.js'
import { bindGestures, bindAcknowledgement } from './gestures.js'
import styles from './styles.js'
import { icon, btn } from './ui.js'
import { pulseView } from './screens/puls.js'
import { roomView, fitRoom } from './screens/raeume.js'
import { energyView, statistics } from './screens/energie.js'
import { floorPlan } from './screens/grundriss.js'
import { details } from './details.js'
import { render } from './render.js'
import { english } from './english.js'

registerHut()
registerStudio()

export class HausPanel extends HTMLElement {
  constructor() {
    super()
    this.attachShadow({ mode: 'open' }).innerHTML = `<style>${styles}${acStyle}${ventStyle}${heatingStyle}${airStyle}${mediaStyle}${lightStyle}${securityStyle}${areasStyle}${fleetStyle}${auroraStyle}${hutStyle}${lifeStyle}${bookStyle}${trialStyle}${thoughtStyle}</style><div class="app boot">
      <div class="sky"><i></i><i></i><i></i></div>${splash}
      <div class="banner glass pill">Keine Verbindung</div>
      <main></main><div class="dock"></div><div class="scenes"></div>
      <dialog class="glass" aria-labelledby="heading"></dialog><div class="toast" role="status"></div>
    </div>`
    this.$ = (s) => this.shadowRoot.querySelector(s)
    this.app = this.$('.app')
    this.options = {}
    this.path = ''
    this.generation = 0
  }
  set panel(value) {
    this._panel = value
    const config = value?.config || {}
    if (!this.hasConfig || JSON.stringify(config) !== JSON.stringify(this.options)) {
      this.options = config
      this.hasConfig = true
      this.init()
    }
  }
  get panel() {
    return this._panel
  }
  set narrow(flag) {
    this.app.classList.toggle('narrow', !!flag)
    this._narrow = flag
    this.resize()
  }
  get narrow() {
    return this._narrow
  }
  set route(value) {
    this._route = value
    const path = value?.path || ''
    if (path === this.path && this.keepPlayerOpen) return
    this.path = path
    this.routePage()
  }
  get route() {
    return this._route
  }
  set hass(value) {
    const old = this._hass
    this._hass = value
    this.quickGate?.refresh()
    updateSofa(this,value)
    if (!value) return
    if (!old || old.user?.id !== value.user?.id || old.connection !== value.connection) {
      this.init()
      return
    }
    if (!this.m && !old.connected && value.connected) {
      this.init()
      return
    }
    if (this.startProfile && !this.quickGate && !this.m)
      this.quickGate = startGate(this,this.startProfile)
    if (this.m) {
      this.sync()
      if (old.panels?.['sofabaton-x'] !== value.panels?.['sofabaton-x'] ||
          !!old.services?.sofabaton_x1s !== !!value.services?.sofabaton_x1s) this.queue()
      if (!old.connected && value.connected) lookupSofa(this)
    }
  }
  get hass() {
    return childHass(this._hass, this.m?.C.child)
  }
  connectedCallback() {
    // HA can set properties before WebKit upgrades the custom element.
    for (const key of ['panel','narrow','route','hass']) {
      if (!Object.hasOwn(this,key)) continue
      const value = this[key]
      delete this[key]
      this[key] = value
    }
    this.boot = startSplash(this)
    this.abort = new AbortController()
    const { signal } = this.abort
    this.shadowRoot.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && event.target.matches('.sp-key') && !event.isComposing) {
        event.preventDefault()
        this.action('ml:spotify:key')
        return
      }
      if (event.key === 'Enter' && event.target.matches('.ml-filter')) event.target.blur()
      if (event.key === 'Enter' && event.target.matches('.ml-input') && !event.isComposing) {
        event.preventDefault()
        event.target.blur()
        this.action('ml:search')
      }
      if (event.key === 'Tab') this.app.classList.add('keyboard-nav')
    }, { capture: true, signal })
    this.shadowRoot.addEventListener('pointerdown', () => this.app.classList.remove('keyboard-nav'),
      { capture: true, signal })
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && this.m) { this.m.visited = false; if(this.m.life?.shared) syncLife(this); this.queue() }
    }, { signal })
    this.shadowRoot.addEventListener('hut-stroking', e => {
      if (e.target.full && !(this.m.temperState?.upset > Date.now())) hearts(e.target)
    }, { signal })
    this.shadowRoot.addEventListener('hut-pet', e => this.action(e.detail?.action || 'hutPet',e.detail?.gesture), { signal })
    startThoughts(this,signal)
    bindCar(this,signal)
    bindSecurity(this,signal)
    bindLights(this, signal)
    bindPlayer(this, signal)
    bindAC(this, signal)
    bindVent(this, signal)
    bindViewport(this, signal)
    bindGestures(this.shadowRoot, this, signal)
    bindAcknowledgement(this.shadowRoot, this, signal)
    this.shadowRoot.addEventListener(
      'click',
      (e) => {
        const heat = e.target.closest('.heat-grid button:not([data-action])')
        if (heat) return changeRoomTarget(this, heat)
        const el = e.target.closest('[data-action]')
        if (el) this.action(el.dataset.action)
        else if (e.target.closest('[data-id]') && e.detail === 0)
          this.tap(e.target.closest('[data-id]').dataset.id)
        else if (e.target === this.$('dialog')) this.close()
      },
      { signal },
    )
    this.shadowRoot.addEventListener('input', (e) => {
      if (e.target.matches('.ml-filter')) return filterMusic(this,e.target.value)
      if (e.target.matches('.sp-key') && e.inputType === 'insertFromPaste') {
        this.action('ml:spotify:key')
        return
      }
      if (e.target.matches('input[data-trial]')) updateTrial(this, e.target.dataset.trial, e.target.value)
      if (e.target.matches('[data-volume]')) slideVolume(this, e.target, false)
    }, { signal })
    this.shadowRoot.addEventListener(
      'change',
      (e) => {
        if (e.target.matches('select[data-trial]')) updateTrial(this, e.target.dataset.trial, e.target.value)
        if (e.target.matches('[data-volume]')) slideVolume(this, e.target, true)
        if (e.target.matches('[data-kelvin]')) this.color({ color_temp_kelvin: +e.target.value })
        if (e.target.matches('[data-hue]')) this.color({ hs_color: [+e.target.value, 100] })
      },
      { signal },
    )
    bindAir(this, signal)
    this.$('dialog').addEventListener('cancel', () => this.close(), { signal })
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(this)
    document.addEventListener(
      'visibilitychange',
      () => {
        this.app.classList.toggle('paused', document.hidden)
        if (!document.hidden) {
          this.sync()
          loadGateHistory(this)
          this.refresh()
          this.queue()
        }
      },
      { signal },
    )
    const calendarTick = () => {
      clearTimeout(this.calendarTick)
      this.calendarTick = setTimeout(() => {
        if (!document.hidden) this.queue()
        calendarTick()
      }, nextBoundary(new Date()) + 25)
    }
    calendarTick()
    document.addEventListener('visibilitychange', calendarTick, {signal})
    this.energyClock = setInterval(() => {
      const state = this.m?.S
      if (document.hidden || state?.page !== 'puls') return
      state.energyStep = ((state.energyStep ?? 0) + 1) % 4
      this.queue()
    }, 5000)
    this.clock = setInterval(() => {
      if (!document.hidden) {
        syncLife(this)
        this.presence()
        loadGateHistory(this)
        if (this.m?.C.live?.entry) updateReports(this.hass, this.m.C.live).then(() => this.queue())
        this.queue()
      }
    }, 30000)
    this.recorder = setInterval(() => {
      if (!document.hidden) this.refresh()
    }, 300000)
    this.app.classList.toggle('paused', document.hidden)
    this.resize()
    this.init()
  }
  disconnectedCallback() {
    this.quickGate?.finish()
    this.quickGate = null
    this.startProfile = null
    this.sofa?.dismiss()
    this.boot?.stop()
    cancelVolume(this)
    this.generation++
    this.audio?.close()
    this.audio = null
    this.tones = false
    this.clearUndo()
    this.abort.abort()
    this.observer.disconnect()
    this.unsub?.()
    clearTimeout(this.applianceTick)
    clearTimeout(this.gateTick)
    this.ops?.dispose()
    this.alarms?.dispose()
    clearTimeout(this.calendarTick)
    clearInterval(this.energyClock)
    clearInterval(this.clock)
    clearInterval(this.recorder)
    clearTimeout(this.message)
    cancelAnimationFrame(this.frame)
    this.frame = 0
    this.app.classList.add('paused')
  }
  get keepPlayerOpen() {
    return this.detail?.[0] === 'media' && (this.m?.S.mpTab === 'mix' ||
      !!this.m?.C.players?.[this.detail[1]]?.start)
  }
  refreshRegistry() {
    // Sonos startup and regrouping can trigger registry events. Keep live states flowing
    // and defer the full panel rebuild until the player is closed.
    if (!this.keepPlayerOpen && !this.lightSheet?.editor) return this.init()
    if (this.deferredRegistry === this.generation) return
    const generation = this.deferredRegistry = this.generation
    this.$('dialog').addEventListener('close', () => {
      if (this.isConnected && this.generation === generation) this.init()
    }, { once: true, signal: this.abort.signal })
  }
  async init() {
    this.clearUndo()
    if (!this.isConnected || !this.hass || !this.hasConfig || !this.abort || this.abort.signal.aborted) return
    const generation = ++this.generation,
      o = this.options
    if (!this.quickGate?.canKeep()) {
      this.quickGate?.finish()
      this.quickGate = null
    }
    this.unsub?.()
    clearTimeout(this.applianceTick)
    clearTimeout(this.gateTick)
    this.ops?.dispose()
    this.alarms?.dispose()
    this.close()
    this.m = null
    if (!this.boot) this.boot = startSplash(this)
    if (this.hass.connected !== false) this.boot.loading()
    this.$('main').replaceChildren()
    this.$('main')._html = null
    this.$('.dock').hidden = true
    let config
    const current = () => generation === this.generation
    const onProfile = profile => {
      if (!current() || this.m || this.quickGate) return
      this.startProfile = profile
      this.quickGate = startGate(this,profile)
    }
    this.startProfile = null
    try {
      config = o.demo
        ? {
            ...C,
            rooms: structuredClone(C.rooms),
            ...demoSecurity(),
            demo: true,
            demoMode: o.demoMode,
            demoVent: o.demoVent,
            leistungsmodus: o.leistungsmodus,
            startbildschirm: o.startbildschirm || 'puls',
            ueberschuss_schwelle_w: o.ueberschuss_schwelle_w ?? 2000,
          }
        : await loadRooms(() => discover(this.hass, o, onProfile),current)
    } catch (error) {
      if (generation === this.generation) {
        const auth = authFailure(error)
        if (auth) {
          this.quickGate?.finish()
          this.quickGate = null
          this.startProfile = null
        }
        this.boot.fail(auth)
      }
      return
    }
    if (generation !== this.generation) return
    if (this.quickGate?.dragging) await this.quickGate.idle()
    if (generation !== this.generation) return
    const initial = this.quickGate?.finish(config)
    this.quickGate = null
    this.startProfile = null
    this.$('.dock').hidden = false
    const m = (this.m = model(config, initial))
    if (o.demo) { demo(m); demoFleet(m) }
    else this.unsub = observe(this.hass, () => this.refreshRegistry(), () => refreshLayout(this,openLights))
    if (!o.demo) lookupSofa(this)
    initHut(m, o.demo ? m.S.entities : this.hass.states)
    this.ops = actions(m, this)
    m.reportCards = cards => reportCards(this,cards)
    m.alarms = this.alarms = alarmMonitor(m, this)
    Object.assign(this, pulseView(m), roomView(m), energyView(m))
    this.app.classList.toggle('fast', !!config.leistungsmodus)
    for (const [key, value] of Object.entries(C.palette))
      if (typeof value === 'string') this.app.style.setProperty('--' + key, value)
    this.sync(true)
    syncLife(this)
    m.S.room = firstRoom(m.roomOrder, config.child?.own || m.S.first)
    this.routePage()
    // Paint Puls before starting nonessential history requests.
    requestAnimationFrame(() => setTimeout(() => {
      if (this.m !== m || !this.isConnected) return
      loadGateHistory(this)
      trend(this)
      waterHistory(this)
    }, 0))
    if (o.svg && !o.demo)
      loadPlan(o.svg, config.rooms)
        .then((plan) => {
          m.S.plan = plan
          this.queue()
        })
        .catch(() => this.toast('SVG konnte nicht geladen werden'))
  }
  sync(force = false) {
    if (!this.m || !this.isConnected || !this.hass) return
    const h = this.hass,
      { S, monitored } = this.m
    const online = S.demo || h.connected !== false
    const lang = h.language || 'de'
    let changed =
      force ||
      S.online !== online ||
      S.lang !== lang ||
      S.first !== h.user?.name?.split(' ')[0] ||
      S.number !== h.locale?.number_format
    const reconnect = !S.online && online
    const timeFormat = h.locale?.time_format
    if (timeFormat !== S.timeFormat) {
      changed = true
      S.timeFormat = timeFormat
    }
    S.gateUser = h.user?.id
    S.signedIn = !!h.user?.id
    S.online = online
    S.lang = lang
    S.first = h.user?.name?.split(' ')[0]
    S.number = h.locale?.number_format
    this.localize = lang.startsWith('de') ? null : english
    S.locale =
      {
        decimal_comma: 'de-DE',
        comma_decimal: 'en-US',
        space_comma: 'fr-FR',
        system: navigator.language,
      }[S.number] ||
      h.locale?.language ||
      lang
    S.dateLocale = h.locale?.language || lang
    if (!S.demo && online) {
      const filmNotice = h.states['script.wohnzimmer_beamer_hinweis']?.attributes.last_triggered
      if (filmNotice && filmNotice !== S.filmNotice && !this.m.C.child &&
          !reconnect && Date.now() - Date.parse(filmNotice) < 15000) {
        this.toast('Film · Beamerstatus unklar. Kein Startbefehl gesendet.')
      }
      S.filmNotice = filmNotice
      if (this.m.C.gate?.contact) {
        monitored.add(gateDirect)
        monitored.add(gateCheck)
        const backup = gateBackup(this.m.C.gate, h.states)
        if (backup) monitored.add(backup)
        const mqtt = mqttGate(this.m.C.gate, h.states)
        if (mqtt) {
          monitored.add(mqtt.contact)
          monitored.add(mqtt.uptime)
        }
      }
      if (this.m.C.child) {
        const own = this.m.C.rooms.find(r => r.id === this.m.C.child.own)
        if (own?.climate) monitorValves(monitored, h.states[own.climate])
      }
      for (const id of monitored) {
        const next = h.states[id]
        if (S.entities[id] === next) continue
        if(this.detail?.[0]==='security' && S.entities[id]?.state!==next?.state &&
          (this.m.contacts.includes(id)||this.m.C.locks.includes(id)||[this.m.C.gate?.contact,this.m.C.gate?.cover].includes(id))){
          clearTimeout(this.scRefresh)
          this.scRefresh=setTimeout(()=>{if(this.detail?.[0]==='security') securityHistory(this)},1500)
        }
        if (!reconnect && this.m.hut?.enabled && !document.hidden) {
          const event = eventScene(this.m.hut, id, S.entities[id], next)
          if (event) this.$('.hut haus-huettchen')?.enqueue(event)
        }
        S.entities[id] = next
        if (id === this.m.C.attention?.meter) recordWater(this.m, next)
        changed = true
        this.ops.ack(id, next)
      }
      this.presence()
    }
    for (const car of this.m.C.fleet || []) {
      carSoc(this.m, car)
      carLids(this.m, car)
      carContacts(this.m, car)
    }
    syncMedia(this)
    syncAC(this)
    syncVent(this)
    if (changed) gateView(this.m)
    if (changed || this.detail?.[0] === 'heat') this.queue()
    if (reconnect && !force) this.refresh()
  }
  presence() {
    if (!this.m) return
    const { C, S } = this.m,
      p = S.entities[C.person]
    if (!p || S.demo) return
    const recent = Date.now() - Date.parse(p.last_changed) < 600000
    if (!recent || S.dismissed === p.last_changed || ['unknown', 'unavailable'].includes(p.state))
      S.arrival = ''
    else if (p.state === 'home') S.arrival = 'welcome'
    else if (p.state === 'not_home' || S.location === 'home') S.arrival = 'leave'
    S.location = p.state
  }
  refresh() {
    trend(this)
    if (this.m) waterHistory(this)
    if (this.detail?.[0] === 'ac' && this.m) acHistory(this, this.m.C.ac[this.detail[1]])
    if (this.m && this.detail?.[0] === 'luft') loadAir(this)
    if (this.m?.S.page === 'energie') statistics(this.hass, this.m, () => this.queue())
  }
  resize() {
    if (this.m) this.queue()
    const wide = !this.narrow && this.clientWidth >= 900
    if (wide !== this.wide) {
      this.wide = wide
      this.app.classList.toggle('wide', wide)
      this.queue()
    }
  }
  routePage() {
    if (!this.m) return
    const { S, C, roomOrder } = this.m
    let [page, id] = this.path.split(/[?#]/)[0].split('/').filter(Boolean)
    if (!page) page = history.state?.hausPage || C.startbildschirm
    if (!['puls', 'raeume', 'energie', 'grundriss', 'luft', 'licht','auto'].includes(page)) page = 'puls'
    if (C.child && !['puls','raeume','energie'].includes(page)) page = 'puls'
    const previous = S.page
    const openAir = page === 'luft'
    const openLight = page === 'licht'
    const openCar = page === 'auto'
    if (openAir || openLight || openCar) page = 'puls'
    S.page = page
    if (page === 'energie' && previous !== page) statistics(this.hass,this.m,()=>this.queue())
    if (page === 'raeume') S.room = roomOrder.find((r) => r.id === id) || firstRoom(roomOrder, C.child?.own || S.first)
    if(openCar && this.detail?.[0]==='auto')return this.queue()
    this.close()
    if(openCar)this.show('auto')
    if (openLight) this.show('lights', id)
    if (openAir) airAction(this, 'luft')
    this.queue()
  }
  go(page, id) {
    const path = page === 'puls' ? '' : '/' + page + (id ? '/' + encodeURIComponent(id) : '')
    history.pushState(null, '', '/' + (this.options.url_path || 'haus') + path)
    if (!path) history.replaceState({ hausPage: 'puls' }, '')
    this.path = path
    this.routePage()
    window.dispatchEvent(new CustomEvent('location-changed'))
  }
  queue() {
    if (!this.frame && this.isConnected)
      this.frame = requestAnimationFrame(() => {
        this.frame = 0
        if (this.m && !this.dragging && !document.hidden) this.draw()
      })
  }
  draw() {
    const { S, C, esc } = this.m,
      p = S.page
    observeMachines(this)
    const gate = gateView(this.m)
    clearTimeout(this.applianceTick)
    clearTimeout(this.gateTick)
    if (gate?.iconMotion?.active || (gate?.moving && !gate.timeout)) this.gateTick = setTimeout(() => this.queue(), 250)
    else if (gate?.impulse?.refresh)
      this.gateTick = setTimeout(() => this.queue(), Math.max(1, gate.impulse.refresh - Date.now()))
    else if (gate?.checkExpires)
      this.gateTick = setTimeout(() => this.queue(), Math.max(1, gate.checkExpires - Date.now()))
    if (S.gateEnd) {
      this.haptic('success')
      S.gateEnd = false
    }
    const both = this.wide && ['raeume', 'puls'].includes(p)
    this.alarms.remind(this.alarms.list())
    this.app.dataset.page = p
    this.app.classList.toggle('lost', !S.online)
    this.$('.banner').textContent = this.localize ? 'Disconnected' : 'Keine Verbindung'
    const colors = C.palette[p] || C.palette.raeume
    colors.forEach((value, i) => this.app.style.setProperty('--sky' + i, value))
    const main = this.$('main')
    const key = (both ? 'both' : p) + (p === 'raeume' || both ? S.room?.id : '')
    const oldKey = main.dataset.key
    const content = both
      ? this.puls() + this.rooms()
      : p === 'puls'
        ? this.puls()
        : p === 'raeume'
          ? this.rooms()
          : p === 'energie'
            ? this.energy()
            : floorPlan(this.m)
    const oldAlert = main.querySelector('.gate-alert')
    if (
      oldAlert &&
      gate?.state === 'closed' &&
      oldKey === key &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      const copy = oldAlert.cloneNode(true),
        b = oldAlert.getBoundingClientRect(),
        a = this.app.getBoundingClientRect()
      copy.inert = true
      copy.classList.remove('gate-alert')
      Object.assign(copy.style, {
        position: 'absolute',
        top: b.top - a.top + 'px',
        left: b.left - a.left + 'px',
        width: b.width + 'px',
        pointerEvents: 'none',
        zIndex: 4,
      })
      this.app.append(copy)
      copy.animate(
        [
          { opacity: 1, transform: 'scale(1)' },
          { opacity: 0, transform: 'scale(.94)' },
        ],
        180,
      ).onfinish = () => copy.remove()
    }
    choreTimer(this)
    render(main, content, this.localize)
    if (p === 'energie') {
      const forecast = main.querySelector('[data-forecast]')
      if (forecast) render(forecast, pvView(this.m, new Date()), this.localize)
    }
    this.checkThoughts?.()
    main.querySelector('haus-huettchen')?.updateGreeting()
    fitRoom(this)
    if (oldKey !== key) {
      main.dataset.key = key
      const target = this.$('.room') || main
      const direction = p === 'raeume' ? this.roomDirection : 0
      this.roomDirection = 0
      if (!this.boot && !matchMedia('(prefers-reduced-motion: reduce)').matches)
        target.animate(
          [
            {
              opacity: 0.25,
              transform: direction ? 'translateX(' + direction * 32 + 'px) scale(.985)' : 'scale(.965)',
            },
            { opacity: 1, transform: 'none' },
          ],
          { duration: direction ? 185 : 300, easing: 'ease-out' },
        )
    }
    if (S.plan && p === 'grundriss')
      for (const el of main.querySelectorAll('g path')) {
        const b = el.getBBox(),
          t = el.nextElementSibling
        t.setAttribute('x', b.x + b.width / 2)
        t.setAttribute('y', b.y + b.height / 2)
        t.firstElementChild.setAttribute('x', b.x + b.width / 2)
      }
    render(
      this.$('.dock'),
      '<nav class="glass">' +
        ['puls', 'raeume', 'energie']
          .map((tab, i) =>
            btn(
              tab,
              icon(['house', 'rooms', 'bolt'][i]) + ['Puls', 'Räume', 'Energie'][i],
              '',
              tab === p || (p === 'grundriss' && i === 1) ? 'selected' : '',
            ),
          )
          .join('') +
        (!S.demo && showSofa(this.hass, C)
          ? btn('sofabaton', icon('tv') + 'TV', 'SofaBaton X', 'sofa-open')
          : '') +
        '</nav>' +
        (C.child ? '' : btn('scenes', icon('layers', 26), 'Szenen', 'glass sparkle')),
      this.localize,
    )
    if (this.boot && S.online) this.boot.ready(C.startCounts)
    if (this.detail && !this.lsDrag && !(this.detail[0] === 'media' && this.mpDrag)) {
      const dialog = this.$('dialog')
      const logOpen = dialog.querySelector('.gate-log')?.open
      if (this.detail[0] !== 'hutOptions') render(dialog, details(this, ...this.detail), this.localize)
      for (const el of dialog.querySelectorAll('[data-lsrange]')) el.value = el.defaultValue
      for (const el of dialog.querySelectorAll('[data-mp]')) if (!this.mpDrag) el.value = el.defaultValue
      if (S.mpTab === 'library' && S.library?.restoreScroll) {
        const list = dialog.querySelector('.ml-list')
        if (list) list.scrollTop = S.library.scroll
        S.library.restoreScroll = false
      }
      if (S.mpTab === 'queue' || S.library?.category === 'queue') loadQueueArt(this)
      const slider = dialog.querySelector('[data-volume]')
      if (slider && !this.volumeDrag) slider.value = slider.defaultValue
      const log = dialog.querySelector('.gate-log')
      if (log && logOpen) log.open = true
      if (this.undoButton && this.undoButton.parentElement !== dialog) dialog.append(this.undoButton)
    }
  }
  emit(type, detail) {
    if (this.m?.C.child && type === 'hass-more-info') return
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }))
  }
  beep(red) {
    if (!this.tones || !this.audio || document.hidden) return
    const a = this.audio,
      t = a.currentTime
    const tone = a.createOscillator(),
      gain = a.createGain()
    tone.frequency.value = red ? 780 : 540
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(0.085, t + 0.025)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.48)
    tone.connect(gain)
    gain.connect(a.destination)
    tone.start(t)
    tone.stop(t + 0.5)
  }
  haptic(kind) {
    this.emit('haptic', kind)
  }
  toast(text) {
    if (this.detail?.[0] === 'auto') {
      const m=this.m
      m.S.carNotice=text
      this.queue()
      clearTimeout(this.carMessage)
      this.carMessage=setTimeout(()=>{m.S.carNotice='';this.queue()},3500)
      return
    }
    if (this.detail?.[0] === 'lights' && this.lightSheet) return lightNotice(this, text)
    const el = this.$('.toast')
    el.textContent = this.localize ? english(text) : text
    clearTimeout(this.message)
    this.message = setTimeout(() => (el.textContent = ''), 3000)
  }
  shake() {
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      this.$('main').animate(
        [{ transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }],
        240,
      )
  }
  close() {
    if(this.detail?.[0]==='auto'){
      if(this.path.split(/[?#]/)[0].replace(/^\/|\/$/g,'')==='auto'){
        this.path=''
        history.replaceState({hausPage:'puls'},'', '/'+(this.options.url_path||'haus'))
      }
      this.$('dialog').replaceChildren()
      this.$('dialog')._html=null
    }
    this.resetLights?.()
    this.lightSheet = null
    cancelVolume(this)
    this.mpDrag = false
    this.pendingGate = null
    this.heating = null
    this.detail = null
    this.$('dialog').style.removeProperty('translate')
    this.$('dialog').close()
    if(this.m) this.checkThoughts?.()
    if (this.undoButton) this.app.append(this.undoButton)
    this.$('.scenes').replaceChildren()
    this.app.classList.remove('expanded')
  }
  show(key, id, roomPlayer = false) {
    if (this.m?.C.child && !(key === 'media' && this.m.C.child.speakers?.includes(id)) && !['heat','water','security','journal','hutLife','hutTest','hutStudio','hutOptions','weather','color','dial','fan','years','energyDays','roomClimate','luft'].includes(key)) return
    if(key==='auto')this.m.S.carTab=0
    if(key==='security') openSecurity(this)
    if (key === 'lights') { openLights(this, id); void refreshLayout(this,openLights) }
    if (key === 'media') {
      this.mpRoom = roomPlayer ? id : null
      openPlayer(this, id)
    }
    if (key === 'energyDays') void loadEnergyDays(this)
    if (key === 'luft') loadAir(this)
    if (key === 'water') this.m.S.waterDay = 13
    if (key === 'weather') fetchForecast(this)
    this.detail = [key, id]
    const dialog = this.$('dialog')
    render(dialog, details(this, key, id), this.localize)
    if (!dialog.open) dialog.showModal()
    if (key === 'media' && this.m.C.players?.[id]?.start && this.m.state(id) === 'idle' &&
        !this.m.S.speakerWake) void mediaAction(this, 'spotifyStart')
    this.checkThoughts?.()
  }
  shiftRoom(delta) {
    const { roomOrder: rooms, S } = this.m
    if (rooms.length > 1) this.roomDirection = delta
    if (rooms.length > 1)
      this.go('raeume', rooms[(rooms.indexOf(S.room) + delta + rooms.length) % rooms.length].id)
  }
  tap(id) {
    const k = this.m.kind(id)
    if (k === 'cover') return
    if (k === 'media_player') return this.action('roomPlayer:' + id)
    if (k === 'light' || this.m.lights.includes(id)) {
      if (!this.m.S.online || this.m.missing(id)) return this.toast('Nicht verfügbar')
      const on = this.m.state(id) === 'on',
        brightness = this.m.attr(id).brightness
      this.ops.toggle(id)
      const data = on && k === 'light' && brightness > 0 ? { brightness } : {}
      return this.offerUndo(id, on ? 'An → Aus' : 'Aus → An', () =>
        this.ops.act(id, on ? 'turn_on' : 'turn_off', data, on ? 'on' : 'off', data),
      )
    }
    this.ops.toggle(id)
  }
  clearUndo() {
    clearTimeout(this.undoTimer)
    this.undoButton?.remove()
    this.undoButton = null
  }
  changeLevel(id, before, n) {
    const { S, kind, formatLevel } = this.m
    if (!S.online) return this.toast('Keine Verbindung')
    if (kind(id) === 'media_player') {
      return setVolumes(this, levels(this.m, [id]), n)
    }
    const heat = kind(id) === 'climate'
    if (heat && this.heatOrigin?.id === id && performance.now() - this.heatOrigin.time < 600)
      before = this.heatOrigin.before
    this.heatOrigin = heat ? { id, before, time: performance.now() } : null
    const format = (v) => formatLevel(id, v)
    this.ops.setLevel(id, n)
    if (n === before) return this.clearUndo()
    this.offerUndo(id, format(before) + ' → ' + format(n), () => this.ops.setLevel(id, before))
  }
  offerUndo(id, label, restore) {
    this.clearUndo()
    const button = (this.undoButton = document.createElement('button'))
    button.className = 'undo'
    button.innerHTML = this.m.name(id) + ' ' + label + (this.localize ? ' · Undo' : ' · Rückgängig')
    button.onclick = () => {
      this.clearUndo()
      this.heatOrigin = null
      if (!this.m.missing(id)) restore()
    }
    const dialog = this.$('dialog')
    ;(dialog.open ? dialog : this.app).append(button)
    this.undoTimer = setTimeout(() => this.clearUndo(), 5000)
  }
  secure(id) {
    if (id.startsWith('routine-')) return runRoutine(this, id.slice(8))
    if (this.m.S.draft[id]) return
    if (id === 'leave' && this.m.S.securing) return
    this.ops.secure(id)
  }
  color(data) {
    this.ops.act(this.detail[1], 'turn_on', data, 'on', data)
  }
  wheel(el, e) {
    const b = el.getBoundingClientRect(),
      x = e.clientX - b.x - b.width / 2,
      y = e.clientY - b.y - b.height / 2
    this.color({
      hs_color: [
        ((Math.atan2(y, x) * 180) / Math.PI + 450) % 360,
        Math.min(100, (Math.hypot(x, y) * 200) / b.width),
      ],
    })
  }
  action(value, gesture) {
    if(this.m?.life?.shared && !this.m.S.demo && ['hutPet','hutPush','hutPress'].includes(value)){
      const action={hutPet:'pet',hutPress:'press',hutPush:'push'}[value]
      const interaction=action==='push' && gesture?.power<.32 && gesture.fromX==null?'nudge':action
      return syncLife(this,{interaction}).then(ok=>{
        if(ok) touchHut(this,action,gesture)
      })
    }
    if (value === 'sofabaton' && !this.m?.S.demo) return openSofa(this)
    if (value.startsWith('editRoutine:')) return editRoutine(this,value.split(':')[1])
    if (value === 'menu') {
      this.close()
      return this.emit('hass-toggle-menu')
    }
    if (!this.m) return
    const { S, C, name, esc, attr } = this.m
    if (C.child && value.startsWith('mp:') && !/^mp:(remove|move|play|prev|next|mute|repeat|shuffle|queue|moreQueue|back)(:|$)/.test(value)) return
    if (C.child && !/^(media|album|ml|mp):/.test(value) && value !== 'detail:hutLife' && !/^(?:heat|water|waterDay|security|sc:history|sc:event|puls|mute|raeume|energie|pvDay|years|energyDays|room|nextRoom|prevRoom|expandRoom|roomClimate|airMetric|airDays|luft|aqTab|aqRoom|aqMore|aqTable|aqCell|weather|close|color|dial|minus|plus|toggle|fanSheet|fan|hut|hutLife|hutPet|hutPress|hutPush|hutOptions|hutSave|trial|studio|studioBack|book|thought)(?:$|:)/.test(value)) return
    if (/^ac(?:Set|Reload|Resume|Step)?(?:$|:)/.test(value)) return acAction(this,value)
    if (value.startsWith('pvDay:')) { S.pvDate = value.slice(6); return this.queue() }
    if(value.startsWith('fc:'))return carAction(this,...value.split(':').slice(1))
    if(C.fleet?.length&&(value==='car'||value==='detail:car'||value.startsWith('car:'))){
      S.carIndex=Number(value.split(':')[1])||0
      return this.go('auto')
    }
    if(value.startsWith('sc:'))return securityAction(this,...value.split(':').slice(1))
    if (value.startsWith('ls:')) return lightAction(this, ...value.split(':').slice(1))
    if (value.startsWith('album:')) return albumAction(this, ...value.split(':').slice(1))
    if (value.startsWith('ml:')) return libraryAction(this, ...value.split(':').slice(1))
    if (value.startsWith('mp:')) return mediaAction(this, ...value.split(':').slice(1))
    const [key, id] = value.split(':')
    switch (key) {
      case 'thought': return id === 'reply' ? replyThought(this) : previewThought(this)
      case 'book':
        this.show('journal', id)
        if (!this.m.life.diary) return syncLife(this)
        return
      case 'studio': return this.show('hutStudio',this.detail?.[0]==='hutTest' ? this.detail[1] : null)
      case 'studioBack': return this.detail?.[1] ? this.show('hutTest',this.detail[1]) : this.show('hutLife')
      case 'trial':
        if (id === 'start') return this.show('hutTest', trial(this.m.life))
        return updateTrial(this, ['pet', 'reset'].includes(id) ? id : 'skip', id)
      case 'hutPush':
        touchHut(this,'push',gesture)
        if (this.m.life?.story_support) return syncLife(this,{shove:true})
        return
      case 'hutPress': return touchHut(this,'press')
      case 'hutPet': return touchHut(this,'pet') && syncLife(this, { pet: true })
      case 'hut': return tapHut(this)
      case 'hutSave': return saveHut(this)
      case 'waterDay':
        S.waterDay = +id
        return this.queue()
      case 'roomClimate':
      case 'luft':
      case 'aqTab':
      case 'aqRoom':
      case 'aqMore':
      case 'aqTable':
      case 'aqCell':
        return airAction(this,key,id)
      case 'gateStop':
        return gateCommand(this, 'stop')
      case 'gateConfirmAction':
        return confirmGate(this)
      case 'resolve':
        return resolveNotice(this, id)
      case 'setMode':
        return chooseMode(this, id)
      case 'mute':
        return this.alarms.command(id, false)
      case 'demoAlert':
        if (S.demo) {
          demoAlert(this.m, id)
          this.close()
          this.go('puls')
        }
        return
      case 'alarmTone':
        if (!this.audio) {
          try {
            this.audio = new AudioContext()
          } catch {
            return this.toast('Audio unavailable')
          }
        }
        this.audio.resume().catch(() => {})
        this.tones = !this.tones
        if (this.tones) this.beep(false)
        this.queue()
        return
      case 'puls':
      case 'energie':
        return this.go(key)
      case 'raeume':
        return this.go(key, firstRoom(this.m.roomOrder, C.child?.own || S.first)?.id)
      case 'nextRoom':
        return this.shiftRoom(1)
      case 'prevRoom':
        return this.shiftRoom(-1)
      case 'radioStart':
        return radio(this, true)
      case 'radio':
        return radio(this)
      case 'roomPlayer':
        return this.show('media', id, true)
      case 'media':
        return this.show('media', group(this.m,id)[0])
      case 'nextTrack':
      case 'prevTrack':
        return this.ops.act(id, key === 'nextTrack' ? 'media_next_track' : 'media_previous_track')
      case 'room':
        return this.go('raeume', id)
      case 'expandRoom':
        S.expandedRoom = S.expandedRoom === S.room.id ? null : S.room.id
        return this.queue()
      case 'fanSheet':
        return this.show('fan', id)
      case 'minus':
      case 'plus': {
        const a = attr(id),
          before = this.m.level(id)
        const n = this.m.clamp(
          before + (key === 'plus' ? 0.5 : -0.5),
          a.min_temp ?? 16,
          a.max_temp ?? 28,
        )
        if (n !== before && !this.m.missing(id)) this.changeLevel(id, before, n)
        return
      }
      case 'plan':
        return this.go('grundriss')
      case 'toggle':
        return this.ops.toggle(id)
      case 'info':
        this.close()
        return S.demo ? this.show('info', id) : this.emit('hass-more-info', { entityId: id })
      case 'close':
        return this.close()
      case 'scenes': {
        if (this.app.classList.contains('expanded')) return this.close()
        this.haptic('light')
        this.app.classList.add('expanded')
        const items = Object.entries(C.scenes)
        this.$('.scenes').innerHTML =
          btn('close', '', 'Schließen', 'shade') +
          '<aside>' +
          items
            .map(
              ([label, entity], i) =>
                '<button class="glass tint pill" data-action="scene:' +
                i +
                '" style="--c:' +
                C.palette.scenes[i % 4] +
                ';animation-delay:' +
                (items.length - i - 1) * 40 +
                'ms">' +
                '<span aria-hidden="true">' +
                sceneIcon(label + ' ' + entity + ' ' + name(entity)) +
                '</span> ' +
                (S.demo ? (this.localize ? english(label) : esc(label)) : name(entity)) +
                '</button>',
            )
            .join('') +
          (items.length
            ? ''
            : btn('close', this.localize ? 'No scenes' : 'Keine Szenen', '', 'glass pill')) +
          '</aside>'
        return
      }
      case 'scene':
        this.close()
        return this.ops.scene(Object.keys(C.scenes)[+id])
      case 'welcome':
        return this.ops.act(C.hall, 'turn_on', {}, 'on', {}, 0, () => {
          S.arrival = ''
          S.dismissed = S.entities[C.person]?.last_changed
        })
      case 'timer':
        return this.ops.act(
          C.timer,
          +id ? 'start' : 'cancel',
          +id ? { duration: +id * 60 } : {},
          +id ? 'active' : 'idle',
        )
      case 'fan': {
        const fan = this.detail[1] || C.fan
        const data = +id ? { preset_mode: (attr(fan).preset_modes || C.stages)[+id - 1] } : {}
        return this.ops.act(fan, +id ? 'turn_on' : 'turn_off', data, +id ? 'on' : 'off', data)
      }
      case 'vent':
        return ventAction(this, id)
      case 'ventSheet':
        return this.show('fan')
      case 'detail':
        return id === 'fan' ? this.show(id, C.vent ? undefined : C.fan) : this.show(id)
      default:
        return this.show(key, id)
    }
  }
}
if (!customElements.get('haus-panel')) customElements.define('haus-panel', HausPanel)
