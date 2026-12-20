const tag = 'sofabaton-x-panel'
const lookups = new WeakMap()

export function sofaPanel(hass, config) {
  if (!config || config.child || config.demo || !hass?.user) return
  const cached = lookups.get(config)
  const panel = hass.panels?.['sofabaton-x'] ??
    (cached && cached.connection === hass.connection && cached.user === hass.user.id ? cached.panel : null)
  if (!panel || (panel.require_admin && !hass.user.is_admin)) return
  const spec = panel.config?._panel_custom
  if (spec?.name !== tag || !/^\/sofabaton_x1s\/www\/sidebar-panel\.js(?:\?v=[\w.-]+)?$/.test(spec.module_url)) return
  return panel
}

// Mobile clients may supply the sidebar registry after the first render.
export function showSofa(hass, config) {
  if (!config || config.child || config.demo || !hass?.user) return false
  if (sofaPanel(hass,config)) return true
  const panel = hass.panels?.['sofabaton-x'] ?? lookups.get(config)?.panel
  if (panel?.require_admin && !hass.user.is_admin) return false
  return !!(hass.services?.sofabaton_x1s || hass.config?.components?.includes('sofabaton_x1s'))
}

export async function lookupSofa(host) {
  const {hass,m} = host
  const config = m?.C
  if (!config || config.child || config.demo || !hass?.user || !hass.callWS ||
      hass.panels?.['sofabaton-x']) return
  const request = {user:hass.user.id,connection:hass.connection}
  lookups.set(config,request)
  try {
    const panels = await hass.callWS({type:'get_panels'})
    if (host.m !== m || request !== lookups.get(config) ||
        host.hass?.user?.id !== request.user || host.hass?.connection !== request.connection) return
    request.panel = panels?.['sofabaton-x']
    host.queue()
  } catch {
    // A tap retries after a connection loss.
  }
}

export function updateSofa(host, hass) {
  const layer = host.sofa
  if (!layer) return
  if (!sofaPanel(hass, host.m?.C) || hass.user.id !== layer.user ||
      hass.connection !== layer.connection) return layer.dismiss()
  if (layer.remote) layer.remote.hass = hass
}

export async function openSofa(host) {
  if (host.sofa || !showSofa(host.hass,host.m?.C)) return
  const model = host.m
  if (!sofaPanel(host.hass,model.C)) await lookupSofa(host)
  if (host.m !== model || host.sofa || !host.isConnected) return
  const panel = sofaPanel(host.hass,model.C)
  if (!panel) return host.toast('SofaBaton X ist für dieses Konto derzeit nicht verfügbar.')
  const dialog = document.createElement('dialog')
  dialog.className = 'sofa-layer'
  dialog.setAttribute('aria-label','SofaBaton X')
  dialog.innerHTML = '<header><strong>SofaBaton X</strong><button type="button" autofocus aria-label="Schließen">×</button></header><div role="status">Fernbedienung wird geladen …</div>'
  const dismiss = () => {
    if (host.sofa !== layer) return
    host.sofa = null
    dialog.close()
    dialog.remove()
  }
  const layer = host.sofa = {user:host.hass.user.id,connection:host.hass.connection,dismiss}
  dialog.querySelector('button').onclick = dismiss
  dialog.oncancel = dismiss
  dialog.onclose = dismiss
  for (const event of ['click','pointerdown','pointermove','pointerup','touchstart','touchmove','touchend','keydown','input'])
    dialog.addEventListener(event,e=>e.stopPropagation())
  host.shadowRoot.append(dialog)
  dialog.showModal()
  try {
    if (!customElements.get(tag)) await import(panel.config._panel_custom.module_url)
    if (host.sofa !== layer) return
    if (!customElements.get(tag)) throw Error()
    const remote = document.createElement(tag)
    remote.panel = panel
    remote.narrow = true
    remote.hass = host.hass
    layer.remote = remote
    dialog.lastElementChild.replaceWith(remote)
  } catch {
    if (host.sofa === layer) dialog.lastElementChild.textContent = 'SofaBaton X konnte nicht geladen werden. Bitte erneut öffnen.'
  }
}
