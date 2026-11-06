// Detecção experimental de possível queda por câmera fixa.
// Não é um dispositivo médico e não comprova a ocorrência de quedas.
const SETTINGS = {
  historyMs: 1900,
  referenceWindowMs: 1150,
  minAngleChange: 36,
  candidateAngle: 58,
  minAverageAngularSpeed: 40,
  minPeakAngularSpeed: 75,
  minShoulderDrop: 0.045,
  minCenterDrop: 0.04,
  horizontalAngle: 62,
  horizontalToleranceAngle: 55,
  horizontalHoldMs: 1400,
  maxVerificationMs: 4300,
  missingToleranceMs: 650,
  dismissCooldownMs: 3000,
  minUprightSamples: 2,
}

function getCenter(points, left, right) {
  const a = points?.[left]
  const b = points?.[right]
  if (![a, b].every((p) => p && Number.isFinite(p.x) &&
    Number.isFinite(p.y) && (p.visibility ?? 1) >= 0.4)) {
    return null
  }
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

function measurement(analysis, landmarks, time) {
  const shoulders = getCenter(landmarks, 11, 12)
  const hips = getCenter(landmarks, 23, 24)
  const angle = analysis?.torsoAngle
  if (!shoulders || !hips || !Number.isFinite(angle)) return null

  return {
    time,
    angle,
    shoulderY: shoulders.y,
    centerY: (shoulders.y + hips.y) / 2,
    upright: angle <= 38 &&
      (analysis.label === 'Em pé' ||
        (analysis.upright === true && analysis.label === 'Indeterminada')),
  }
}

function zeroMetrics() {
  return {
    angle: null,
    angleChange: null,
    angularSpeed: null,
    peakAngularSpeed: null,
    shoulderDrop: null,
    centerDrop: null,
  }
}

export function createFallDetector() {
  let state = 'normal'
  let history = []
  let candidate = null
  let lastVisibleAt = null
  let cooldownUntil = 0
  let reason = 'Monitoramento normal'
  let metrics = zeroMetrics()

  function result(timestamp = lastVisibleAt ?? 0) {
    return {
      state,
      reason,
      movementAt: candidate?.movementAt ?? null,
      confirmedAt: candidate?.confirmedAt ?? null,
      angle: metrics.angle,
      angleChange: metrics.angleChange,
      angularSpeed: metrics.angularSpeed,
      peakAngularSpeed: metrics.peakAngularSpeed,
      shoulderDrop: metrics.shoulderDrop,
      centerDrop: metrics.centerDrop,
      horizontalMs: candidate?.horizontalSince == null
        ? 0
        : Math.max(0, timestamp - candidate.horizontalSince),
    }
  }

  function clearCandidate(message) {
    state = 'normal'
    candidate = null
    history = []
    reason = message
  }

  function reset() {
    state = 'normal'
    history = []
    candidate = null
    lastVisibleAt = null
    cooldownUntil = 0
    reason = 'Monitoramento normal'
    metrics = zeroMetrics()
  }

  function dismiss(timestamp) {
    clearCandidate('Suspeita descartada manualmente')
    cooldownUntil = timestamp + SETTINGS.dismissCooldownMs
    metrics = zeroMetrics()
    return result(timestamp)
  }

  function update(analysis, landmarks, timestamp) {
    if (!Number.isFinite(timestamp)) return result()
    if (state === 'suspeita') return result(timestamp)

    const current = measurement(analysis, landmarks, timestamp)
    if (!current) {
      if (state === 'verificando' && lastVisibleAt !== null &&
        timestamp - lastVisibleAt > SETTINGS.missingToleranceMs) {
        clearCandidate('Pessoa não identificada; verificação cancelada')
      }
      if (state === 'normal') {
        history = []
        reason = 'Aguardando pontos corporais confiáveis'
      }
      return result(timestamp)
    }

    // Uma perda prolongada da imagem interrompe a continuidade da análise.
    if (lastVisibleAt !== null &&
      timestamp - lastVisibleAt > SETTINGS.missingToleranceMs) {
      history = []
      if (state === 'verificando') {
        clearCandidate('Interrupção de imagem; verificação cancelada')
      }
    }
    lastVisibleAt = timestamp

    if (state === 'normal' && timestamp < cooldownUntil) {
      metrics = { ...zeroMetrics(), angle: current.angle }
      reason = 'Aguardando após descarte manual'
      return result(timestamp)
    }

    if (state === 'normal') {
      history.push(current)
      history = history.filter((sample) =>
        timestamp - sample.time <= SETTINGS.historyMs)

      const previous = history.at(-2)
      const dt = previous ? (timestamp - previous.time) / 1000 : 0
      const instantSpeed = previous && dt >= 0.06 && dt <= 0.5
        ? Math.max(0, (current.angle - previous.angle) / dt)
        : 0

      // Preferimos a evidência de postura vertical mais antiga ainda recente,
      // para não perder a referência nos quadros intermediários de uma descida.
      const references = history.filter((sample) =>
        sample.upright && timestamp - sample.time <=
          SETTINGS.referenceWindowMs && sample.time < timestamp)

      const reference = references.length >= SETTINGS.minUprightSamples
        ? references[0]
        : null

      const duration = reference
        ? (timestamp - reference.time) / 1000
        : 0
      const angleChange = reference
        ? current.angle - reference.angle
        : 0
      const averageSpeed = duration > 0 ? angleChange / duration : 0
      const shoulderDrop = reference
        ? current.shoulderY - reference.shoulderY
        : 0
      const centerDrop = reference
        ? current.centerY - reference.centerY
        : 0

      let peakSpeed = instantSpeed
      for (let i = 1; i < history.length; i++) {
        const a = history[i - 1]
        const b = history[i]
        const seconds = (b.time - a.time) / 1000
        if (seconds < 0.06 || seconds > 0.5) continue
        peakSpeed = Math.max(peakSpeed,
          (b.angle - a.angle) / seconds)
      }

      metrics = {
        angle: current.angle,
        angleChange: reference ? angleChange : null,
        angularSpeed: reference ? averageSpeed : null,
        peakAngularSpeed: Math.max(0, peakSpeed),
        shoulderDrop: reference ? shoulderDrop : null,
        centerDrop: reference ? centerDrop : null,
      }

      const fast = averageSpeed >= SETTINGS.minAverageAngularSpeed &&
        peakSpeed >= SETTINGS.minPeakAngularSpeed
      const descending = shoulderDrop >= SETTINGS.minShoulderDrop ||
        centerDrop >= SETTINGS.minCenterDrop
      const inclined = current.angle >= SETTINGS.candidateAngle &&
        angleChange >= SETTINGS.minAngleChange

      if (reference && inclined && fast && descending) {
        state = 'verificando'
        candidate = {
          startedAt: timestamp,
          movementAt: new Date().toISOString(),
          confirmedAt: null,
          horizontalSince: current.angle >= SETTINGS.horizontalAngle
            ? timestamp : null,
        }
        reason = 'Mudança rápida detectada; verificando permanência'
        return result(timestamp)
      }

      if (!reference) {
        reason = 'Sem referência vertical recente suficiente'
      } else if (current.angle < SETTINGS.candidateAngle) {
        reason = 'Sem transição para postura horizontal'
      } else if (!fast) {
        reason = 'Transição lenta ou velocidade insuficiente'
      } else if (!descending) {
        reason = 'Sem descida corporal suficiente na imagem'
      } else {
        reason = 'Monitoramento normal'
      }
      return result(timestamp)
    }

    if (state === 'verificando') {
      metrics = { ...metrics, angle: current.angle }

      if (current.upright || current.angle < 48 ||
        ['Sentado (estimativa)', 'Agachado (estimativa)']
          .includes(analysis?.label)) {
        clearCandidate('Postura recuperada; suspeita descartada')
        return result(timestamp)
      }

      if (timestamp - candidate.startedAt > SETTINGS.maxVerificationMs) {
        clearCandidate('Permanência horizontal não confirmada')
        return result(timestamp)
      }

      if (current.angle >= SETTINGS.horizontalAngle) {
        candidate.horizontalSince ??= timestamp
      } else if (current.angle < SETTINGS.horizontalToleranceAngle) {
        candidate.horizontalSince = null
      }

      if (candidate.horizontalSince != null &&
        timestamp - candidate.horizontalSince >= SETTINGS.horizontalHoldMs) {
        state = 'suspeita'
        candidate.confirmedAt = new Date().toISOString()
        reason = 'Possível queda: descida rápida seguida de postura horizontal'
        return result(timestamp)
      }

      reason = 'Observando permanência em postura horizontal'
    }

    return result(timestamp)
  }

  return { update, dismiss, reset }
}
