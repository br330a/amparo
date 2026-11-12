import {
  eventSourceLabel,
  eventStatusLabel,
  eventTypeLabel,
  formatEventDate,
} from '../../utils/eventPresentation.js'

const STATUS_COLORS = {
  pendente: 'bg-amber-50 text-amber-800 ring-amber-200',
  verificado: 'bg-blue-50 text-blue-800 ring-blue-200',
  resolvido: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  falso_alarme: 'bg-slate-100 text-slate-700 ring-slate-200',
}

export default function RecentEvents({ events, loaded, loading, error, onOpenHistory }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-labelledby="recent-events-title">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-5 sm:px-6">
        <div>
          <h3 id="recent-events-title" className="text-lg font-semibold text-slate-900">Últimos registros</h3>
          <p className="mt-1 text-sm text-slate-500">Eventos salvos na sua sessão do Supabase.</p>
        </div>
        <button
          type="button"
          onClick={onOpenHistory}
          className="min-h-11 rounded-lg px-3 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          Abrir histórico
        </button>
      </div>

      {!loaded && loading ? (
        <div className="px-6 py-12 text-center text-sm text-slate-600" role="status">
          Buscando eventos no Supabase...
        </div>
      ) : !loaded ? (
        <div className="px-6 py-12 text-center text-sm text-slate-600">
          {error ? 'Não foi possível carregar os registros. Tente atualizar os dados.' : 'Preparando consulta dos eventos...'}
        </div>
      ) : events.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <p className="font-semibold text-slate-800">Nenhum evento registrado</p>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
            Quando houver registros de teste no Histórico, eles aparecerão aqui.
            Suspeitas identificadas durante o monitoramento também podem aparecer aqui.
          </p>
          <button
            type="button"
            onClick={onOpenHistory}
            className="mt-4 min-h-11 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            Abrir histórico
          </button>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100" aria-label="Cinco eventos mais recentes">
          {events.map((event) => (
            <li key={event.id} className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
              <div className="min-w-0">
                <p className="font-semibold text-slate-900">{eventTypeLabel(event.event_type)}</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  <time dateTime={event.occurred_at}>{formatEventDate(event.occurred_at)}</time>
                  {' · '}{eventSourceLabel(event.source)}
                </p>
                {event.description && (
                  <p className="mt-1.5 line-clamp-2 break-words text-sm text-slate-600">{event.description}</p>
                )}
              </div>
              <span className={`w-fit shrink-0 rounded-full px-3 py-1 text-xs font-semibold ring-1 ${STATUS_COLORS[event.status] ?? STATUS_COLORS.pendente}`}>
                {eventStatusLabel(event.status)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
