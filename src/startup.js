import {childRoom} from './child-access.js'
import {garageConfig, gateDirect, gateView, garageCard, gateCommand} from './garage.js'
import {bindGestures} from './gestures.js'
import {render} from './render.js'

// Only race read-only discovery. Service calls must never be retried.
export async function boundedRead(promise, ms, fallback) {
  let timer
  const limit = new Promise((resolve,reject) => {
    timer = setTimeout(() => fallback === undefined ? reject(Error('Discovery timeout')) : resolve(fallback),ms)
  })
  try { return await Promise.race([promise,limit]) }
  finally { clearTimeout(timer) }
}

export const authFailure = error => ['invalid_auth','unauthorized','auth_invalid'].includes(error?.code)

export async function loadRooms(read, current, timeout = 5000, delay = 300) {
  for (let attempt = 0; attempt < 3 && current(); attempt++) {
    try {
      return await boundedRead(read(),timeout)
    } catch (error) {
      if (attempt === 2 || authFailure(error)) throw error
      await new Promise(resolve => setTimeout(resolve,delay * (attempt + 1)))
    }
  }
}

export function quickGateConfig(hass, options, profile) {
  if (!hass?.user?.id || !hass.states || !options?.household || options.demo ||
      childRoom(hass,options.household.childRooms)) return
  const g = garageConfig(profile,options,hass.states)
  if (!g?.relay || !g.contact || (!g.paired && hass.states[gateDirect]?.state !== g.contact)) return
  g.zone = hass.config?.time_zone
  const seconds = options.household.gateOpenSeconds
  if (Number.isFinite(seconds) && seconds >= 3 && seconds <= 60) g.openSeconds = seconds
  return g
}

// Use the normal slider, live relay checks and stop logic while the rest of HA loads.
export function startGate(host, profile) {
  const options = host.options
  const gate = quickGateConfig(host.hass,options,profile)
  if (!gate) return
  const root = host.$('.quick-gate')
  const user = host.hass.user.id, connection = host.hass.connection
  const S = {gateUser:user,signedIn:true, demo:false}
  const controller = new AbortController()
  let timer, pending, disposed = false
  function valid() {
    const h = host.hass
    return !disposed && host.isConnected && h?.connected !== false && h?.user?.id === user &&
      h.connection === connection && h.states && !childRoom(h,host.options.household.childRooms) &&
      (gate.paired || h.states[gateDirect]?.state === gate.contact)
  }
  const quick = {
    m:{C:{gate,sun:'sun.sun'},S,clamp:(v,a,b)=>Math.min(b,Math.max(a,v))},
    get isConnected(){return !!valid()},
    get hass(){return host.hass},
    close(){},
    clearUndo:()=>host.clearUndo(),haptic:k=>host.haptic(k),toast:t=>host.toast(t),
    queue(){queueMicrotask(refresh)},
    refresh,
    canKeep:()=>valid() && host.options === options,
    idle(){return quick.dragging ? new Promise(resolve=>{pending=resolve}) : undefined},
    finish(config) {
      disposed = true
      controller.abort()
      clearTimeout(timer)
      pending?.()
      root.replaceChildren()
      root._html = null
      root.hidden = true
      if (config && !config.child && config.gate?.relay === gate.relay && config.gate.contact === gate.contact) {
        // The outstanding service promise keeps the same state object in the full UI.
        quick.queue = () => { if (host.m?.S === S) host.queue() }
        return S
      }
    },
  }
  function refresh() {
    if (disposed) return
    if (!quick.dragging && pending) { pending(); pending = null }
    S.online = !!valid()
    root.hidden = !S.online
    if (!S.online || quick.dragging) return
    S.entities = host.hass.states
    const view = gateView(quick.m)
    render(root,garageCard(quick.m,false,view).replace('data-action="security"','disabled'))
    clearTimeout(timer)
    if (view.impulse?.refresh || view.moving || view.iconMotion?.active) timer = setTimeout(refresh,250)
  }
  bindGestures(root,quick,controller.signal)
  root.addEventListener('click',e=>{
    e.stopPropagation()
    if (e.target.closest('[data-action="gateStop"]')) gateCommand(quick,'stop')
  },{signal:controller.signal})
  refresh()
  return quick
}
