import { gestures, neutral, parseMotion } from './hut-motion.js'

// An explicit local task is mandatory. Never fall back to HA's preferred cloud provider.
export const taskId = 'ai_task.huttchen_lokal'
const choices = [...Object.keys(gestures), 'Nicken', 'Zwinkern']
const field = (description, selector) => ({ description, required: true, selector })
const structure = {
  antwort: field('Ein kurzer deutscher Satz aus meiner Sicht, maximal 18 Wörter.', { text: {} }),
  geste: field('Passende Bewegung zur Antwort.', { select: { options: choices } }),
  blick: field('Blickrichtung nach links oder rechts.', {
    select: { options: ['links', 'mitte', 'rechts'] },
  }),
  haltung: field('Körperhaltung', { select: { options: ['gerade', 'links', 'rechts'] } }),
}
export function aiRequest(life, message = '', previous = '') {
  const { mood, energy } = life
  const thoughts =
    energy < 30 || mood === 'Geborgen'
      ? [
          'Meine Fenster fallen gleich zu.',
          'Unter meinem Dach träumt es sich am besten.',
          'Nur noch ein kleines Gähnen …',
        ]
      : [
          'Ich fühle mich gerade ' + mood.toLowerCase() + '.',
          'Ob mein Schornstein heute einen Herzkringel schafft?',
          'Wenn du da bist, wippt mein Dach ein bisschen mehr.',
        ]
  const fields = message
    ? structure
    : {
        ...structure,
        antwort: field('Wähle einen Gedanken passend zur Stimmung.', {
          select: { options: thoughts },
        }),
      }
  const instructions = [
    'Du bist Hüttchen, ein kleines lebendiges Haus. Antworte auf Deutsch, herzlich und ein wenig frech. Sprich in der Ich-Form. Keine Geräte steuern oder Messwerte erfinden.',
    'Du bist ' + mood.toLowerCase() + (energy < 30 ? ' und müde.' : '.'),
    life.score ? 'Laune ' + life.score + '/10. Passe deine Geste und deinen Ton daran an.' : '',
    previous ? 'Letzter Austausch: ' + previous.slice(-360) : '',
    message
      ? 'Antworte als Haus in höchstens zehn einfachen deutschen Wörtern. Bleib beim Thema. Frage: ' +
        message.slice(0, 240)
      : 'Wähle einen passenden Gedanken und eine dazu passende Geste.',
  ]
    .filter(Boolean)
    .join('\n')
  return {
    type: 'call_service',
    domain: 'ai_task',
    service: 'generate_data',
    return_response: true,
    service_data: { entity_id: taskId, task_name: 'Hüttchen', instructions, structure: fields },
  }
}
export function aiReaction(data) {
  if (
    !data ||
    typeof data.antwort !== 'string' ||
    !data.antwort.trim() ||
    data.antwort.length > 320 ||
    !choices.includes(data.geste) ||
    !['links', 'mitte', 'rechts'].includes(data.blick) ||
    !['links', 'gerade', 'rechts'].includes(data.haltung)
  )
    throw Error('Ungültige Reaktion')
  const text = data.antwort.replace(/^\s*Hüttchen\s*:\s*/i, '').trim()
  if (!text) throw Error('Leere Antwort')
  const gazeX = { links: -72, mitte: 0, rechts: 72 }[data.blick]
  const tilt = { links: -5, gerade: 0, rechts: 5 }[data.haltung]
  const pose = { gazeX, tilt, blush: 95, open: 32 }
  const move =
    gestures[data.geste] ||
    (data.geste === 'Zwinkern'
      ? [
          { ms: 170, pose: { [gazeX > 0 ? 'rightEye' : 'leftEye']: 0 } },
          { ms: 250, pose: { leftEye: 100, rightEye: 100 } },
        ]
      : [
          { ms: 250, pose: { stretch: -7, roof: 4 } },
          { ms: 260, pose: { stretch: 2, roof: 0 } },
        ])
  const frames = [
    { ms: 360, pose },
    ...move,
    { ms: 360, pose: { ...neutral, ...pose, open: 70 } },
    { ms: 500, pose: neutral },
  ]
  return { text, gesture: data.geste, frames: parseMotion({ frames }) }
}
