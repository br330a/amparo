// Indicadores derivados somente dos registros carregados pelo histórico.
// A API consulta até 100 eventos; estes números NÃO são totais globais do banco.
export function summarizeDashboard(events) {
  if (!Array.isArray(events)) {
    throw new TypeError('Os eventos devem ser uma lista.')
  }

  return events.reduce((summary, event) => {
    summary.total += 1
    if (event.event_type === 'suspeita_queda') summary.suspected += 1
    if (event.status === 'pendente') summary.pending += 1
    if (event.status === 'resolvido') summary.resolved += 1
    return summary
  }, { total: 0, suspected: 0, pending: 0, resolved: 0 })
}

export function selectRecentEvents(events, limit = 5) {
  if (!Array.isArray(events)) {
    throw new TypeError('Os eventos devem ser uma lista.')
  }
  if (!Number.isInteger(limit) || limit < 1) {
    throw new RangeError('O limite deve ser um inteiro positivo.')
  }

  // Copia o array para não modificar o estado gerenciado pelo hook.
  return [...events]
    .sort((a, b) => Date.parse(b.occurred_at) - Date.parse(a.occurred_at))
    .slice(0, limit)
}
