
const SETTINGS = {
  referenceLifetimeMs: 1400,
  minAngleChange: 38,
  minResultAngle: 58,
  maxTransitionMs: 1300,
  minShoulderDrop: 0.07,
  minAngularSpeed: 45,
  horizontalAngle: 62,
  horizontalHoldMs: 1400,
  maxVerificationMs: 4000,
  missingToleranceMs: 500,
  dismissCooldownMs: 2500,
}

function getCenter(landmarks, leftIndex, rightIndex) {
  const points = [
    landmarks?.[leftIndex],
    landmarks?.[rightIndex],
  ].filter(
    (point) =>
      point &&
      Number.isFinite(point.x) &&
      Number.isFinite(point.y) &&
      (point.visibility ?? 1) >= 0.45
  )

  if (points.length < 2) return null

  return {
    x: (points[0].x + points[1].x) / 2,
    y: (points[0].y + points[1].y) / 2,
  }
}

export function createFallDetector() {
  let state = 'normal'
  let reference = null
  let candidate = null
  let lastVisibleAt = null
  let cooldownUntil = 0
  let reason = 'Monitoramento normal'
  let measurements = null

  function getResult() {
    const horizontalMs =
      candidate?.horizontalSince == null
        ? 0
        : Math.max(
            0,
            (lastVisibleAt ?? 0) -
              candidate.horizontalSince
          )

    return {
      state,
      reason,
      angle: measurements?.angle ?? null,
      movementAt: candidate?.movementAt ?? null,
      confirmedAt: candidate?.confirmedAt ?? null,
      angleChange: measurements?.angleChange ?? null,
      angularSpeed: measurements?.angularSpeed ?? null,
      shoulderDrop: measurements?.shoulderDrop ?? null,
      horizontalMs,
    }
  }

  function clearCandidate(nextReason) {
    state = 'normal'
    candidate = null
    reference = null
    reason = nextReason
  }

  function reset() {
    state = 'normal'
    reference = null
    candidate = null
    lastVisibleAt = null
    cooldownUntil = 0
    reason = 'Monitoramento normal'
    measurements = null
  }

  function dismiss(timestamp) {
    clearCandidate('Suspeita descartada manualmente')

    cooldownUntil =
      timestamp + SETTINGS.dismissCooldownMs

    measurements = null

    return getResult()
  }

  function update(analysis, landmarks, timestamp) {
    if (!Number.isFinite(timestamp)) {
      return getResult()
    }

    // Uma suspeita confirmada permanece registrada
    // até o usuário descartá-la manualmente.
    if (state === 'suspeita') {
      return getResult()
    }

    const shoulders = getCenter(landmarks, 11, 12)
    const hips = getCenter(landmarks, 23, 24)
    const angle = analysis?.torsoAngle

    if (
      !shoulders ||
      !hips ||
      !Number.isFinite(angle)
    ) {
      if (state === 'verificando' && candidate) {
        candidate.horizontalSince = null

        if (
          lastVisibleAt !== null &&
          timestamp - lastVisibleAt >
            SETTINGS.missingToleranceMs
        ) {
          clearCandidate(
            'Pessoa não identificada; análise cancelada'
          )
        }
      }

      if (state === 'normal') {
        reference = null
      }

      measurements = null
      return getResult()
    }

    lastVisibleAt = timestamp

    const upright =
      angle <= 38 &&
      (
        analysis?.label === 'Em pé' ||
        analysis?.upright === true
      )

    if (state === 'normal') {
      if (timestamp < cooldownUntil) {
        reason = 'Aguardando nova avaliação'
        reference = null
        return getResult()
      }

      if (
        reference &&
        timestamp - reference.time >
          SETTINGS.referenceLifetimeMs
      ) {
        reference = null
      }

      if (reference && !upright) {
        const duration =
          timestamp - reference.time

        const angleChange =
          angle - reference.angle

        const shoulderDrop =
          shoulders.y - reference.shoulderY

        const angularSpeed =
          duration > 0
            ? angleChange / (duration / 1000)
            : 0

        measurements = {
          angle,
          angleChange,
          shoulderDrop,
          angularSpeed,
        }

        const rapidTransition =
          duration > 0 &&
          duration <= SETTINGS.maxTransitionMs &&
          angle >= SETTINGS.minResultAngle &&
          angleChange >= SETTINGS.minAngleChange &&
          shoulderDrop >= SETTINGS.minShoulderDrop &&
          angularSpeed >= SETTINGS.minAngularSpeed

        if (rapidTransition) {
          state = 'verificando'

          candidate = {
            startedAt: timestamp,
            movementAt: new Date().toISOString(),
            confirmedAt: null,
            horizontalSince:
                angle >= SETTINGS.horizontalAngle
                ? timestamp
                : null,
            }

          reason =
            'Mudança rápida identificada; verificando permanência'
        }
      }

      if (state === 'normal') {
        if (upright) {
          reference = {
            time: timestamp,
            angle,
            shoulderY: shoulders.y,
          }
        }

        if (!measurements) {
          measurements = { angle }
        }

        reason = 'Monitoramento normal'
        return getResult()
      }
    }

    if (state === 'verificando') {
      const recovered =
        upright ||
        angle < 45 ||
        [
          'Sentado (estimativa)',
          'Agachado (estimativa)',
        ].includes(analysis?.label)

      if (recovered) {
        clearCandidate(
          'Movimento recuperado; suspeita descartada'
        )

        if (upright) {
          reference = {
            time: timestamp,
            angle,
            shoulderY: shoulders.y,
          }
        }

        return getResult()
      }

      if (
        timestamp - candidate.startedAt >
        SETTINGS.maxVerificationMs
      ) {
        clearCandidate(
          'Sem confirmação temporal de postura horizontal'
        )

        return getResult()
      }

      if (angle >= SETTINGS.horizontalAngle) {
        candidate.horizontalSince ??= timestamp

        const horizontalDuration =
          timestamp - candidate.horizontalSince

        if (
          horizontalDuration >=
          SETTINGS.horizontalHoldMs
        ) {
          state = 'suspeita'

          candidate.confirmedAt = new Date().toISOString()

          reason =
            'Suspeita de queda: transição brusca e permanência horizontal'

          return getResult()
        }

        reason =
          'Postura horizontal: observando permanência'
      } else {
        candidate.horizontalSince = null

        reason =
          'Verificando mudança de postura'
      }
    }

    return getResult()
  }

  return {
    update,
    reset,
    dismiss,
  }
}
