// Estado puro do histórico, independente do React e do Supabase.
// Permite testar as alterações da lista sem chamar a API.

export const initialEventsState = {
  events: [],
  loading: false,
  saving: false,
  loaded: false,
  error: '',
}

function sortedByDate(events) {
  return [...events].sort((first, second) => (
    Date.parse(second.occurred_at) - Date.parse(first.occurred_at)
  ))
}

export function eventsReducer(state, action) {
  switch (action.type) {
    case 'load/start':
      return { ...state, loading: true, error: '' }

    case 'load/success':
      return {
        ...state,
        events: sortedByDate(action.events),
        loading: false,
        loaded: true,
        error: '',
      }

    case 'load/error':
      return { ...state, loading: false, error: action.message }

    case 'mutation/start':
      return { ...state, loading: false, saving: true, error: '' }

    case 'mutation/create':
      return {
        ...state,
        saving: false,
        events: sortedByDate([
          action.event,
          ...state.events.filter((event) => event.id !== action.event.id),
        ]),
      }

    case 'mutation/update':
      return {
        ...state,
        saving: false,
        events: state.events.map((event) => (
          event.id === action.event.id ? action.event : event
        )),
      }

    case 'mutation/delete':
      return {
        ...state,
        saving: false,
        events: state.events.filter((event) => event.id !== action.id),
      }

    case 'mutation/error':
      return { ...state, saving: false, error: action.message }

    case 'error/clear':
      return { ...state, error: '' }

    default:
      return state
  }
}
