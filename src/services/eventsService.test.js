import test from 'node:test'
import assert from 'node:assert/strict'
import { createEventsService } from './eventsService.js'

const ID = '11111111-2222-3333-4444-555555555555'
const EVENT = {
  id: ID,
  occurred_at: '2026-11-10T12:30:00.000Z',
  event_type: 'teste_manual',
  status: 'pendente',
  source: 'manual',
  description: 'Teste',
}

function mockService(response = { data: EVENT, error: null }) {
  const calls = []
  const query = {
    select(...args) { calls.push(['select', ...args]); return this },
    insert(...args) { calls.push(['insert', ...args]); return this },
    update(...args) { calls.push(['update', ...args]); return this },
    delete(...args) { calls.push(['delete', ...args]); return this },
    eq(...args) { calls.push(['eq', ...args]); return this },
    order(...args) { calls.push(['order', ...args]); return this },
    limit(...args) { calls.push(['limit', ...args]); return this },
    single() { calls.push(['single']); return Promise.resolve(response) },
    maybeSingle() { calls.push(['maybeSingle']); return Promise.resolve(response) },
    then(resolve, reject) { return Promise.resolve(response).then(resolve, reject) },
  }
  let sessionCalls = 0
  const service = createEventsService({
    ensureSession: async () => { sessionCalls += 1 },
    getClient: () => ({ from(table) { calls.push(['from', table]); return query } }),
  })
  return { service, calls, getSessionCalls: () => sessionCalls }
}

test('lista eventos por data descendente e exige sessão', async () => {
  const mock = mockService({ data: [EVENT], error: null })
  assert.deepEqual(await mock.service.listEvents({ limit: 30 }), [EVENT])
  assert.deepEqual(mock.calls.find(([method]) => method === 'from'), ['from', 'monitoring_events'])
  assert.deepEqual(mock.calls.find(([method]) => method === 'order'), ['order', 'occurred_at', { ascending: false }])
  assert.deepEqual(mock.calls.find(([method]) => method === 'limit'), ['limit', 30])
  assert.equal(mock.getSessionCalls(), 1)
})

test('lista vazia é aceita', async () => {
  const { service } = mockService({ data: [], error: null })
  assert.deepEqual(await service.listEvents(), [])
})

test('não permite limites inválidos sem acessar o banco', async () => {
  const mock = mockService()
  await assert.rejects(mock.service.listEvents({ limit: 201 }), /entre 1 e 200/)
  await assert.rejects(mock.service.listEvents({ limit: 2.5 }), /entre 1 e 200/)
  assert.equal(mock.getSessionCalls(), 0)
})

test('cria evento manual com payload permitido e sem user_id', async () => {
  const mock = mockService()
  assert.deepEqual(await mock.service.createEvent({
    event_type: 'teste_manual',
    source: 'manual',
    description: '  Evento de teste  ',
    occurred_at: '2026-11-10T12:30:00Z',
  }), EVENT)
  const payload = mock.calls.find(([method]) => method === 'insert')[1]
  assert.deepEqual(payload, {
    event_type: 'teste_manual',
    source: 'manual',
    status: 'pendente',
    description: 'Evento de teste',
    occurred_at: '2026-11-10T12:30:00.000Z',
  })
  assert.equal(Object.hasOwn(payload, 'user_id'), false)
})

test('cria suspeita de queda proveniente da câmera', async () => {
  const mock = mockService()
  await mock.service.createEvent({ event_type: 'suspeita_queda', source: 'camera' })
  const payload = mock.calls.find(([method]) => method === 'insert')[1]
  assert.equal(payload.event_type, 'suspeita_queda')
  assert.equal(payload.source, 'camera')
  assert.equal(payload.description, '')
  assert.ok(!Number.isNaN(Date.parse(payload.occurred_at)))
})

test('rejeita tipos, status, descrições e datas inválidos', async () => {
  const mock = mockService()
  const base = { event_type: 'teste_manual', source: 'manual' }
  await assert.rejects(mock.service.createEvent({ ...base, event_type: 'outro' }), /event_type/)
  await assert.rejects(mock.service.createEvent({ ...base, status: 'alerta' }), /status/)
  await assert.rejects(mock.service.createEvent({ ...base, description: 'X'.repeat(1001) }), /1000/)
  await assert.rejects(mock.service.createEvent({ ...base, occurred_at: 'data inválida' }), /Data do evento/)
  assert.equal(mock.getSessionCalls(), 0)
})

test('atualiza somente status e descrição', async () => {
  const mock = mockService()
  await mock.service.updateEvent(ID, { status: 'resolvido', description: '  Verificado  ' })
  assert.deepEqual(mock.calls.find(([method]) => method === 'update'), [
    'update', { status: 'resolvido', description: 'Verificado' },
  ])
  assert.deepEqual(mock.calls.find(([method]) => method === 'eq'), ['eq', 'id', ID])
})

test('não permite alterar proprietário, tipo ou fonte', async () => {
  const mock = mockService()
  await assert.rejects(mock.service.updateEvent(ID, { user_id: ID }), /Só é permitido/)
  await assert.rejects(mock.service.updateEvent(ID, { source: 'camera' }), /Só é permitido/)
  await assert.rejects(mock.service.updateEvent(ID, {}), /Só é permitido/)
  assert.equal(mock.getSessionCalls(), 0)
})

test('exclui pelo id e retorna id excluído', async () => {
  const mock = mockService({ data: { id: ID }, error: null })
  assert.equal(await mock.service.deleteEvent(ID), ID)
  assert.ok(mock.calls.some(([method]) => method === 'delete'))
  assert.deepEqual(mock.calls.find(([method]) => method === 'eq'), ['eq', 'id', ID])
})

test('não afirma sucesso ao editar ou excluir registro inexistente', async () => {
  const mock = mockService({ data: null, error: null })
  await assert.rejects(mock.service.updateEvent(ID, { status: 'resolvido' }), /não encontrado/)
  await assert.rejects(mock.service.deleteEvent(ID), /não encontrado/)
})

test('rejeita id inválido sem consultar a API', async () => {
  const mock = mockService()
  await assert.rejects(mock.service.updateEvent('123', { status: 'resolvido' }), /Identificador/)
  await assert.rejects(mock.service.deleteEvent('123'), /Identificador/)
  assert.equal(mock.getSessionCalls(), 0)
})

test('propaga erro de leitura do Supabase com contexto', async () => {
  const mock = mockService({ data: null, error: { message: 'Permissão negada' } })
  await assert.rejects(mock.service.listEvents(), /Não foi possível consultar os eventos: Permissão negada/)
})

test('interrompe a operação quando a autenticação falha', async () => {
  const service = createEventsService({
    getClient: () => { throw new Error('Não deveria acessar a API') },
    ensureSession: async () => { throw new Error('Sessão indisponível') },
  })
  await assert.rejects(service.listEvents(), /Sessão indisponível/)
})
