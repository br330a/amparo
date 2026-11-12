// Integração isolada entre o detector e o CRUD. Não altera o algoritmo de quedas.
// Cada entrada no estado "suspeita" produz no máximo um evento de câmera.

const OUTCOMES = {
  safe: {
    status: 'resolvido',
    detail: 'A pessoa informou que está bem após a pergunta do Amparo.',
  },
  help: {
    status: 'verificado',
    detail: 'A pessoa respondeu que precisa de ajuda. Nenhuma notificação real foi enviada.',
  },
  unanswered: {
    status: 'pendente',
    detail: 'Não houve resposta após as duas perguntas. Nenhuma notificação real foi enviada.',
  },
  dismissed: {
    status: 'falso_alarme',
    detail: 'A suspeita foi descartada manualmente no monitoramento.',
  },
}

function eventTimestamp(fall) {
  for (const value of [fall?.movementAt, fall?.confirmedAt]) {
    if (typeof value === 'string' && !Number.isNaN(Date.parse(value))) {
      return new Date(value).toISOString()
    }
  }
  return new Date().toISOString()
}

function descriptionOf(fall) {
  const reason = typeof fall?.trigger === 'string' ? fall.trigger.trim().slice(0, 160) : ''
  return [
    'Suspeita experimental de queda detectada pela câmera.',
    reason ? `Critério: ${reason}.` : '',
    'Nenhum alerta real foi enviado.',
  ].filter(Boolean).join(' ')
}

function messageOf(error) {
  return error instanceof Error ? error.message : 'Erro desconhecido de persistência.'
}

export function createFallEventRecorder({ createEvent, updateEvent }) {
  if (typeof createEvent !== 'function' || typeof updateEvent !== 'function') {
    throw new TypeError('O gravador precisa das funções createEvent e updateEvent.')
  }

  let previousState = 'normal'
  let current = null
  let listener = null
  let status = { kind: 'idle', message: '' }

  function emit(episode, kind, message) {
    if (episode !== current) return
    status = { kind, message }
    listener?.(status)
  }

  async function persistOutcome(episode) {
    if (!episode.saved?.id || !episode.outcome) return null
    if (episode.updatePromise) return episode.updatePromise

    const details = OUTCOMES[episode.outcome]
    emit(episode, 'updating', 'Atualizando o resultado da confirmação no histórico...')

    episode.updatePromise = Promise.resolve()
      .then(() => updateEvent(episode.saved.id, {
        status: details.status,
        description: `${episode.description} ${details.detail}`,
      }))
      .then((updated) => {
        emit(episode, 'saved', 'Resultado da confirmação salvo no histórico.')
        return updated
      })
      .catch((error) => {
        emit(episode, 'error', `Não foi possível atualizar o evento: ${messageOf(error)}`)
        return null
      })

    return episode.updatePromise
  }

  function track(fall) {
    const nextState = fall?.state ?? 'normal'
    const starting = nextState === 'suspeita' && previousState !== 'suspeita'
    previousState = nextState
    if (!starting) return null

    const episode = {
      description: descriptionOf(fall),
      saved: null,
      outcome: null,
      updatePromise: null,
      savePromise: null,
    }
    current = episode
    emit(episode, 'saving', 'Registrando a suspeita de queda no Supabase...')

    episode.savePromise = Promise.resolve()
      .then(() => createEvent({
        event_type: 'suspeita_queda',
        source: 'camera',
        status: 'pendente',
        occurred_at: eventTimestamp(fall),
        description: episode.description,
      }))
      .then(async (saved) => {
        if (!saved?.id) throw new Error('O banco não retornou o identificador do evento.')
        episode.saved = saved
        if (episode.outcome) await persistOutcome(episode)
        else emit(episode, 'saved', 'Suspeita registrada no histórico.')
        return saved
      })
      .catch((error) => {
        emit(episode, 'error', `Não foi possível registrar a suspeita: ${messageOf(error)}`)
        return null
      })

    return episode.savePromise
  }

  function resolve(outcome) {
    if (!Object.hasOwn(OUTCOMES, outcome)) {
      throw new Error('Resultado de confirmação inválido.')
    }
    if (!current) return Promise.resolve(null)
    const episode = current
    // Só a primeira resposta/ação terminal pode definir o resultado.
    if (episode.outcome) return episode.updatePromise ?? episode.savePromise
    episode.outcome = outcome
    if (episode.saved) return persistOutcome(episode)
    // A resposta pode chegar antes de concluir o INSERT.
    return episode.savePromise
  }

  function resetTracking() {
    // Reiniciar a câmera permite uma nova detecção, mas não apaga um registro
    // ainda sendo salvo. Seu status continua a ser confirmado pela API.
    previousState = 'normal'
  }

  function subscribe(callback) {
    listener = callback
    listener?.(status)
    return () => {
      if (listener === callback) listener = null
    }
  }

  return { track, resolve, resetTracking, subscribe }
}
