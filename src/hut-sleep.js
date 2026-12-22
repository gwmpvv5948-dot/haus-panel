import {period} from './routines.js'

// Keep the simulation's schedule intact. The house status controls the displayed sleep.
export function houseSleep(m, now = new Date()) {
  const id = m.C.homeStatus
  if (!id) return
  const mode = m.state(id)
  if (mode === 'Schlafen') return true
  if (mode !== 'Zuhause') return
  // An early morning routine can precede the end of the sleep schedule.
  const changed = new Date(m.S.entities[id]?.last_changed)
  if (!(changed <= now) || now - changed > 12 * 3600000) return
  const zone = m.C.routine?.zone
  if (period(zone, now) === 'morning' && period(zone, changed) === 'morning') return false
}
