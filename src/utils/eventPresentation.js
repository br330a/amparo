// Textos e filtros do histórico, sem dependência do React ou do Supabase.
export const EVENT_STATUSES = [
  { value: 'pendente', label: 'Pendente' },
  { value: 'verificado', label: 'Verificado' },
  { value: 'resolvido', label: 'Resolvido' },
  { value: 'falso_alarme', label: 'Falso alarme' },
]

const STATUS_LABELS = Object.fromEntries(
  EVENT_STATUSES.map(({ value, label }) => [value, label]),
)

const EVENT_TYPE_LABELS = {
  teste_manual: 'Teste manual',
  suspeita_queda: 'Suspeita de queda',
}

const SOURCE_LABELS = {
  manual: 'Registro manual',
  camera: 'Câmera',
}

export function eventStatusLabel(status) {
  return STATUS_LABELS[status] ?? 'Não identificado'
}

export function eventTypeLabel(eventType) {
  return EVENT_TYPE_LABELS[eventType] ?? 'Evento'
}

export function eventSourceLabel(source) {
  return SOURCE_LABELS[source] ?? 'Origem desconhecida'
}

export function formatEventDate(dateString) {
  const date = new Date(dateString)
  if (Number.isNaN(date.getTime())) return 'Data indisponível'
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR')
}

export function filterEvents(events, { status = 'todos', search = '' } = {}) {
  const query = normalizeText(search.trim())
  return events.filter((event) => {
    if (status !== 'todos' && event.status !== status) return false
    if (!query) return true

    const text = [
      event.description,
      eventTypeLabel(event.event_type),
      eventStatusLabel(event.status),
      eventSourceLabel(event.source),
      formatEventDate(event.occurred_at),
    ].join(' ')

    return normalizeText(text).includes(query)
  })
}
