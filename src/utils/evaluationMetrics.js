// Métricas calculadas por VÍDEO, não por frame. Cada arquivo deve ter
// um único evento principal e um rótulo informado pelo avaliador.
export const SCENARIOS = [
  { value: 'queda_frente', label: 'Queda simulada — frente', expectedFall: true },
  { value: 'queda_costas', label: 'Queda simulada — costas', expectedFall: true },
  { value: 'queda_lado', label: 'Queda simulada — lateral', expectedFall: true },
  { value: 'queda_cadeira', label: 'Queda simulada — cadeira', expectedFall: true },
  { value: 'queda_mesmo_lugar', label: 'Queda simulada — no mesmo lugar', expectedFall: true },
  { value: 'sentar', label: 'Sentar normalmente', expectedFall: false },
  { value: 'agachar', label: 'Agachar', expectedFall: false },
  { value: 'deitar', label: 'Deitar devagar', expectedFall: false },
  { value: 'caminhar', label: 'Caminhar', expectedFall: false },
  { value: 'outro', label: 'Outro movimento cotidiano', expectedFall: false },
]

export function summarizeVideoEvaluation({
  frames,
  expectedFall,
  durationSeconds,
  eventTimeSeconds = null,
}) {
  if (!Array.isArray(frames) || frames.length === 0) {
    throw new Error('Nenhum quadro foi analisado.')
  }

  const firstAlarm = frames.find((frame) => frame.fallState === 'suspeita')
  const detectedFall = Boolean(firstAlarm)
  const trackedFrames = frames.filter((frame) => frame.personDetected).length
  const validInferenceTimes = frames
    .map((frame) => frame.inferenceMs)
    .filter((value) => Number.isFinite(value) && value >= 0)
  const averageInferenceMs = validInferenceTimes.length
    ? validInferenceTimes.reduce((sum, value) => sum + value, 0) / validInferenceTimes.length
    : null
  const sortedTimes = [...validInferenceTimes].sort((a, b) => a - b)
  const p95InferenceMs = sortedTimes.length
    ? sortedTimes[Math.ceil(sortedTimes.length * 0.95) - 1]
    : null
  const duration = Number.isFinite(durationSeconds) && durationSeconds > 0
    ? durationSeconds
    : null

  // Se o vídeo termina durante uma verificação, ainda não sabemos se
  // o detector confirmaria ou descartaria o movimento.
  const finalState = frames.at(-1)?.fallState ?? 'normal'
  const incomplete = !detectedFall && finalState === 'verificando'

  let outcome
  if (incomplete) outcome = 'INC'
  else if (expectedFall && detectedFall) outcome = 'VP'
  else if (expectedFall) outcome = 'FN'
  else if (detectedFall) outcome = 'FP'
  else outcome = 'VN'

  const knownEventTime = Number.isFinite(eventTimeSeconds)
    ? eventTimeSeconds
    : null

  return {
    outcome,
    detectedFall,
    finalState,
    incomplete,
    alertAtSeconds: firstAlarm?.timeSeconds ?? null,
    alertDelaySeconds: firstAlarm && knownEventTime !== null
      ? firstAlarm.timeSeconds - knownEventTime
      : null,
    framesAnalyzed: frames.length,
    trackedFrames,
    trackingPercent: trackedFrames / frames.length * 100,
    sampledFps: duration ? frames.length / duration : null,
    averageInferenceMs,
    p95InferenceMs,
    firstTrigger: firstAlarm?.trigger ?? null,
  }
}

export function summarizeDataset(results) {
  const counts = { VP: 0, VN: 0, FP: 0, FN: 0, INC: 0 }
  let durationWithoutFall = 0

  for (const result of results) {
    const outcome = result.summary?.outcome
    if (Object.hasOwn(counts, outcome)) counts[outcome]++
    if (!result.expectedFall && outcome !== 'INC' && Number.isFinite(result.durationSeconds)) {
      durationWithoutFall += result.durationSeconds
    }
  }

  const sensitivityDenominator = counts.VP + counts.FN
  const specificityDenominator = counts.VN + counts.FP
  const precisionDenominator = counts.VP + counts.FP
  const total = counts.VP + counts.VN + counts.FP + counts.FN
  const evaluated = total + counts.INC

  return {
    ...counts,
    total: evaluated,
    conclusive: total,
    sensitivity: sensitivityDenominator ? counts.VP / sensitivityDenominator : null,
    specificity: specificityDenominator ? counts.VN / specificityDenominator : null,
    precision: precisionDenominator ? counts.VP / precisionDenominator : null,
    accuracy: total ? (counts.VP + counts.VN) / total : null,
    falseAlertsPerMinute: durationWithoutFall > 0
      ? counts.FP / (durationWithoutFall / 60)
      : null,
  }
}
