import { useState } from 'react'
import { EVENT_STATUSES } from '../../utils/eventPresentation.js'

export default function EventForm({ event = null, saving, onSave, onCancel }) {
  const editing = Boolean(event)
  const [description, setDescription] = useState(event?.description ?? '')
  const [status, setStatus] = useState(event?.status ?? 'pendente')

  function handleSubmit(e) {
    e.preventDefault()
    if (saving) return
    onSave(editing ? { status, description } : { description })
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 sm:p-5">
      <div className="mb-4">
        <h3 className="text-lg font-semibold text-slate-900">
          {editing ? 'Editar evento' : 'Novo teste manual'}
        </h3>
        <p className="mt-1 text-sm text-slate-600">
          {editing
            ? 'Atualize o status ou a observação deste registro.'
            : 'Crie um registro de demonstração. Isso não aciona serviços de emergência.'}
        </p>
      </div>

      {editing && (
        <div className="mb-4">
          <label htmlFor="event-status" className="mb-1.5 block text-sm font-medium text-slate-700">
            Status
          </label>
          <select
            id="event-status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            disabled={saving}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-60 sm:max-w-xs"
          >
            {EVENT_STATUSES.map(({ value, label }) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label htmlFor="event-description" className="mb-1.5 block text-sm font-medium text-slate-700">
          Observação (opcional)
        </label>
        <textarea
          id="event-description"
          rows={3}
          maxLength={1000}
          value={description}
          disabled={saving}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Ex.: simulação concluída durante a apresentação"
          className="w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-slate-900 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-60"
        />
        <p className="mt-1 text-right text-xs text-slate-500">{description.length}/1000 caracteres</p>
      </div>

      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button
          type="button"
          disabled={saving}
          onClick={onCancel}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-50"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-50"
        >
          {saving ? 'Salvando...' : editing ? 'Salvar alterações' : 'Criar registro'}
        </button>
      </div>
    </form>
  )
}
