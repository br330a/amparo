const AREAS = [
  { id: 'dashboard', label: 'Visão geral' },
  { id: 'camera', label: 'Monitoramento' },
  { id: 'history', label: 'Histórico' },
  { id: 'videos', label: 'Laboratório' },
]

export default function AppNavigation({ activeArea, onNavigate }) {
  return (
    <nav aria-label="Áreas do Amparo" className="mb-5 grid grid-cols-2 gap-2 sm:mb-6 md:flex md:flex-wrap">
      {AREAS.map(({ id, label }) => {
        const active = activeArea === id
        return (
          <button
            key={id}
            type="button"
            aria-current={active ? 'page' : undefined}
            onClick={() => onNavigate(id)}
            className={`min-h-12 min-w-0 rounded-xl border px-3 py-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 motion-reduce:transition-none sm:px-5 ${active
              ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
              : 'border-slate-200 bg-white text-slate-700 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-900'}`}
          >
            {label}
          </button>
        )
      })}
    </nav>
  )
}
