
export default function HomePage() {
  return (
    <main className="min-h-screen bg-slate-50 px-6 py-16">
      <div className="mx-auto max-w-4xl">
        <span className="text-sm font-semibold text-blue-700">
          Global Solution FIAP 2026.2
        </span>

        <h1 className="mt-4 text-5xl font-bold text-slate-900">
          Amparo
        </h1>

        <p className="mt-4 max-w-2xl text-lg text-slate-600">
          Sistema experimental de monitoramento de
          possíveis quedas utilizando inteligência artificial.
        </p>

        <section className="mt-12 rounded-2xl border border-slate-200 bg-white p-8">
          <h2 className="text-xl font-semibold text-slate-900">
            Monitoramento
          </h2>

          <p className="mt-3 text-slate-600">
            O reconhecimento corporal por câmera será
            implementado nas próximas etapas.
          </p>

          <div className="mt-6 inline-flex rounded-full bg-amber-100 px-4 py-2 text-sm font-medium text-amber-800">
            Monitoramento ainda não iniciado
          </div>
        </section>
      </div>
    </main>
  )
}
