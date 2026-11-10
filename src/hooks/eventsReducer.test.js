import test from 'node:test'
import assert from 'node:assert/strict'
import { eventsReducer, initialEventsState } from './eventsReducer.js'

const FIRST = { id: 'a', occurred_at: '2026-11-10T08:00:00.000Z', status: 'pendente' }
const SECOND = { id: 'b', occurred_at: '2026-11-10T10:00:00.000Z', status: 'pendente' }

function reduce(...actions) {
  return actions.reduce(eventsReducer, initialEventsState)
}

test('inicia sem eventos, sem carregamento e sem erro', () => {
  assert.deepEqual(initialEventsState, {
    events: [], loading: false, saving: false, loaded: false, error: '',
  })
})

test('inicia carregamento e limpa erro anterior', () => {
  const state = reduce(
    { type: 'load/error', message: 'Sem conexão' },
    { type: 'load/start' },
  )
  assert.equal(state.loading, true)
  assert.equal(state.error, '')
})

test('carrega e ordena os eventos por data decrescente', () => {
  const state = reduce(
    { type: 'load/start' },
    { type: 'load/success', events: [FIRST, SECOND] },
  )
  assert.deepEqual(state.events.map(({ id }) => id), ['b', 'a'])
  assert.equal(state.loading, false)
  assert.equal(state.loaded, true)
})

test('lista vazia é carregada com sucesso', () => {
  const state = reduce({ type: 'load/success', events: [] })
  assert.deepEqual(state.events, [])
  assert.equal(state.loaded, true)
})

test('falha de leitura mantém últimos registros e permite tentar novamente', () => {
  const state = reduce(
    { type: 'load/success', events: [FIRST] },
    { type: 'load/start' },
    { type: 'load/error', message: 'Erro de conexão' },
  )
  assert.deepEqual(state.events, [FIRST])
  assert.equal(state.error, 'Erro de conexão')
  assert.equal(state.loading, false)
})

test('cria registro localmente após sucesso da API, em ordem cronológica', () => {
  const state = reduce(
    { type: 'load/success', events: [FIRST] },
    { type: 'mutation/start' },
    { type: 'mutation/create', event: SECOND },
  )
  assert.deepEqual(state.events.map(({ id }) => id), ['b', 'a'])
  assert.equal(state.saving, false)
})

test('não duplica eventos com mesmo id ao aplicar criação', () => {
  const state = reduce(
    { type: 'load/success', events: [FIRST] },
    { type: 'mutation/create', event: { ...FIRST, status: 'resolvido' } },
  )
  assert.equal(state.events.length, 1)
  assert.equal(state.events[0].status, 'resolvido')
})

test('atualiza apenas o evento escolhido', () => {
  const state = reduce(
    { type: 'load/success', events: [FIRST, SECOND] },
    { type: 'mutation/update', event: { ...FIRST, status: 'resolvido' } },
  )
  assert.equal(state.events.find((event) => event.id === 'a').status, 'resolvido')
  assert.equal(state.events.find((event) => event.id === 'b').status, 'pendente')
})

test('exclui apenas o evento escolhido', () => {
  const state = reduce(
    { type: 'load/success', events: [FIRST, SECOND] },
    { type: 'mutation/delete', id: 'a' },
  )
  assert.deepEqual(state.events.map(({ id }) => id), ['b'])
})

test('falha de gravação conserva registros e permite nova tentativa', () => {
  const state = reduce(
    { type: 'load/success', events: [FIRST] },
    { type: 'mutation/start' },
    { type: 'mutation/error', message: 'Permissão negada' },
  )
  assert.deepEqual(state.events, [FIRST])
  assert.equal(state.saving, false)
  assert.equal(state.error, 'Permissão negada')
})

test('limpar erro não apaga os registros', () => {
  const state = reduce(
    { type: 'load/success', events: [FIRST] },
    { type: 'mutation/error', message: 'Falha' },
    { type: 'error/clear' },
  )
  assert.equal(state.error, '')
  assert.deepEqual(state.events, [FIRST])
})

test('ação desconhecida preserva o estado', () => {
  const state = reduce({ type: 'load/success', events: [FIRST] })
  assert.equal(eventsReducer(state, { type: 'desconhecida' }), state)
})

test('mutação interrompe carregamento anterior para evitar indicador preso', () => {
  const state = reduce({ type: 'load/start' }, { type: 'mutation/start' })
  assert.equal(state.loading, false)
  assert.equal(state.saving, true)
})
