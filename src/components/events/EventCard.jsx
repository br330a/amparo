import {
  eventSourceLabel,
  eventStatusLabel,
  eventTypeLabel,
  formatEventDate,
} from '../../utils/eventPresentation.js'

const STATUS_COLORS = {
  pendente: 'border-amber-200 bg-amber-50 text-amber-800',
  verificado: 'border-blue-200 bg-blue-50 text-blue-800',
  resolvido: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  falso_alarme: 'border-slate-200 bg-slate-100 text-slate-700',
}

export default function EventCard({ event, disabled = false, onEdit, onDelete }) {
  return (
    <li>
      <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-semibold text-slate-900">
                {eventTypeLabel(event.event_type)}
              </h3>
              <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${STATUS_COLORS[event.status] ?? STATUS_COLORS.pendente}`}>
                {eventStatusLabel(event.status)}
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              <time dateTime={event.occurred_at}>{formatEventDate(event.occurred_at)}</time>
              {' · '}{eventSourceLabel(event.source)}
            </p>
          </div>
          <div className="flex w-full shrink-0 gap-2 sm:w-auto">
            <button
              type="button"
              disabled={disabled}
              onClick={() => onEdit(event)}
              aria-label={`Editar ${eventTypeLabel(event.event_type)} de ${formatEventDate(event.occurred_at)}`}
              className="min-h-11 flex-1 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-50"
            >
              Editar
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onDelete(event)}
              aria-label={`Excluir ${eventTypeLabel(event.event_type)} de ${formatEventDate(event.occurred_at)}`}
              className="min-h-11 flex-1 rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 disabled:opacity-50"
            >
              Excluir
            </button>
          </div>
        </div>
        {event.description && (
          <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700">
            {event.description}
          </p>
        )}
      </article>
    </li>
  )
}
