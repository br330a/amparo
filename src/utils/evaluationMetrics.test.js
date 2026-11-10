import test from 'node:test'
import assert from 'node:assert/strict'
import {
  SCENARIOS,
  summarizeVideoEvaluation,
  summarizeDataset,
} from './evaluationMetrics.js'

const frames = [
  { timeSeconds: 0, personDetected: true, inferenceMs: 10, fallState: 'normal' },
  { timeSeconds: 0.12, personDetected: false, inferenceMs: 14, fallState: 'verificando' },
  { timeSeconds: 0.24, personDetected: true, inferenceMs: 12, fallState: 'suspeita', trigger: 'Inclinação rápida 2D' },
]

function record(outcome, expectedFall = false, durationSeconds = 10) {
  return { summary: { outcome }, expectedFall, durationSeconds }
}

test('há rótulos de queda e de movimentos cotidianos', () => {
  assert.ok(SCENARIOS.some((scenario) => scenario.expectedFall))
  assert.ok(SCENARIOS.some((scenario) => !scenario.expectedFall))
  assert.equal(new Set(SCENARIOS.map((scenario) => scenario.value)).size, SCENARIOS.length)
  assert.equal(SCENARIOS.find((scenario) => scenario.value === 'queda_mesmo_lugar')?.expectedFall, true)
})

test('queda identificada é verdadeiro positivo, com momento e atraso', () => {
  const summary = summarizeVideoEvaluation({
    frames, expectedFall: true, durationSeconds: 1,
    eventTimeSeconds: 0.12,
  })
  assert.equal(summary.outcome, 'VP')
  assert.equal(summary.detectedFall, true)
  assert.ok(Math.abs(summary.alertDelaySeconds - 0.12) < 0.0001)
  assert.equal(summary.firstTrigger, 'Inclinação rápida 2D')
  assert.equal(summary.framesAnalyzed, 3)
  assert.ok(Math.abs(summary.trackingPercent - 66.6666667) < 0.0001)
  assert.equal(summary.averageInferenceMs, 12)
  assert.equal(summary.p95InferenceMs, 14)
})

test('queda não identificada é falso negativo', () => {
  const summary = summarizeVideoEvaluation({
    frames: frames.slice(0, 1), expectedFall: true, durationSeconds: 1,
  })
  assert.equal(summary.outcome, 'FN')
  assert.equal(summary.alertAtSeconds, null)
  assert.equal(summary.alertDelaySeconds, null)
})

test('movimento normal que dispara alerta é falso positivo', () => {
  const summary = summarizeVideoEvaluation({
    frames, expectedFall: false, durationSeconds: 1,
  })
  assert.equal(summary.outcome, 'FP')
})

test('movimento normal sem alerta é verdadeiro negativo', () => {
  const summary = summarizeVideoEvaluation({
    frames: frames.slice(0, 1), expectedFall: false, durationSeconds: 1,
  })
  assert.equal(summary.outcome, 'VN')
})

test('sem anotação do instante não inventa atraso', () => {
  const summary = summarizeVideoEvaluation({
    frames, expectedFall: true, durationSeconds: 1,
  })
  assert.equal(summary.alertDelaySeconds, null)
})

test('não aceita conjunto de quadros vazio', () => {
  assert.throws(
    () => summarizeVideoEvaluation({ frames: [], expectedFall: false, durationSeconds: 1 }),
    /Nenhum quadro/,
  )
})

test('métricas do conjunto de vídeos usam matriz de confusão', () => {
  const summary = summarizeDataset([
    record('VP', true), record('FN', true), record('VN'), record('FP'),
  ])
  assert.deepEqual(
    [summary.VP, summary.FN, summary.VN, summary.FP, summary.total],
    [1, 1, 1, 1, 4],
  )
  assert.equal(summary.sensitivity, 0.5)
  assert.equal(summary.specificity, 0.5)
  assert.equal(summary.precision, 0.5)
  assert.equal(summary.falseAlertsPerMinute, 3)
})

test('não calcula percentuais quando não há exemplos suficientes', () => {
  const summary = summarizeDataset([record('VN', false)])
  assert.equal(summary.sensitivity, null)
  assert.equal(summary.precision, null)
  assert.equal(summary.specificity, 1)
  assert.equal(summarizeDataset([]).accuracy, null)
})


test('não contabiliza como FN/VN um vídeo terminado durante verificação', () => {
  const pending = summarizeVideoEvaluation({
    frames: frames.slice(0, 2), expectedFall: true, durationSeconds: 0.24,
  })
  assert.equal(pending.outcome, 'INC')
  assert.equal(pending.incomplete, true)
  assert.equal(pending.finalState, 'verificando')
  const dataset = summarizeDataset([record('VN'), {summary: pending, expectedFall: true, durationSeconds: 0.24}])
  assert.equal(dataset.INC, 1)
  assert.equal(dataset.total, 2)
  assert.equal(dataset.conclusive, 1)
  assert.equal(dataset.sensitivity, null)
})

test('primeira suspeita confirmada prevalece sobre verificação posterior no fim', () => {
  const summary = summarizeVideoEvaluation({
    frames: [...frames, { timeSeconds: 0.36, personDetected: true, inferenceMs: 14, fallState: 'verificando' }],
    expectedFall: true, durationSeconds: 0.4,
  })
  assert.equal(summary.outcome, 'VP')
  assert.equal(summary.incomplete, false)
})
