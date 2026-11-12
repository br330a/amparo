import test from 'node:test'
import assert from 'node:assert/strict'
import { createFallEventRecorder } from './fallEventRecorder.js'

const firstFall = {
  state: 'suspeita',
  movementAt: '2026-11-11T15:20:01.000Z',
  confirmedAt: '2026-11-11T15:20:02.000Z',
  trigger: 'Descida rápida',
}

function deferred() {
  let resolve
  let reject
  const promise = new Promise((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}

function makeRecorder(overrides = {}) {
  const created = []
  const updated = []
  let sequence = 0
  const recorder = createFallEventRecorder({
    createEvent: overrides.createEvent ?? (async (payload) => {
      created.push(payload)
      sequence += 1
      return { ...payload, id: `id-${sequence}` }
    }),
    updateEvent: overrides.updateEvent ?? (async (id, patch) => {
      updated.push({ id, ...patch })
      return { id, ...patch }
    }),
  })
  return { recorder, created, updated }
}

test('exige funções reais de CRUD', () => {
  assert.throws(() => createFallEventRecorder({}), /createEvent/)
})

test('registra exatamente uma vez enquanto a suspeita persiste', async () => {
  const { recorder, created } = makeRecorder()
  const first = recorder.track(firstFall)
  assert.equal(recorder.track(firstFall), null)
  assert.equal(recorder.track(firstFall), null)
  await first
  assert.equal(created.length, 1)
  assert.equal(created[0].event_type, 'suspeita_queda')
  assert.equal(created[0].source, 'camera')
  assert.equal(created[0].status, 'pendente')
  assert.equal(created[0].occurred_at, firstFall.movementAt)
  assert.match(created[0].description, /Nenhum alerta real foi enviado/)
  assert.equal(Object.hasOwn(created[0], 'user_id'), false)
})

test('uma segunda suspeita após normalização cria outro evento', async () => {
  const { recorder, created } = makeRecorder()
  await recorder.track(firstFall)
  recorder.track({ state: 'verificando' })
  await recorder.track(firstFall)
  assert.equal(created.length, 2)
})

test('reiniciar câmera permite uma nova suspeita sem apagar a anterior', async () => {
  const { recorder, created } = makeRecorder()
  await recorder.track(firstFall)
  recorder.resetTracking()
  await recorder.track(firstFall)
  assert.equal(created.length, 2)
})

test('resposta positiva conclui o evento como resolvido', async () => {
  const { recorder, updated } = makeRecorder()
  await recorder.track(firstFall)
  await recorder.resolve('safe')
  assert.equal(updated.length, 1)
  assert.equal(updated[0].status, 'resolvido')
  assert.match(updated[0].description, /informou que está bem/)
})

test('pedido de ajuda é marcado como verificado, sem alegar acionamento real', async () => {
  const { recorder, updated } = makeRecorder()
  await recorder.track(firstFall)
  await recorder.resolve('help')
  assert.equal(updated[0].status, 'verificado')
  assert.match(updated[0].description, /Nenhuma notificação real foi enviada/)
})

test('ausência de resposta preserva pendência e registra a tentativa', async () => {
  const { recorder, updated } = makeRecorder()
  await recorder.track(firstFall)
  await recorder.resolve('unanswered')
  assert.equal(updated[0].status, 'pendente')
  assert.match(updated[0].description, /duas perguntas/)
})

test('descarte manual é falso alarme', async () => {
  const { recorder, updated } = makeRecorder()
  await recorder.track(firstFall)
  await recorder.resolve('dismissed')
  assert.equal(updated[0].status, 'falso_alarme')
})

test('resposta antes do fim da criação é aplicada depois do INSERT', async () => {
  const insert = deferred()
  const updated = []
  const recorder = createFallEventRecorder({
    createEvent: () => insert.promise,
    updateEvent: async (id, patch) => {
      updated.push({ id, ...patch })
      return { id, ...patch }
    },
  })
  const saved = recorder.track(firstFall)
  const resolved = recorder.resolve('help')
  insert.resolve({ id: 'delayed-id' })
  await Promise.all([saved, resolved])
  assert.equal(updated.length, 1)
  assert.equal(updated[0].id, 'delayed-id')
  assert.equal(updated[0].status, 'verificado')
})

test('somente o primeiro resultado terminal prevalece', async () => {
  const { recorder, updated } = makeRecorder()
  await recorder.track(firstFall)
  await recorder.resolve('safe')
  await recorder.resolve('dismissed')
  await recorder.resolve('help')
  assert.equal(updated.length, 1)
  assert.equal(updated[0].status, 'resolvido')
})

test('não persiste resultado de simulação quando nenhuma queda foi registrada', async () => {
  const { recorder, updated, created } = makeRecorder()
  await recorder.resolve('safe')
  assert.equal(updated.length, 0)
  assert.equal(created.length, 0)
})

test('expõe falha de inserção sem disparar rejeição não tratada', async () => {
  const recorder = createFallEventRecorder({
    createEvent: async () => { throw new Error('sem conexão') },
    updateEvent: async () => { throw new Error('não deveria editar') },
  })
  const notifications = []
  recorder.subscribe((item) => notifications.push(item))
  assert.equal(await recorder.track(firstFall), null)
  assert.equal(notifications.at(-1).kind, 'error')
  assert.match(notifications.at(-1).message, /sem conexão/)
  await recorder.resolve('unanswered')
})

test('expõe falha de atualização e preserva registro criado', async () => {
  const recorder = createFallEventRecorder({
    createEvent: async () => ({ id: 'saved-id' }),
    updateEvent: async () => { throw new Error('falha no update') },
  })
  const notifications = []
  recorder.subscribe((item) => notifications.push(item))
  await recorder.track(firstFall)
  assert.equal(await recorder.resolve('safe'), null)
  assert.equal(notifications.at(-1).kind, 'error')
  assert.match(notifications.at(-1).message, /falha no update/)
})

test('callbacks atrasados de um evento antigo não alteram o indicador de evento atual', async () => {
  const slow = deferred()
  let creations = 0
  const recorder = createFallEventRecorder({
    createEvent: () => ++creations === 1 ? slow.promise : Promise.resolve({ id: 'novo' }),
    updateEvent: async () => ({ id: 'ok' }),
  })
  const notifications = []
  recorder.subscribe((item) => notifications.push(item))
  const pending = recorder.track(firstFall)
  recorder.track({ state: 'normal' })
  await recorder.track({ ...firstFall, movementAt: '2026-11-11T16:00:00.000Z' })
  assert.equal(notifications.at(-1).message, 'Suspeita registrada no histórico.')
  slow.resolve({ id: 'antigo' })
  await pending
  assert.equal(notifications.at(-1).message, 'Suspeita registrada no histórico.')
})

test('rejeita desfecho fora das opções previstas', async () => {
  const { recorder } = makeRecorder()
  assert.throws(() => recorder.resolve('emergencia_real'), /inválido/)
})
