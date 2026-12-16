export function garageConfig(p) {
  const contacts = p?.access?.filter?.(
    (x) => x?.name === 'Garagentor' && /^binary_sensor\.[a-z0-9_]+$/.test(x.entity),
  )
  const relays = p?.circuits?.protected?.filter?.((id) => /^switch\.[a-z0-9_]*garagentor$/.test(id))
  if (contacts?.length === 1 && relays?.length === 1 && p.circuits.include?.includes(relays[0]))
    return { contact: contacts[0].entity, relay: relays[0] }
}

export function ready(g, states) {
  return g && states?.[g.contact]?.state === 'off' && states?.[g.relay]?.state === 'off'
}
export function garageCard({ gate: g }, S) {
  if (!g) return ''
  const enabled = S.online && !S.gateBusy && ready(g, S.entities)
  return `<button class="glass gate" data-gate="${g.relay}" ${enabled ? '' : 'disabled'}><b>Garage öffnen</b><small>${enabled ? '1 Sekunde halten' : S.gateBusy ? 'Bitte warten …' : S.entities[g.contact]?.state === 'on' ? 'Tor offen' : 'Nicht verfügbar'}</small></button>`
}
export async function openGate(host, relay) {
  const {
    C: { gate: g },
    S,
  } = host.m
  if (!S.online || S.demo || S.gateBusy || g?.relay !== relay || !ready(g, host.hass.states)) return
  S.gateBusy = true
  host.queue()
  try {
    await host.hass.callService('switch', 'turn_on', { entity_id: relay })
    host.haptic('success')
    host.toast('Öffnungsimpuls gesendet')
  } catch {
    host.toast('Garagenbefehl fehlgeschlagen')
  } finally {
    setTimeout(() => {
      S.gateBusy = false
      host.queue()
    }, 15000)
  }
}
