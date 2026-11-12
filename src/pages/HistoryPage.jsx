import { useState } from 'react'
import EventForm from '../components/events/EventForm.jsx'
import EventList from '../components/events/EventList.jsx'
import ConfirmDialog from '../components/events/ConfirmDialog.jsx'
import { useEvents } from '../hooks/useEvents.js'
import { EVENT_STATUSES, filterEvents } from '../utils/eventPresentation.js'

export default function HistoryPage() {
  const {
    events,
    loaded,
    loading,
    saving,
    error,
    refresh,
    createEvent,
    updateEvent,
    deleteEvent,
    clearError,
  } = useEvents()

  const [editor, setEditor] = useState(null)
  const [toDelete, setToDelete] = useState(null)
  const [statusFilter, setStatusFilter] = useState('todos')
  const [search, setSearch] = useState('')
  const [feedback, setFeedback] = useState('')

  const visibleEvents = filterEvents(events, { status: statusFilter, search })

  function openCreate() {
    clearError()
    setFeedback('')
    setEditor({ mode: 'create' })
  }

  function openEdit(event) {
    clearError()
    setFeedback('')
    setEditor({ mode: 'edit', event })
  }

  async function handleSave(values) {
    const result = editor.mode === 'create'
      ? await createEvent({ event_type: 'teste_manual', source: 'manual', description: values.description })
      : await updateEvent(editor.event.id, values)

    if (result) {
      setEditor(null)
      setFeedback(editor.mode === 'create' ? 'Registro de teste criado com sucesso.' : 'Evento atualizado com sucesso.')
    }
  }

  function askDelete(event) {
    clearError()
    setFeedback('')
    setToDelete(event)
  }

  async function handleDelete() {
    if (!toDelete) return
    const deletedId = await deleteEvent(toDelete.id)
    if (deletedId) {
      setToDelete(null)
      setFeedback('Evento excluído com sucesso.')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Histórico de eventos</h2>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-600">
            Registros de demonstração armazenados com segurança no Supabase. Aqui você pode consultar, editar e excluir ocorrências.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Cada sessão anônima acessa apenas seus próprios registros; trocar de navegador pode gerar outra sessão.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          disabled={saving || Boolean(editor)}
          className="min-h-12 w-full shrink-0 rounded-lg bg-blue-700 px-4 py-3 text-sm font-semibold text-white sm:w-auto hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-50"
        >
          + Novo teste manual
        </button>
      </div>

      <div className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm leading-relaxed text-blue-900">
        O Amparo é um protótipo experimental. Os registros não representam atendimento médico nem envio de alertas para contatos ou serviços de emergência.
      </div>

      {feedback && (
        <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {feedback}
        </div>
      )}

      {error && !toDelete && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <strong>Não foi possível concluir a operação.</strong> {error}
        </div>
      )}

      {editor && (
        <EventForm
          key={editor.event?.id ?? 'create'}
          event={editor.event ?? null}
          saving={saving}
          onSave={handleSave}
          onCancel={() => { clearError(); setEditor(null) }}
        />
      )}

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(180px,230px)_auto] sm:items-end">
        <div>
          <label htmlFor="history-search" className="mb-1.5 block text-sm font-medium text-slate-700">
            Buscar eventos
          </label>
          <input
            id="history-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Descrição, origem, tipo..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          />
        </div>
        <div>
          <label htmlFor="history-status" className="mb-1.5 block text-sm font-medium text-slate-700">
            Filtrar por status
          </label>
          <select
            id="history-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            <option value="todos">Todos os status</option>
            {EVENT_STATUSES.map(({ value, label }) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
        <button
          type="button"
          disabled={loading || saving}
          onClick={() => { setFeedback(''); void refresh() }}
          className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-50"
        >
          {loading ? 'Atualizando...' : 'Atualizar'}
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium text-slate-700" role="status">
          {loading && !loaded ? 'Carregando eventos...' : `${visibleEvents.length} de ${events.length} registros carregados`}
        </p>
        <p className="text-xs text-slate-500">Exibindo até 100 eventos recentes</p>
      </div>

      {loading && !loaded ? (
        <div className="rounded-xl bg-slate-50 p-8 text-center text-sm text-slate-600" role="status">
          Consultando os registros no Supabase...
        </div>
      ) : !loaded && error ? (
        <div className="rounded-xl bg-slate-50 p-8 text-center text-sm text-slate-600">
          Não foi possível carregar o histórico. Clique em Atualizar para tentar novamente.
        </div>
      ) : (
        <EventList events={visibleEvents} disabled={saving} onEdit={openEdit} onDelete={askDelete} />
      )}

      {toDelete && (
        <ConfirmDialog
          title="Excluir este evento?"
          message="Este registro será removido definitivamente do histórico. Essa ação não pode ser desfeita."
          busy={saving}
          error={error}
          onConfirm={handleDelete}
          onCancel={() => { clearError(); setToDelete(null) }}
        />
      )}
    </div>
  )
}
