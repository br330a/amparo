import test from 'node:test'
import assert from 'node:assert/strict'
import { selectRecentEvents, summarizeDashboard } from './dashboardMetrics.js'

const events = [
  { id: 'a', occurred_at: '2026-11-08T12:00:00Z', event_type: 'teste_manual', status: 'resolvido' },
  { id: 'b', occurred_at: '2026-11-10T12:00:00Z', event_type: 'suspeita_queda', status: 'pendente' },
  { id: 'c', occurred_at: '2026-11-09T12:00:00Z', event_type: 'suspeita_queda', status: 'verificado' },
  { id: 'd', occurred_at: '2026-11-11T12:00:00Z', event_type: 'teste_manual', status: 'falso_alarme' },
]

test('calcula indicadores a partir dos eventos fornecidos', () => {
  assert.deepEqual(summarizeDashboard(events), {
    total: 4, suspected: 2, pending: 1, resolved: 1,
  })
})

test('não inventa ocorrências quando o histórico está vazio', () => {
  assert.deepEqual(summarizeDashboard([]), {
    total: 0, suspected: 0, pending: 0, resolved: 0,
  })
})

test('eventos de teste manual não são contabilizados como quedas', () => {
  assert.deepEqual(summarizeDashboard([events[0], events[3]]), {
    total: 2, suspected: 0, pending: 0, resolved: 1,
  })
})

test('seleciona os eventos mais recentes independentemente da ordem da API', () => {
  assert.deepEqual(selectRecentEvents(events, 2).map(({ id }) => id), ['d', 'b'])
})

test('ordena eventos sem mutar o array original', () => {
  const original = [...events]
  const recent = selectRecentEvents(events)
  assert.deepEqual(events, original)
  assert.deepEqual(recent.map(({ id }) => id), ['d', 'b', 'c', 'a'])
})

test('lista vazia e limite superior ao tamanho são suportados', () => {
  assert.deepEqual(selectRecentEvents([], 5), [])
  assert.equal(selectRecentEvents(events, 100).length, events.length)
})

test('rejeita entradas e limites inválidos', () => {
  assert.throws(() => summarizeDashboard(null), /lista/)
  assert.throws(() => selectRecentEvents('inadequado'), /lista/)
  assert.throws(() => selectRecentEvents(events, 0), /inteiro positivo/)
  assert.throws(() => selectRecentEvents(events, 2.5), /inteiro positivo/)
})
