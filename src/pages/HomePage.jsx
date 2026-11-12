import { useEffect, useRef, useState } from 'react'
import PoseCamera from '../components/PoseCamera'
import VideoEvaluation from '../components/VideoEvaluation'
import AppHeader from '../components/layout/AppHeader.jsx'
import AppNavigation from '../components/layout/AppNavigation.jsx'
import DashboardPage from './DashboardPage.jsx'
import HistoryPage from './HistoryPage.jsx'

export default function HomePage() {
  const [mode, setMode] = useState('dashboard')
  const [autoStartCamera, setAutoStartCamera] = useState(false)
  const cameraSectionRef = useRef(null)

  function navigate(area) {
    setAutoStartCamera(false)
    setMode(area)
  }

  function openMonitoring() {
    setAutoStartCamera(true)
    setMode('camera')
  }

  useEffect(() => {
    if (mode === 'camera' && autoStartCamera) {
      cameraSectionRef.current?.scrollIntoView({ block: 'start', behavior: 'auto' })
    }
  }, [mode, autoStartCamera])

  return (
    <main className="min-h-screen bg-slate-50 px-3 py-5 text-slate-900 sm:px-6 sm:py-8 lg:py-10">
      <a
        href="#amparo-conteudo"
        className="sr-only rounded-lg bg-blue-700 px-4 py-3 font-semibold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50"
      >
        Ir para o conteúdo principal
      </a>
      <div className="mx-auto w-full max-w-6xl">
        <AppHeader />
        <AppNavigation activeArea={mode} onNavigate={navigate} />

        <section
          id="amparo-conteudo"
          aria-label="Conteúdo da área selecionada"
          className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 lg:p-8"
        >
          {mode === 'dashboard' && <DashboardPage onNavigate={navigate} onStartMonitoring={openMonitoring} />}
          {mode === 'camera' && (
            <div ref={cameraSectionRef}>
              <div className="mb-5">
                <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                  Reconhecimento corporal
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                  O monitoramento começa automaticamente pelo botão da Visão geral, com sua permissão. Pela aba, você pode iniciá-lo manualmente.
                </p>
              </div>
              <PoseCamera autoStart={autoStartCamera} />
            </div>
          )}
          {mode === 'history' && <HistoryPage />}
          <div hidden={mode !== 'videos'}>
            {mode === 'videos' && (
              <div className="mb-5">
                <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                  Laboratório de vídeos
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                  Compare análises em arquivos locais, sem transmitir vídeos ao Supabase.
                </p>
              </div>
            )}
            <VideoEvaluation active={mode === 'videos'} />
          </div>
        </section>

        <footer className="mt-6 flex flex-col gap-1 border-t border-slate-200 py-5 text-xs leading-relaxed text-slate-500 sm:flex-row sm:justify-between sm:gap-4">
          <span>Amparo · Global Solution FIAP 2026.2</span>
          <span>Uso demonstrativo. Não substitui acompanhamento ou assistência de emergência.</span>
        </footer>
      </div>
    </main>
  )
}
