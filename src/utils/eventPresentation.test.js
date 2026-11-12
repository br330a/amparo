import test from 'node:test'
import assert from 'node:assert/strict'
import {
  eventStatusLabel,
  eventTypeLabel,
  eventSourceLabel,
  formatEventDate,
  filterEvents,
} from './eventPresentation.js'

const events = [
  {
    id: '1',
    event_type: 'teste_manual',
    status: 'pendente',
    source: 'manual',
    description: 'Verificação de rotina',
    occurred_at: '2026-11-10T12:00:00.000Z',
  },
  {
    id: '2',
    event_type: 'suspeita_queda',
    status: 'falso_alarme',
    source: 'camera',
    description: 'Pessoa está bem',
    occurred_at: '2026-11-10T13:00:00.000Z',
  },
]

test('exibe rótulos de eventos, origens e status conhecidos', () => {
  assert.equal(eventStatusLabel('falso_alarme'), 'Falso alarme')
  assert.equal(eventTypeLabel('suspeita_queda'), 'Suspeita de queda')
  assert.equal(eventSourceLabel('manual'), 'Registro manual')
})

test('rótulos desconhecidos não expõem valores internos', () => {
  assert.equal(eventStatusLabel('outro'), 'Não identificado')
  assert.equal(eventTypeLabel('outro'), 'Evento')
  assert.equal(eventSourceLabel('outro'), 'Origem desconhecida')
})

test('formata datas em português e trata datas inválidas', () => {
  assert.match(formatEventDate('2026-11-10T12:00:00.000Z'), /10\/11\/2026/)
  assert.equal(formatEventDate('inválida'), 'Data indisponível')
})

test('filtra por status sem afetar os demais eventos', () => {
  assert.deepEqual(filterEvents(events, { status: 'pendente' }).map((event) => event.id), ['1'])
  assert.equal(filterEvents(events).length, 2)
})

test('busca ignora maiúsculas e acentos', () => {
  assert.deepEqual(filterEvents(events, { search: 'VERIFICACAO' }).map((event) => event.id), ['1'])
  assert.deepEqual(filterEvents(events, { search: 'suspeita de queda' }).map((event) => event.id), ['2'])
})

test('combina busca e status e mantém o conjunto original intacto', () => {
  const result = filterEvents(events, { status: 'falso_alarme', search: 'pessoa' })
  assert.deepEqual(result.map((event) => event.id), ['2'])
  assert.equal(events.length, 2)
})
