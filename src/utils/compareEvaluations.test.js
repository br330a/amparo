import test from 'node:test'
import assert from 'node:assert/strict'
import { compareEvaluations, validateBaselineReport } from './compareEvaluations.js'

function result(fileName, scenario, expectedFall, outcome) {
  return { fileName, scenario, expectedFall, scenarioLabel: scenario, summary: { outcome, alertAtSeconds: 1.2 } }
}

test('compara o mesmo vídeo e mostra divergência', () => {
  const old = [result('clip.mp4', 'queda_frente', true, 'FN')]
  const now = [result('clip.mp4', 'queda_frente', true, 'VP')]
  assert.deepEqual(compareEvaluations(old, now).map((x) => [x.before, x.after, x.changed]), [['FN', 'VP', true]])
})

test('não mistura vídeos com nomes ou rótulos distintos', () => {
  const old = [result('a.mp4', 'agachar', false, 'VN')]
  assert.equal(compareEvaluations(old, [result('b.mp4', 'agachar', false, 'FP')]).length, 0)
  assert.equal(compareEvaluations(old, [result('a.mp4', 'queda_frente', true, 'VP')]).length, 0)
})

test('relatório anterior exige estrutura e resultados válidos', () => {
  const valid = { format: 'amparo-video-evaluation-v1', clips: [result('a.mp4', 'agachar', false, 'VN')] }
  assert.equal(validateBaselineReport(valid), true)
  assert.equal(validateBaselineReport({ format: 'desconhecido', clips: [] }), false)
  assert.equal(validateBaselineReport({ format: 'amparo-video-evaluation-v1', clips: [{}] }), false)
})


test('aceita relatórios novos, inclusive resultados inconclusivos', () => {
  const valid = {format: 'amparo-video-evaluation-v2', clips: [result('a.mp4', 'queda_frente', true, 'INC')]}
  assert.equal(validateBaselineReport(valid), true)
})
