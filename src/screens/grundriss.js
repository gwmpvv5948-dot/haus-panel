export function floorPlan({ S, C, roomOrder, state, esc, num, fmt }) {
  const floors = [...new Set(roomOrder.map((r) => r.floor))]
  return `<section class="page plan"><h1>Grundriss</h1>${floors
    .map((f) => {
      const rooms = roomOrder.filter((r) => r.floor === f)
      const custom = S.plan && rooms.every((r) => S.plan.plans[r.id])
      const view = custom ? S.plan.view : [0, 0, 360, Math.max(240, Math.ceil(rooms.length / 2) * 94)]
      return `<h3>${f === 0 ? 'Erdgeschoss' : f + '. OG'}</h3><svg viewBox="${view.join(' ')}">${rooms
        .map((r) => {
          const [x, y, w, h] = r.box.map((v, i) => (v * view[2 + (i % 2)]) / 100)
          const lit = r.lights.some((k) => state(k) === 'on')
          const open =
            r.contacts.some((id) => state(id) === 'on') ||
            (r.id === C.entranceRoom && state(C.door) === 'on')
          return `<g tabindex="0" role="button" aria-label="${esc(r.name)} ${open ? 'offen' : ''}" class="${open ? 'danger' : lit ? 'lit' : ''}" data-action="room:${esc(r.id)}">
      ${custom ? `<path d="${S.plan.plans[r.id]}"/>` : `<rect x="${x + 4}" y="${y + 4}" width="${w - 8}" height="${h - 8}" rx="19"/>`}
      <text x="${x + w / 2}" y="${y + h / 2}" font-size="${view[2] / 24}">${esc(r.name)}<tspan x="${x + w / 2}" dy="1.45em">${fmt(num(r.temp), 1, '°C')}</tspan></text></g>`
        })
        .join('')}</svg>`
    })
    .join('')}</section>`
}
