// Detector experimental de MOVIMENTO compatível com uma possível queda.
// Câmera fixa, uma pessoa, sem validação clínica nem garantia de segurança.
// Os parâmetros são heurísticas calibráveis, não valores médicos.
// Perfil intermediário para teste: equilibra quedas suspeitas e agachamentos.
// Qualquer mudança aqui deve ser avaliada também contra falsos positivos.
const SETTINGS = {
  historyMs: 3000,
  referenceWindowMs: 2600,
  minReferenceSamples: 1,
  seatedStableMs: 480,
  seatedStableWindowMs: 850,
  seatedMaxTorsoAngle: 43,
  seatedMaxAngleVariation: 10,
  seatedMaxCenterVariation: 0.035,
  candidateAngle2D: 42,
  minAngleChange2D: 19,
  minAngularSpeed2D: 30,
  candidateAngle3D: 48,
  minAngleChange3D: 21,
  minAngularSpeed3D: 27,
  minCenterDrop: 0.09,
  minCenterSpeed: 0.16,
  minShoulderDrop: 0.105,
  minShoulderSpeed: 0.18,
  lowAngle2D: 53,
  lowAngle3D: 62,
  lowCenterDrop: 0.12,
  lowShoulderDrop: 0.14,
  // Deslocamento relativo ao comprimento aparente do tronco. Evita
  // confirmar um simples reclinar por velocidade angular isolada.
  minConfirmDropTorso2D: 0.55,
  minConfirmShoulderTorso2D: 0.65,
  deepDropTorso: 0.90,
  // Queda quase vertical: a projeção 2D pode parecer "sentada" mesmo
  // quando o eixo do corpo muda bruscamente na estimativa espacial.
  verticalImpactAngle3D: 70,
  verticalHoldAngle3D: 50,
  verticalDropTorso: 0.20,
  lowHoldMs: 1100,
  maxVerifyMs: 5200,
  missingToleranceMs: 1300,
  maxLowSampleGapMs: 500,
  dismissCooldownMs: 3000,
}

function center(points, left, right, minVisibility = 0.30) {
  const a = points?.[left]
  const b = points?.[right]
  if (![a, b].every((p) =>
    p && Number.isFinite(p.x) && Number.isFinite(p.y) &&
    (p.visibility ?? 1) >= minVisibility
  )) return null
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

function spatialTilt(world) {
  const shoulders = center(world, 11, 12, 0.2)
  const hips = center(world, 23, 24, 0.2)
  if (!shoulders || !hips) return null
  const shoulderZ = (world[11].z + world[12].z) / 2
  const hipZ = (world[23].z + world[24].z) / 2
  if (!Number.isFinite(shoulderZ) || !Number.isFinite(hipZ)) return null

  const dx = shoulders.x - hips.x
  const dy = shoulders.y - hips.y
  const dz = shoulderZ - hipZ
  if (Math.hypot(dx, dy, dz) < 0.08) return null

  // Inclinação aproximada do eixo do tronco no referencial da câmera.
  // NÃO é uma medida da orientação em relação à gravidade.
  return Math.atan2(Math.hypot(dx, dz), Math.abs(dy)) * 180 / Math.PI
}

function sampleOf(analysis, landmarks, world, timestamp) {
  const shoulders = center(landmarks, 11, 12)
  const hips = center(landmarks, 23, 24)
  const angle2D = analysis?.torsoAngle
  if (!shoulders || !hips || !Number.isFinite(angle2D)) return null
  const scale = Math.hypot(shoulders.x - hips.x, shoulders.y - hips.y)
  if (scale < 0.025) return null

  const label = analysis?.label ?? ''
  const upright = angle2D <= 43 && (
    label === 'Em pé' ||
    (analysis?.upright === true && label === 'Indeterminada') ||
    (label === 'Indeterminada' &&
      analysis?.quality === 'Boa' &&
      analysis?.kneeAngles?.some((angle) => Number.isFinite(angle) && angle >= 150))
  )
  return {
    time: timestamp,
    angle2D,
    angle3D: spatialTilt(world),
    shoulderY: shoulders.y,
    centerX: (shoulders.x + hips.x) / 2,
    centerY: (shoulders.y + hips.y) / 2,
    scale,
    upright,
    seated: label === 'Sentado (estimativa)' && angle2D <= SETTINGS.seatedMaxTorsoAngle,
    seatedStable: false,
    label,
    kneeAngles: analysis?.kneeAngles ?? [],
  }
}

// Agachar ou sentar pode provocar descida rápida semelhante à de uma queda.
// A proteção vale somente enquanto o tronco permanece relativamente vertical.
// Uma orientação fortemente horizontal continua elegível à investigação.
function looksLikeControlledBend(sample) {
  if (!sample || sample.angle2D >= 52 ||
      (sample.angle3D != null && sample.angle3D >= 70)) {
    return false
  }

  const classifiedAsBending = [
    'Sentado (estimativa)',
    'Agachado (estimativa)',
  ].includes(sample.label)

  const knees = sample.kneeAngles?.filter(Number.isFinite) ?? []
  const clearlyBentKnees = sample.angle2D < 43 &&
    knees.length === 2 && knees.every((angle) => angle <= 135)

  return classifiedAsBending || clearlyBentKnees
}

const blank = () => ({
  angle: null,
  angleChange: null,
  angularSpeed: null,
  peakAngularSpeed: null,
  shoulderDrop: null,
  centerDrop: null,
  spatialTilt: null,
  spatialAngleChange: null,
  scaleChangePct: null,
  trigger: null,
})

export function createFallDetector() {
  let state = 'normal'
  let history = []
  let candidate = null
  let lastVisibleAt = null
  let cooldownUntil = 0
  let reason = 'Monitoramento normal'
  let metrics = blank()

  function result(timestamp = lastVisibleAt ?? 0) {
    return {
      state,
      reason,
      movementAt: candidate?.movementAt ?? null,
      confirmedAt: candidate?.confirmedAt ?? null,
      horizontalMs: candidate?.lowSince == null
        ? 0 : Math.max(0, (candidate.confirmedTimestamp ?? timestamp) - candidate.lowSince),
      ...metrics,
    }
  }

  function reset() {
    state = 'normal'
    history = []
    candidate = null
    lastVisibleAt = null
    cooldownUntil = 0
    reason = 'Monitoramento normal'
    metrics = blank()
  }

  function clear(message) {
    state = 'normal'
    history = []
    candidate = null
    reason = message
    metrics = { ...metrics, trigger: null }
  }

  function dismiss(timestamp = 0) {
    clear('Suspeita descartada manualmente')
    cooldownUntil = timestamp + SETTINGS.dismissCooldownMs
    metrics = blank()
    return result(timestamp)
  }

  function update(analysis, landmarks, timestamp, worldLandmarks = null) {
    if (!Number.isFinite(timestamp)) return result()
    if (state === 'suspeita') return result(timestamp)

    const current = sampleOf(analysis, landmarks, worldLandmarks, timestamp)

    if (!current) {
      if (lastVisibleAt != null && timestamp - lastVisibleAt > SETTINGS.missingToleranceMs) {
        if (state === 'verificando') {
          clear('Rastreamento perdido; verificação interrompida')
        } else {
          history = []
          reason = 'Pessoa não identificada com segurança'
        }
      }
      return result(timestamp)
    }

    if (lastVisibleAt != null && timestamp - lastVisibleAt > SETTINGS.missingToleranceMs) {
      if (state === 'verificando') clear('Rastreamento interrompido')
      history = []
    }
    lastVisibleAt = timestamp

    if (state === 'normal' && timestamp < cooldownUntil) {
      metrics = { ...blank(), angle: current.angle2D, spatialTilt: current.angle3D }
      reason = 'Pausa após descarte manual'
      return result(timestamp)
    }

    if (state === 'normal') {
      history.push(current)
      history = history.filter((s) => timestamp - s.time <= SETTINGS.historyMs)

      // Uma pessoa também pode cair de uma cadeira. Antes de considerar
      // "sentado" como referência, exigimos que essa postura tenha ficado
      // estável por algum tempo; uma passagem rápida por ela não basta.
      if (current.seated) {
        const recentSeated = []
        for (let i = history.length - 1; i >= 0; i--) {
          const previous = history[i]
          if (!previous.seated || timestamp - previous.time > SETTINGS.seatedStableWindowMs) break
          recentSeated.unshift(previous)
        }
        const stable = recentSeated.length >= 4 &&
          timestamp - recentSeated[0].time >= SETTINGS.seatedStableMs &&
          recentSeated.every((s) =>
            Math.abs(s.angle2D - current.angle2D) <= SETTINGS.seatedMaxAngleVariation &&
            Math.abs(s.centerX - current.centerX) <= SETTINGS.seatedMaxCenterVariation &&
            Math.abs(s.centerY - current.centerY) <= SETTINGS.seatedMaxCenterVariation)
        current.seatedStable = stable
      }

      const references = history.filter((s) =>
        (s.upright || s.seatedStable) && s.time < timestamp &&
        timestamp - s.time <= SETTINGS.referenceWindowMs)
      // A referência recente pode ser em pé OU sentado de forma estável.
      // As mesmas regras de movimento rápido e permanência continuam valendo.
      const reference = references.length >= SETTINGS.minReferenceSamples
        ? references.at(-1) : null

      metrics = { ...blank(), angle: current.angle2D, spatialTilt: current.angle3D }

      if (!reference) {
        reason = 'Aguardando postura em pé ou sentada estável como referência'
        return result(timestamp)
      }

      const elapsed = (timestamp - reference.time) / 1000
      if (elapsed <= 0) return result(timestamp)
      const angleChange = Math.max(0, current.angle2D - reference.angle2D)
      const angularSpeed = angleChange / elapsed
      const shoulderDrop = current.shoulderY - reference.shoulderY
      const centerDrop = current.centerY - reference.centerY
      const angle3DChange = current.angle3D == null || reference.angle3D == null
        ? null : Math.max(0, current.angle3D - reference.angle3D)
      const angularSpeed3D = angle3DChange == null ? 0 : angle3DChange / elapsed
      const scaleChangePct = (current.scale / reference.scale - 1) * 100

      // Picos entre quadros recentes; úteis quando a queda é mais rápida
      // do que a janela média de avaliação.
      let peakSpeed = 0
      for (let i = 1; i < history.length; i++) {
        const a = history[i - 1]
        const b = history[i]
        const seconds = (b.time - a.time) / 1000
        if (seconds <= 0 || seconds > 0.55) continue
        peakSpeed = Math.max(peakSpeed, (b.angle2D - a.angle2D) / seconds)
      }

      metrics = {
        angle: current.angle2D,
        angleChange,
        angularSpeed,
        peakAngularSpeed: Math.max(0, peakSpeed),
        shoulderDrop,
        centerDrop,
        spatialTilt: current.angle3D,
        spatialAngleChange: angle3DChange,
        scaleChangePct,
        trigger: null,
      }

      const rapidTilt2D = current.angle2D >= SETTINGS.candidateAngle2D &&
        angleChange >= SETTINGS.minAngleChange2D &&
        (angularSpeed >= SETTINGS.minAngularSpeed2D || peakSpeed >= 70)

      const rapidTilt3D = current.angle3D != null &&
        current.angle3D >= SETTINGS.candidateAngle3D &&
        angle3DChange >= SETTINGS.minAngleChange3D &&
        angularSpeed3D >= SETTINGS.minAngularSpeed3D

      // Descida rápida pode detectar movimentos frontais que parecem
      // verticais no vídeo. Não depende de o tronco ficar horizontal.
      const rapidDrop = (
        centerDrop >= SETTINGS.minCenterDrop &&
        centerDrop / elapsed >= SETTINGS.minCenterSpeed
      ) || (
        shoulderDrop >= SETTINGS.minShoulderDrop &&
        shoulderDrop / elapsed >= SETTINGS.minShoulderSpeed
      )

      // Evita que abaixar rapidamente para agachar/sentar abra
      // uma suspeita quando as pernas flexionadas estão visíveis.
      if (looksLikeControlledBend(current)) {
        reason = 'Agachamento ou postura sentada provável; movimento descartado'
        return result(timestamp)
      }

      if (rapidTilt2D || rapidTilt3D || rapidDrop) {
        const trigger = rapidTilt2D ? 'Inclinação rápida 2D'
          : rapidTilt3D ? 'Inclinação espacial 3D'
            : 'Descida corporal rápida'
        state = 'verificando'
        candidate = {
          startedAt: timestamp,
          movementAt: new Date().toISOString(),
          confirmedAt: null,
          reference,
          lowSince: null,
          lastLowAt: null,
          trigger,
          // Só usa a trajetória espacial como sinal de queda vertical
          // quando ela é abrupta e o tronco ainda estava pouco inclinado
          // em 2D; a estimativa 3D não é um sensor de gravidade.
          verticalImpact: rapidTilt3D &&
            current.angle2D < 45 &&
            current.angle3D >= SETTINGS.verticalImpactAngle3D &&
            centerDrop / reference.scale >= SETTINGS.verticalDropTorso,
          recoverySamples: 0,
        }
        metrics.trigger = trigger
        reason = `${trigger}: verificando permanência`
        return result(timestamp)
      }

      if (current.label === 'Deitado (estimativa)') {
        reason = 'Postura deitada sem movimento brusco anterior'
      } else {
        reason = 'Monitoramento normal: sem transição rápida'
      }
      return result(timestamp)
    }

    // Estado 'verificando': não exigimos que a pessoa esteja na
    // horizontal 2D. Uma posição baixa após a descida também conta.
    const reference = candidate.reference
    const drop = current.centerY - reference.centerY
    const shoulderDrop = current.shoulderY - reference.shoulderY
    const dropTorso = drop / reference.scale
    const shoulderDropTorso = shoulderDrop / reference.scale
    const verticalLow = candidate.verticalImpact &&
      current.angle3D != null &&
      current.angle3D >= SETTINGS.verticalHoldAngle3D &&
      dropTorso >= SETTINGS.verticalDropTorso
    const low = current.angle2D >= SETTINGS.lowAngle2D ||
      (current.angle3D != null && current.angle3D >= SETTINGS.lowAngle3D) ||
      drop >= SETTINGS.lowCenterDrop ||
      shoulderDrop >= SETTINGS.lowShoulderDrop ||
      verticalLow

    metrics = {
      ...metrics,
      angle: current.angle2D,
      spatialTilt: current.angle3D,
      shoulderDrop,
      centerDrop: drop,
      trigger: candidate.trigger,
    }

    // Se voltou para altura e ângulo anteriores, não houve persistência.
    const recovered = current.upright && !low
    // Um rótulo "sentado" não prova recuperação após uma descida
    // grande: em quedas a pose frequentemente parece sentada no chão.
    // Mantém a proteção aos agachamentos genuínos sem ignorar o histórico.
    const deepDrop = dropTorso >= SETTINGS.deepDropTorso
    const safelySeated = looksLikeControlledBend(current) &&
      !deepDrop && !verticalLow

    if (recovered || safelySeated) {
      candidate.recoverySamples += 1
      if (candidate.recoverySamples >= 2) {
        clear('Postura recuperada; movimento descartado')
      } else {
        reason = 'Verificando recuperação da postura'
      }
      return result(timestamp)
    }
    candidate.recoverySamples = 0

    if (timestamp - candidate.startedAt > SETTINGS.maxVerifyMs) {
      clear('Movimento não permaneceu em condição suspeita')
      return result(timestamp)
    }

    if (low) {
      if (candidate.lastLowAt != null &&
        timestamp - candidate.lastLowAt > SETTINGS.maxLowSampleGapMs) {
        candidate.lowSince = timestamp
      }
      candidate.lowSince ??= timestamp
      candidate.lastLowAt = timestamp
    } else if (candidate.lastLowAt == null ||
      timestamp - candidate.lastLowAt > SETTINGS.maxLowSampleGapMs) {
      // Um único quadro oscilante não descarta toda a permanência.
      candidate.lowSince = null
      candidate.lastLowAt = null
    }

    if (candidate.lowSince != null &&
      timestamp - candidate.lowSince >= SETTINGS.lowHoldMs) {
      // Uma inclinação 2D rápida seguida de horizontalidade pode ser
      // simplesmente deitar na cama. Sem deslocamento corporal suficiente
      // não a tratamos, por si só, como queda confirmada. Quedas frontais
      // com descida e o perfil espacial/vertical seguem elegíveis.
      const tiltOnlyWithoutDrop = candidate.trigger === 'Inclinação rápida 2D' &&
        dropTorso < SETTINGS.minConfirmDropTorso2D &&
        shoulderDropTorso < SETTINGS.minConfirmShoulderTorso2D
      if (tiltOnlyWithoutDrop) {
        clear('Inclinação sem descida corporal suficiente para confirmar queda')
        return result(timestamp)
      }
      state = 'suspeita'
      candidate.confirmedAt = new Date().toISOString()
      candidate.confirmedTimestamp = timestamp
      reason = 'Suspeita: movimento rápido seguido de permanência em posição baixa/inclinada'
      return result(timestamp)
    }

    reason = low
      ? `${candidate.trigger}: verificando estabilidade da posição`
      : 'Movimento rápido observado; aguardando posição final'
    return result(timestamp)
  }

  return { update, dismiss, reset }
}
