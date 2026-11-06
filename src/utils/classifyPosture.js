
const MIN_VISIBILITY = 0.3

function isVisible(point) {
  return Boolean(
    point &&
    Number.isFinite(point.x) &&
    Number.isFinite(point.y) &&
    (point.visibility ?? 1) >= MIN_VISIBILITY
  )
}

function getCenter(landmarks, left, right) {
  const points = [
    landmarks[left],
    landmarks[right],
  ].filter(isVisible)

  if (points.length === 0) return null

  return {
    x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
    y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
  }
}

function getAngle(a, b, c, scaleX = 1, scaleY = 1, use3D = false) {
  if (![a, b, c].every(Boolean)) return null

  const az = use3D ? (a.z ?? 0) - (b.z ?? 0) : 0
  const cz = use3D ? (c.z ?? 0) - (b.z ?? 0) : 0

  const ax = (a.x - b.x) * scaleX
  const ay = (a.y - b.y) * scaleY
  const cx = (c.x - b.x) * scaleX
  const cy = (c.y - b.y) * scaleY

  const lengthA = Math.hypot(ax, ay, az)
  const lengthC = Math.hypot(cx, cy, cz)

  if (lengthA < 0.0001 || lengthC < 0.0001) {
    return null
  }

  const dot = ax * cx + ay * cy + az * cz
  const cosine = Math.max(
    -1,
    Math.min(1, dot / (lengthA * lengthC))
  )

  return Math.acos(cosine) * 180 / Math.PI
}

function analyzeLeg(
  landmarks,
  worldLandmarks,
  hipIndex,
  kneeIndex,
  ankleIndex,
  width,
  height,
  torsoHeight,
  torsoLength
) {
  const hip = landmarks[hipIndex]
  const knee = landmarks[kneeIndex]
  const ankle = landmarks[ankleIndex]

  if (!isVisible(hip) || !isVisible(knee)) return null

  const kneeDrop =
    ((knee.y - hip.y) * height) / torsoHeight

  const thighHorizontal =
    Math.abs(kneeDrop) < 0.35 &&
    Math.abs((knee.x - hip.x) * width) > torsoHeight * 0.25

  if (!isVisible(ankle)) {
    return {
      standing: false,
      sitting: thighHorizontal,
      crouching: false,
      legDrop: 0,
      kneeAngle: null,
      foot: null,
    }
  }

  const shinDrop =
    ((ankle.y - knee.y) * height) / torsoHeight

  const legDrop =
    ((ankle.y - hip.y) * height) / torsoHeight

  const angle2D = getAngle(
    hip, knee, ankle, width, height
  )

  let angle3D = null

  if (worldLandmarks) {
    const points = [
      worldLandmarks[hipIndex],
      worldLandmarks[kneeIndex],
      worldLandmarks[ankleIndex],
    ]

    if (
      points.every(
        (point) =>
          point &&
          Number.isFinite(point.x) &&
          Number.isFinite(point.y) &&
          Number.isFinite(point.z)
      )
    ) {
      angle3D = getAngle(
        points[0], points[1], points[2], 1, 1, true
      )
    }
  }

  const bent =
    (angle2D !== null && angle2D <= 135) ||
    (angle3D !== null && angle3D <= 135)

  const extended =
    (angle2D !== null && angle2D >= 145) ||
    (angle3D !== null && angle3D >= 150)

  const sitting = bent || thighHorizontal

  const standing =
    !sitting &&
    kneeDrop >= 0.35 &&
    shinDrop >= 0.25 &&
    legDrop >= 1.05 &&
    extended

  // Agachamento: joelho flexionado e pernas recolhidas.
  const crouching =
    bent &&
    kneeDrop >= -0.15 &&
    kneeDrop <= 0.85 &&
    shinDrop >= 0.08 &&
    shinDrop <= 0.75 &&
    legDrop <= 1.5

  return {
    standing,
    sitting,
    crouching,
    legDrop,
    kneeAngle: angle2D ?? angle3D,
    foot: {
      x: ((ankle.x - hip.x) * width) / torsoLength,
      y: ((ankle.y - hip.y) * height) / torsoLength,
    },
  }
}

export function analyzePosture(
  landmarks,
  worldLandmarks,
  videoWidth,
  videoHeight
) {
  const unavailable = {
    label: 'Indeterminada',
    torsoAngle: null,
    kneeAngles: [null, null],
    quality: 'Insuficiente',
    upright: false,
    leftFoot: null,
    rightFoot: null,
  }

  if (
    !landmarks ||
    landmarks.length < 29 ||
    !videoWidth ||
    !videoHeight
  ) {
    return unavailable
  }

  const shoulders = getCenter(landmarks, 11, 12)
  const hips = getCenter(landmarks, 23, 24)

  if (!shoulders || !hips) return unavailable

  const dx = (shoulders.x - hips.x) * videoWidth
  const dy = (shoulders.y - hips.y) * videoHeight

  const torsoLength = Math.hypot(dx, dy)
  const torsoHeight = Math.abs(dy)

  if (
    torsoLength <
    Math.min(videoWidth, videoHeight) * 0.045
  ) {
    return unavailable
  }

  const torsoAngle =
    Math.atan2(Math.abs(dx), Math.abs(dy)) *
    180 / Math.PI

  const pointsToCheck = [11, 12, 23, 24, 25, 26, 27, 28]
  const visibleCount = pointsToCheck.filter(
    (index) => isVisible(landmarks[index])
  ).length

  const quality = visibleCount >= 7 ? 'Boa' : 'Parcial'

  const leftLeg = analyzeLeg(
    landmarks, worldLandmarks,
    23, 25, 27,
    videoWidth, videoHeight,
    Math.max(torsoHeight, 1), torsoLength
  )

  const rightLeg = analyzeLeg(
    landmarks, worldLandmarks,
    24, 26, 28,
    videoWidth, videoHeight,
    Math.max(torsoHeight, 1), torsoLength
  )

  const legs = [leftLeg, rightLeg].filter(Boolean)

  let label = 'Indeterminada'

  if (torsoAngle >= 65) {
    label = 'Deitado (estimativa)'
  } else if (torsoAngle <= 55 && torsoHeight >= 15) {
    const crouchingCount = legs.filter(
      (leg) => leg.crouching
    ).length

    const standingCount = legs.filter(
      (leg) => leg.standing
    ).length

    const sittingCount = legs.filter(
      (leg) => leg.sitting
    ).length

    if (crouchingCount === 2) {
      label = 'Agachado (estimativa)'
    } else if (sittingCount > 0 && standingCount === 0) {
      label = 'Sentado (estimativa)'
    } else if (standingCount > 0 && sittingCount === 0) {
      label = 'Em pé'
    }
  }

  const upright =
    torsoAngle <= 45 &&
    legs.some((leg) => leg.legDrop >= 1.35) &&
    label !== 'Deitado (estimativa)' &&
    label !== 'Agachado (estimativa)'

  return {
    label,
    torsoAngle,
    kneeAngles: [
      leftLeg?.kneeAngle ?? null,
      rightLeg?.kneeAngle ?? null,
    ],
    quality,
    upright,
    leftFoot: leftLeg?.foot ?? null,
    rightFoot: rightLeg?.foot ?? null,
  }
}

// Mantido para compatibilidade com usos anteriores.
export function classifyPosture(...args) {
  return analyzePosture(...args).label
}
