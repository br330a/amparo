import StatCard from '../components/dashboard/StatCard.jsx'
import RecentEvents from '../components/dashboard/RecentEvents.jsx'
import { useEvents } from '../hooks/useEvents.js'
import { selectRecentEvents, summarizeDashboard } from '../utils/dashboardMetrics.js'

export default function DashboardPage({ onNavigate, onStartMonitoring }) {
  const { events, loaded, loading, error, refresh } = useEvents()
  const summary = summarizeDashboard(events)
  const recent = selectRecentEvents(events, 5)
  const display = (value) => loaded ? value : '—'

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 px-5 py-7 text-white sm:px-8 sm:py-9" aria-labelledby="dashboard-title">
        <div className="pointer-events-none absolute -right-12 -top-24 h-64 w-64 rounded-full border border-white/10 bg-blue-500/10" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-28 right-24 h-56 w-56 rounded-full border border-white/10" aria-hidden="true" />
        <div className="relative z-10 max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.17em] text-blue-200">Visão geral</p>
          <h2 id="dashboard-title" className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
            Mais clareza para acompanhar cada ocorrência.
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-200 sm:text-base">
            Consulte seus registros e acesse o reconhecimento corporal. O monitoramento só funciona quando a câmera está ativa na aba correspondente.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <button
              type="button"
              onClick={onStartMonitoring}
              className="min-h-12 rounded-lg bg-blue-500 px-5 py-3 text-sm font-bold text-white hover:bg-blue-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              Abrir monitoramento
            </button>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="min-h-12 rounded-lg border border-slate-500 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              Consultar histórico
            </button>
          </div>
        </div>
      </section>

      <section aria-labelledby="dashboard-indicators-title" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 id="dashboard-indicators-title" className="text-lg font-semibold text-slate-900">Indicadores</h3>
            <p className="mt-1 text-xs text-slate-500">Contagem baseada em até 100 registros recentes desta sessão, não no total geral do banco.</p>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => { void refresh() }}
            className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? 'Atualizando...' : 'Atualizar dados'}
          </button>
        </div>
        {error && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            Erro ao consultar o Supabase: {error}
          </p>
        )}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-live="polite">
          <StatCard label="Eventos carregados" value={display(summary.total)} description="Registros de teste ou monitoramento" />
          <StatCard label="Suspeitas de queda" value={display(summary.suspected)} description="Eventos classificados como suspeita" tone="blue" />
          <StatCard label="Pendentes" value={display(summary.pending)} description="Eventos ainda não resolvidos" tone="amber" />
          <StatCard label="Resolvidos" value={display(summary.resolved)} description="Registros marcados como resolvidos" tone="green" />
        </div>
      </section>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(240px,0.42fr)]">
        <RecentEvents
          events={recent}
          loaded={loaded}
          loading={loading}
          error={error}
          onOpenHistory={() => onNavigate('history')}
        />

        <aside className="rounded-2xl border border-blue-100 bg-blue-50/70 p-5 sm:p-6" aria-labelledby="dashboard-about-title">
          <p className="text-xs font-bold uppercase tracking-wider text-blue-700">Sobre o Amparo</p>
          <h3 id="dashboard-about-title" className="mt-3 text-lg font-semibold text-slate-900">Protótipo acadêmico</h3>
          <p className="mt-3 text-sm leading-relaxed text-slate-700">
            A câmera analisa posturas e movimentos no navegador. O histórico registra tanto testes manuais quanto suspeitas confirmadas pelo detector. As respostas por voz são associadas ao evento registrado, sem envio de alertas reais.
          </p>
          <div className="mt-5 border-t border-blue-100 pt-4">
            <p className="text-sm font-semibold text-slate-900">Importante</p>
            <p className="mt-1 text-sm leading-relaxed text-slate-700">
              O sistema não é um dispositivo médico, não garante detectar quedas e não envia alertas reais a familiares ou serviços de emergência.
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}
