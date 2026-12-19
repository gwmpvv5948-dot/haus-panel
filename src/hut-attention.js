// The HA listener owns the central alarm panel and HAUS-OPS alerts.
// Only send opaque keys for additional cards, never labels, rooms or sensor values.
export function cardSnapshot(list, rows, gate, hint) {
  const cards = {}
  function add(key, severity) {
    let n = 2166136261
    for (const c of key) n = Math.imul(n ^ c.charCodeAt(0), 16777619)
    cards[(n >>> 0).toString(16)] = severity === 'yellow' || severity === 'red'
  }
  for (const row of list) {
    if (row.attentionId === 'central') continue
    const id = row.attentionId || row.key || row.slider ||
      (row.action === 'water' ? 'water' : row.action + '|' + row.title)
    add('app:' + id, row.severity)
  }
  for (const row of rows)
    if (row.id === 'air' || row.severity === 'unavailable') add('ops:' + row.id, row.severity)
  if (gate) add('gate',gate.severity)
  if (hint) add('air-stale','')
  return cards
}

export function reportCards(host, cards) {
  const m = host.m
  if (!m.life?.attention_support || m.S.demo || !m.S.online || document.hidden) return
  const key = JSON.stringify(cards)
  if (key === m.reportedCards) return
  m.reportedCards = key
  host.hass.callWS({type:'haus_panel/life', cards}).catch(() => {
    if (m.reportedCards === key) m.reportedCards = null
  })
}
