import { useCallback, useEffect, useReducer, useRef } from 'react'
import {
  createEvent as apiCreateEvent,
  deleteEvent as apiDeleteEvent,
  listEvents as apiListEvents,
  updateEvent as apiUpdateEvent,
} from '../services/eventsApi.js'
import { eventsReducer, initialEventsState } from './eventsReducer.js'

function errorMessage(error) {
  return error instanceof Error ? error.message : 'Não foi possível concluir a operação.'
}

// Estado e operações do histórico. As ações retornam null em caso de falha;
// a mensagem de erro fica disponível em `error` para a interface.
export function useEvents({ limit = 100, autoLoad = true } = {}) {
  const [state, dispatch] = useReducer(eventsReducer, initialEventsState)
  const mountedRef = useRef(false)
  const requestRef = useRef(0)
  const savingRef = useRef(false)

  const refresh = useCallback(async () => {
    if (savingRef.current) return null

    const request = ++requestRef.current
    dispatch({ type: 'load/start' })

    try {
      const events = await apiListEvents({ limit })
      if (mountedRef.current && request === requestRef.current) {
        dispatch({ type: 'load/success', events })
      }
      return events
    } catch (error) {
      if (mountedRef.current && request === requestRef.current) {
        dispatch({ type: 'load/error', message: errorMessage(error) })
      }
      return null
    }
  }, [limit])

  useEffect(() => {
    mountedRef.current = true
    if (autoLoad) void refresh()

    return () => {
      mountedRef.current = false
      // Ignora carregamentos iniciados antes do desmontar/trocar de página.
      requestRef.current += 1
    }
  }, [autoLoad, refresh])

  const mutate = useCallback(async (type, operation) => {
    // Evita duplo clique em salvar/excluir, sem duplicar eventos.
    if (savingRef.current) return null
    savingRef.current = true
    // Uma consulta anterior não pode substituir uma alteração recente.
    requestRef.current += 1
    dispatch({ type: 'mutation/start' })

    try {
      const result = await operation()
      if (mountedRef.current) {
        dispatch(type === 'delete'
          ? { type: 'mutation/delete', id: result }
          : { type: `mutation/${type}`, event: result })
      }
      return result
    } catch (error) {
      if (mountedRef.current) {
        dispatch({ type: 'mutation/error', message: errorMessage(error) })
      }
      return null
    } finally {
      savingRef.current = false
    }
  }, [])

  const createEvent = useCallback(
    (values) => mutate('create', () => apiCreateEvent(values)),
    [mutate],
  )

  const updateEvent = useCallback(
    (id, changes) => mutate('update', () => apiUpdateEvent(id, changes)),
    [mutate],
  )

  const deleteEvent = useCallback(
    (id) => mutate('delete', () => apiDeleteEvent(id)),
    [mutate],
  )

  const clearError = useCallback(() => dispatch({ type: 'error/clear' }), [])

  return {
    ...state,
    refresh,
    createEvent,
    updateEvent,
    deleteEvent,
    clearError,
  }
}
