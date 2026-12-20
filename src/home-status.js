const standardModes = ['Zuhause', 'Schlafen', 'Unterwegs', 'Urlaub']
export const modes = [...standardModes, 'Party']
export const partyActive = (C, S) => S.entities?.[C.homeStatus]?.state === 'Party'

export function findHomeStatus(states) {
  const matches = Object.keys(states).filter((id) => {
    const a = states[id]?.attributes
    return (
      id.startsWith('input_select.') &&
      /^home[ _-]?status$/i.test(a?.friendly_name) &&
      Array.isArray(a.options) &&
      standardModes.every((mode) => a.options.includes(mode))
    )
  })
  return matches.length === 1 ? matches[0] : undefined
}

// Filter only the informational bolt contact. Never treat it as locked.
export function quietBolt(C, S, id) {
  return (
    !!C.homeStatus &&
    S.online &&
    S.entities[C.homeStatus]?.state === 'Zuhause' &&
    id.startsWith('binary_sensor.') &&
    /^türschloss$/i.test(C.names[id]?.trim())
  )
}

export async function chooseMode(host, option) {
  const { C, S, state, attr } = host.m
  const id = C.homeStatus
  if (!id || !modes.includes(option) || S.settingMode || S.runningRoutine) return
  if (!S.online || !attr(id).options?.includes(option)) return host.toast('Home-Status nicht verfügbar')
  host.close()
  if (state(id) === option) return
  S.settingMode = true
  try {
    await host.hass.callService('input_select', 'select_option', { entity_id: id, option })
  } catch {
    host.toast('Home-Status konnte nicht geändert werden')
  } finally {
    S.settingMode = false
    host.queue()
  }
}
