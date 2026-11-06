
import PoseCamera from '../components/PoseCamera'

export default function HomePage() {
  return (
    <main className="min-h-screen bg-slate-50 px-5 py-10">
      <div className="mx-auto max-w-3xl">
        <header className="mb-8">
          <span className="text-sm font-semibold text-blue-700">
            Global Solution FIAP 2026.2
          </span>

          <h1 className="mt-3 text-4xl font-bold text-slate-900">
            Amparo
          </h1>

          <p className="mt-3 text-slate-600">
            Sistema experimental de monitoramento de
            possíveis quedas por visão computacional.
          </p>
        </header>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          <h2 className="mb-5 text-xl font-semibold text-slate-900">
            Reconhecimento corporal
          </h2>

          <PoseCamera />
        </section>
      </div>
    </main>
  )
}
