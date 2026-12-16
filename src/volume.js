import { volumes } from './household.js'

export function cancelVolume(host) {
  clearTimeout(host.volumeDrag?.timer)
  host.volumeDrag = null
}

export function slideVolume(host, input, end) {
  const id = input.dataset.volume
  const m = host.m
  let drag = host.volumeDrag
  if (drag?.id !== id) {
    cancelVolume(host)
    const before = m.level(id)
    const original = new Map(volumes(m, id, before))
    drag = host.volumeDrag = { id, before, original, last: before }
    host.clearUndo()
  }
  drag.value = +input.value
  input.parentElement.querySelector('output').textContent = drag.value + ' %'
  function send() {
    drag.timer = null
    if (host.volumeDrag !== drag || drag.last === drag.value) return
    if (
      !m.S.online ||
      [...drag.original.keys()].some((k) => m.missing(k) || !Number.isFinite(m.attr(k).volume_level))
    ) {
      cancelVolume(host)
      input.value = m.level(id)
      input.parentElement.querySelector('output').textContent = input.value + ' %'
      host.toast('Lautsprecher nicht erreichbar')
      host.queue()
      return
    }
    const snapshot = { C: m.C, level: (k) => drag.original.get(k) }
    for (const [k, n] of volumes(snapshot, id, drag.value)) {
      if (m.level(k) !== n) host.ops.setLevel(k, n)
    }
    drag.last = drag.value
    if (!end) drag.timer = setTimeout(send, 140)
  }
  if (!end) {
    if (!drag.timer) send()
    return
  }
  clearTimeout(drag.timer)
  send()
  cancelVolume(host)
  if (drag.last !== drag.before)
    host.offerUndo(id, drag.before + ' % → ' + drag.last + ' %', () => {
      for (const [k, n] of drag.original) if (m.level(k) !== n) host.ops.setLevel(k, n)
    })
}
