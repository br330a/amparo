
const WINDOW_MS = 3400
const MIN_DURATION_MS = 1500
const MIN_SAMPLES = 9
const MAX_SAMPLE_GAP_MS = 550

const MIN_VISIBILITY = 0.4
const MIN_LATERAL_SHIFT = 0.075
const MIN_SCALE_CHANGE = 0.16
const MIN_FOOT_RANGE = 0.2
const MIN_ALTERNATIONS = 2
const SIGN_THRESHOLD = 0.1

function isVisible(point) {
  return Boolean(
    point &&
    Number.isFinite(point.x) &&
    Number.isFinite(point.y) &&
    (point.visibility ?? 1) >= MIN_VISIBILITY
  )
}

function average(values) {
  return values.reduce((sum, value) => sum + value, 0) /
    values.length
}

function range(values) {
  return Math.max(...values) - Math.min(...values)
}

function countAlternations(values, threshold) {
  let previousSign = 0
  let alternations = 0

  for (const value of values) {
    const sign =
      value > threshold ? 1 :
      value < -threshold ? -1 : 0

    if (
      sign !== 0 &&
      previousSign !== 0 &&
      sign !== previousSign
    ) {
      alternations++
    }

    if (sign !== 0) {
      previousSign = sign
    }
  }

  return alternations
}

function emptyResult(reason = 'Aguardando movimento') {
  return {
    isWalking: false,
    reason,
    lateralPct: 0,
    depthPct: 0,
    alternations: 0,
    stepsDetected: false,
    displacementDetected: false,
    movement: 'Não identificado',
    observationSeconds: 0,
  }
}

export function createWalkingDetector() {
  let samples = []
  let lastWalkingAt = -Infinity

  function reset() {
    samples = []
    lastWalkingAt = -Infinity
  }

  function update(analysis, timestamp, landmarks) {
    const points = [11, 12, 23, 24, 27, 28].map(
      (index) => landmarks?.[index]
    )

    const valid =
      points.every(isVisible) &&
      Number.isFinite(analysis?.torsoAngle) &&
      analysis.torsoAngle <= 55 &&
      ![
        'Deitado (estimativa)',
        'Agachado (estimativa)',
      ].includes(analysis.label) &&
      analysis.leftFoot &&
      analysis.rightFoot

    if (!valid) {
      if (
        samples.length &&
        timestamp - samples.at(-1).time > MAX_SAMPLE_GAP_MS
      ) {
        samples = []
      }

      lastWalkingAt = -Infinity

      return emptyResult('Pontos ou postura insuficientes')
    }

    const [leftShoulder, rightShoulder, leftHip, rightHip] =
      points

    const shoulders = {
      x: (leftShoulder.x + rightShoulder.x) / 2,
      y: (leftShoulder.y + rightShoulder.y) / 2,
    }

    const hips = {
      x: (leftHip.x + rightHip.x) / 2,
      y: (leftHip.y + rightHip.y) / 2,
    }

    // Tamanho aparente do tronco na imagem.
    const scale = Math.hypot(
      shoulders.x - hips.x,
      shoulders.y - hips.y
    )

    if (scale < 0.025) {
      reset()
      return emptyResult('Pessoa muito distante')
    }

    if (
      samples.length &&
      timestamp - samples.at(-1).time > MAX_SAMPLE_GAP_MS
    ) {
      samples = []
    }

    if (
      samples.length === 0 ||
      timestamp - samples.at(-1).time >= 85
    ) {
      samples.push({
        time: timestamp,
        x: hips.x,
        scale,
        left: { ...analysis.leftFoot },
        right: { ...analysis.rightFoot },
      })
    }

    samples = samples.filter(
      (sample) => timestamp - sample.time <= WINDOW_MS
    )

    const duration =
      samples.length > 1
        ? samples.at(-1).time - samples[0].time
        : 0

    if (
      samples.length < MIN_SAMPLES ||
      duration < MIN_DURATION_MS
    ) {
      return {
        ...emptyResult('Coletando histórico de movimentos'),
        observationSeconds: Math.round(duration / 100) / 10,
      }
    }

    // Compara médias para reduzir oscilações pontuais.
    const initial = samples.slice(0, 3)
    const final = samples.slice(-3)

    const deltaX = Math.abs(
      average(final.map((sample) => sample.x)) -
      average(initial.map((sample) => sample.x))
    )

    const initialScale = average(
      initial.map((sample) => sample.scale)
    )

    const finalScale = average(
      final.map((sample) => sample.scale)
    )

    const scaleChange =
      (finalScale - initialScale) / initialScale

    const displacementDetected =
      deltaX >= MIN_LATERAL_SHIFT ||
      Math.abs(scaleChange) >= MIN_SCALE_CHANGE

    // Analisa alternância entre os dois tornozelos.
    const relativeX = samples.map(
      (sample) => sample.left.x - sample.right.x
    )

    const relativeY = samples.map(
      (sample) => sample.left.y - sample.right.y
    )

    const alternations = Math.max(
      countAlternations(relativeX, SIGN_THRESHOLD),
      countAlternations(relativeY, SIGN_THRESHOLD)
    )

    const leftRange = Math.max(
      range(samples.map((sample) => sample.left.x)),
      range(samples.map((sample) => sample.left.y))
    )

    const rightRange = Math.max(
      range(samples.map((sample) => sample.right.x)),
      range(samples.map((sample) => sample.right.y))
    )

    const stepsDetected =
      alternations >= MIN_ALTERNATIONS &&
      leftRange >= MIN_FOOT_RANGE &&
      rightRange >= MIN_FOOT_RANGE

    // Evita manter "caminhando" após a pessoa parar.
    const recent = samples.filter(
      (sample) => timestamp - sample.time <= 800
    )

    const recentMovement =
      recent.length >= 3 &&
      (
        Math.abs(
          recent.at(-1).x - recent[0].x
        ) >= 0.018 ||
        Math.abs(
          recent.at(-1).scale / recent[0].scale - 1
        ) >= 0.04
      )

    const currentlyWalking =
      stepsDetected &&
      displacementDetected &&
      recentMovement

    if (currentlyWalking) {
      lastWalkingAt = timestamp
    }

    // Pequena tolerância para evitar oscilações.
    const isWalking =
      currentlyWalking ||
      (
        timestamp - lastWalkingAt < 450 &&
        stepsDetected &&
        displacementDetected
      )

    let movement = 'Não identificado'

    if (deltaX >= MIN_LATERAL_SHIFT) {
      movement = 'Lateral'
    } else if (
      Math.abs(scaleChange) >= MIN_SCALE_CHANGE
    ) {
      movement =
        scaleChange > 0
          ? 'Aproximando-se'
          : 'Afastando-se'
    }

    let reason = 'Sem alternância suficiente entre as pernas'

    if (isWalking) {
      reason = 'Caminhada estimada'
    } else if (stepsDetected && !displacementDetected) {
      reason = 'Passos sem deslocamento suficiente'
    } else if (stepsDetected) {
      reason = 'Aguardando movimento recente'
    }

    return {
      isWalking,
      reason,
      lateralPct: Math.round(deltaX * 1000) / 10,
      depthPct:
        Math.round(Math.abs(scaleChange) * 1000) / 10,
      alternations,
      stepsDetected,
      displacementDetected,
      movement,
      observationSeconds: Math.round(duration / 100) / 10,
    }
  }

  return { reset, update }
}
