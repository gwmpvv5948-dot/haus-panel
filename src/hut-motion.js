// Shared numeric contract for the editor, autonomous gestures and future model output.
// Coordinates are screen-relative. Durations are milliseconds per transition.
export const controls = {
  eyes: {
    leftEye: ['Auge links', 0, 100, 100],
    rightEye: ['Auge rechts', 0, 100, 100],
    gazeX: ['Blick ↔', -100, 100, 0],
    gazeY: ['Blick ↕', -100, 100, 0],
    pupil: ['Pupillen', 40, 120, 100],
    leftBrow: ['Braue links', -100, 100, 0],
    rightBrow: ['Braue rechts', -100, 100, 0],
  },
  face: {
    smile: ['Lächeln', -100, 100, 100],
    open: ['Mundöffnung', 0, 100, 70],
    width: ['Mundbreite', 25, 115, 100],
    blush: ['Wangenrot', 0, 100, 80],
  },
  arms: {
    leftArm: ['Arm links', 0, 150, 0],
    rightArm: ['Arm rechts', 0, 150, 0],
    leftElbow: ['Ellenbogen links', 0, 95, 0],
    rightElbow: ['Ellenbogen rechts', 0, 95, 0],
    leftHand: ['Hand links', -60, 60, 0],
    rightHand: ['Hand rechts', -60, 60, 0],
  },
  body: {
    tilt: ['Neigung', -10, 10, 0],
    stretch: ['Strecken', -10, 8, 0],
    roof: ['Dach', -6, 6, 0],
    lift: ['Hüpfen', 0, 12, 0],
    feet: ['Trippeln', -6, 6, 0],
    smoke: ['Rauch', 0, 100, 100],
  },
}
const limits = Object.assign({}, ...Object.values(controls))
export const neutral = Object.fromEntries(Object.entries(limits).map(([k, v]) => [k, v[3]]))
export const maxFrames = 16
export const motionSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['frames'],
  properties: {
    frames: {
      type: 'array',
      minItems: 1,
      maxItems: maxFrames,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['ms', 'pose'],
        properties: {
          ms: { type: 'integer', minimum: 80, maximum: 3000 },
          pose: {
            type: 'object',
            additionalProperties: false,
            minProperties: 1,
            properties: Object.fromEntries(
              Object.entries(limits).map(([k, [, minimum, maximum]]) => [
                k,
                { type: 'number', minimum, maximum },
              ]),
            ),
          },
        },
      },
    },
  },
}
function record(v) {
  return v && typeof v === 'object' && !Array.isArray(v)
}
export function parseMotion(data) {
  if (
    !record(data) ||
    Object.keys(data).length !== 1 ||
    !Array.isArray(data.frames) ||
    !data.frames.length ||
    data.frames.length > maxFrames
  )
    throw Error('Ungültiger Ablauf')
  let pose = neutral
  return data.frames.map((frame) => {
    if (
      !record(frame) ||
      Object.keys(frame).length !== 2 ||
      !Number.isInteger(frame.ms) ||
      frame.ms < 80 ||
      frame.ms > 3000 ||
      !record(frame.pose) ||
      !Object.keys(frame.pose).length
    )
      throw Error('Ungültige Pose')
    for (const [k, v] of Object.entries(frame.pose)) {
      if (!Object.hasOwn(limits, k) || !Number.isFinite(v) || v < limits[k][1] || v > limits[k][2])
        throw Error('Ungültiger Bewegungswert')
    }
    pose = { ...pose, ...frame.pose }
    return { ms: frame.ms, pose }
  })
}
export function playMotion(draw, data, start = neutral, done = () => {}, speed = null) {
  const frames = parseMotion(data)
  let from = start,
    at = performance.now(),
    last = at,
    id
  function step(now) {
    // Scale only the elapsed frame, so tempo changes never rewind a pose.
    if (speed && now > last) at += (now - last) * (1 - speed())
    last = Math.max(last, now)
    const { ms, pose } = frames[0]
    const t = Math.max(0, Math.min(1, (now - at) / ms))
    const f = t * t * (3 - 2 * t)
    const p = {}
    for (const k in neutral) p[k] = from[k] + (pose[k] - from[k]) * f
    draw(p, data.frames.length - frames.length + t)
    if (t === 1) {
      from = frames.shift().pose
      if (!frames.length) return done()
      at = now
    }
    id = requestAnimationFrame(step)
  }
  id = requestAnimationFrame(step)
  return () => cancelAnimationFrame(id)
}
export const gestures = {
  Winken: [
    { ms: 380, pose: { rightArm: 110, rightElbow: 34, rightHand: 30, tilt: -4 } },
    { ms: 210, pose: { rightHand: -50, rightElbow: 12 } },
    { ms: 220, pose: { rightHand: 45, rightElbow: 38, leftEye: 0 } },
    { ms: 200, pose: { rightHand: -45, rightElbow: 16, leftEye: 100 } },
    { ms: 420, pose: neutral },
  ],
  Staunen: [
    {
      ms: 220,
      pose: {
        pupil: 65,
        leftBrow: 80,
        rightBrow: 80,
        open: 90,
        smile: 0,
        width: 42,
        lift: 6,
        roof: -3,
      },
    },
    { ms: 530, pose: { lift: 0, tilt: 4, gazeY: -65 } },
    { ms: 500, pose: neutral },
  ],
  Gähnen: [
    { ms: 700, pose: { leftEye: 35, rightEye: 35, smile: 10, open: 45, width: 54 } },
    {
      ms: 950,
      pose: { leftEye: 0, rightEye: 0, open: 100, stretch: 5, leftArm: 114, rightArm: 114 },
    },
    { ms: 780, pose: { ...neutral, leftEye: 50, rightEye: 50, open: 0, stretch: -4 } },
    { ms: 580, pose: neutral },
  ],
  Trippeln: [1, -1, 1, -1, 1, -1]
    .map((side) => ({ ms: 190, pose: { feet: side * 5, tilt: side * 3, lift: 2 } }))
    .concat({ ms: 300, pose: neutral }),
}
