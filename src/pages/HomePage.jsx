import { useState } from 'react'
import PoseCamera from '../components/PoseCamera'
import VideoEvaluation from '../components/VideoEvaluation'
import HistoryPage from './HistoryPage.jsx'

const MODES = [
  { id: 'camera', label: 'Monitoramento ao vivo' },
  { id: 'history', label: 'Histórico de eventos' },
  { id: 'videos', label: 'Laboratório de vídeos' },
]

export default function HomePage() {
  const [mode, setMode] = useState('camera')

  return (
    <main className="min-h-screen bg-slate-50 px-5 py-10">
      <div className="mx-auto max-w-5xl">
        <header className="mb-8">
          <span className="text-sm font-semibold text-blue-700">
            Global Solution FIAP 2026.2
          </span>
          <h1 className="mt-3 text-4xl font-bold text-slate-900">Amparo</h1>
          <p className="mt-3 text-slate-600">
            Sistema experimental de monitoramento de possíveis quedas por visão computacional.
          </p>
        </header>

        <nav aria-label="Modo de uso" className="mb-5 flex flex-wrap gap-2">
          {MODES.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={mode === id}
              onClick={() => setMode(id)}
              className={`rounded-lg px-4 py-3 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${mode === id
                ? 'bg-blue-700 text-white' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'}`}
            >
              {label}
            </button>
          ))}
        </nav>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          {mode !== 'history' && (
            <h2 className="mb-5 text-xl font-semibold text-slate-900">
              {mode === 'camera' ? 'Reconhecimento corporal' : 'Avaliação reproduzível de quedas'}
            </h2>
          )}
          {mode === 'camera' && <PoseCamera />}
          {mode === 'history' && <HistoryPage />}
          <div hidden={mode !== 'videos'}>
            <VideoEvaluation active={mode === 'videos'} />
          </div>
        </section>
      </div>
    </main>
  )
}
