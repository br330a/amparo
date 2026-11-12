import EventCard from './EventCard.jsx'

export default function EventList({ events, disabled, onEdit, onDelete }) {
  if (events.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-5 py-10 text-center">
        <h3 className="text-base font-semibold text-slate-800">Nenhum evento encontrado</h3>
        <p className="mt-2 text-sm text-slate-600">
          Ainda não há registros nesta seleção. Você pode criar um teste manual ou ajustar os filtros.
        </p>
      </div>
    )
  }

  return (
    <ul className="space-y-3" aria-label="Eventos de monitoramento">
      {events.map((event) => (
        <EventCard
          key={event.id}
          event={event}
          disabled={disabled}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </ul>
  )
}
