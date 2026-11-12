export default function AppHeader() {
  return (
    <header className="mb-6 flex flex-col justify-between gap-5 sm:mb-8 sm:flex-row sm:items-center">
      <div className="flex min-w-0 items-start gap-3 sm:items-center sm:gap-4">
        <div
          aria-hidden="true"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-700 text-2xl font-black tracking-tight text-white shadow-sm shadow-blue-900/20 sm:h-14 sm:w-14"
        >
          A
        </div>
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-blue-700">
            Global Solution · FIAP 2026.2
          </p>
          <h1 className="mt-0.5 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
            Amparo
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-600">
            Monitoramento experimental de possíveis quedas por visão computacional.
          </p>
        </div>
      </div>
      <div className="w-fit shrink-0 rounded-full border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-900">
        Protótipo acadêmico · Sem alertas reais
      </div>
    </header>
  )
}
