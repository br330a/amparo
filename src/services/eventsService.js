// Regras do CRUD independentes do SDK. A conexão real é vinculada em eventsApi.js.
// Os registros pertencem à sessão autenticada no Supabase (RLS no banco).

const TABLE = 'monitoring_events'
const FIELDS = 'id,occurred_at,event_type,status,source,description,created_at,updated_at'

const EVENT_TYPES = new Set(['suspeita_queda', 'teste_manual'])
const STATUSES = new Set(['pendente', 'verificado', 'resolvido', 'falso_alarme'])
const SOURCES = new Set(['camera', 'manual'])
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function requirePlainObject(value, fieldName) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`${fieldName} deve ser um objeto.`)
  }
}

function validateChoice(value, choices, fieldName) {
  if (!choices.has(value)) {
    throw new Error(`Valor inválido para ${fieldName}: ${String(value)}.`)
  }
  return value
}

function validateDescription(value) {
  if (typeof value !== 'string') {
    throw new TypeError('A descrição deve ser um texto.')
  }
  const description = value.trim()
  if (description.length > 1000) {
    throw new Error('A descrição deve ter no máximo 1000 caracteres.')
  }
  return description
}

function validateId(id) {
  if (typeof id !== 'string' || !UUID_PATTERN.test(id)) {
    throw new Error('Identificador de evento inválido.')
  }
  return id
}

function validateOccurredAt(value) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error('A data do evento deve ser uma string ISO válida.')
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    throw new Error('Data do evento inválida.')
  }
  return date.toISOString()
}

function checkDbResult(result, action) {
  if (result.error) {
    throw new Error(`Não foi possível ${action}: ${result.error.message || 'erro no Supabase'}.`)
  }
  return result.data
}

// Injeção de dependências: permite testar o serviço sem banco e sem chaves reais.
export function createEventsService({ getClient, ensureSession }) {
  if (typeof getClient !== 'function' || typeof ensureSession !== 'function') {
    throw new TypeError('O serviço requer getClient e ensureSession.')
  }

  async function authenticatedClient() {
    await ensureSession()
    return getClient()
  }

  async function listEvents({ limit = 100 } = {}) {
    if (!Number.isInteger(limit) || limit < 1 || limit > 200) {
      throw new Error('O limite deve ser um número inteiro entre 1 e 200.')
    }
    const client = await authenticatedClient()
    const result = await client
      .from(TABLE)
      .select(FIELDS)
      .order('occurred_at', { ascending: false })
      .limit(limit)
    return checkDbResult(result, 'consultar os eventos')
  }

  async function createEvent(values) {
    requirePlainObject(values, 'Os dados do evento')
    const event_type = validateChoice(values.event_type, EVENT_TYPES, 'event_type')
    const source = validateChoice(values.source, SOURCES, 'source')
    const status = validateChoice(values.status ?? 'pendente', STATUSES, 'status')
    const description = validateDescription(values.description ?? '')
    const occurred_at = validateOccurredAt(values.occurred_at ?? new Date().toISOString())

    // O proprietário é definido no banco com default auth.uid(), nunca pelo cliente.
    const payload = { event_type, source, status, description, occurred_at }
    const client = await authenticatedClient()
    const result = await client.from(TABLE).insert(payload).select(FIELDS).single()
    return checkDbResult(result, 'registrar o evento')
  }

  async function updateEvent(id, changes) {
    validateId(id)
    requirePlainObject(changes, 'As alterações')
    const keys = Object.keys(changes)
    if (!keys.length || keys.some((key) => key !== 'status' && key !== 'description')) {
      throw new Error('Só é permitido alterar status e/ou description.')
    }
    const payload = {}
    if (Object.hasOwn(changes, 'status')) {
      payload.status = validateChoice(changes.status, STATUSES, 'status')
    }
    if (Object.hasOwn(changes, 'description')) {
      payload.description = validateDescription(changes.description)
    }
    const client = await authenticatedClient()
    const result = await client.from(TABLE).update(payload).eq('id', id).select(FIELDS).maybeSingle()
    const event = checkDbResult(result, 'atualizar o evento')
    if (!event) throw new Error('Evento não encontrado ou sem permissão de acesso.')
    return event
  }

  async function deleteEvent(id) {
    validateId(id)
    const client = await authenticatedClient()
    const result = await client.from(TABLE).delete().eq('id', id).select('id').maybeSingle()
    const deleted = checkDbResult(result, 'excluir o evento')
    if (!deleted) throw new Error('Evento não encontrado ou sem permissão de acesso.')
    return deleted.id
  }

  return { listEvents, createEvent, updateEvent, deleteEvent }
}
