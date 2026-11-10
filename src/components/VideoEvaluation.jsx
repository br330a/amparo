import { useEffect, useState } from 'react'
import { useVideoEvaluation } from '../hooks/useVideoEvaluation'
import { SCENARIOS, summarizeDataset } from '../utils/evaluationMetrics'
import { compareEvaluations, validateBaselineReport } from '../utils/compareEvaluations'

function formatPercent(value) {
  return Number.isFinite(value) ? `${value.toFixed(1)}%` : '—'
}

function formatSeconds(value) {
  return Number.isFinite(value) ? `${value.toFixed(2)} s` : '—'
}

function formatMilliseconds(value) {
  return Number.isFinite(value) ? `${value.toFixed(1)} ms` : '—'
}

function exportReport(results) {
  const report = {
    format: 'amparo-video-evaluation-v2',
    exportedAt: new Date().toISOString(),
    method: 'MediaPipe Full + classifyPosture + detectFall (reprodução sequencial, inferência ~70 ms, análise ~120 ms)',
    dataset: summarizeDataset(results),
    clips: results,
  }
  const blob = new Blob([JSON.stringify(report, null, 2)], {
    type: 'application/json',
  })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `amparo-avaliacao-${new Date().toISOString().slice(0, 10)}.json`
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function VideoEvaluation({ active }) {
  const {
    videoRef,
    file,
    fileUrl,
    status,
    progress,
    error,
    results,
    selectFile,
    run,
    cancel,
    removeResult,
    clearResults,
  } = useVideoEvaluation()

  const [scenarioValue, setScenarioValue] = useState('sentar')
  const [eventTimeInput, setEventTimeInput] = useState('')
  const [baselineReport, setBaselineReport] = useState(null)
  const [baselineError, setBaselineError] = useState('')
  useEffect(() => {
    if (!active) cancel()
  }, [active, cancel])

  const scenario = SCENARIOS.find((item) => item.value === scenarioValue)
  const busy = status === 'loading' || status === 'running'
  const latest = results.at(-1)
  const dataset = summarizeDataset(results)
  const comparison = baselineReport
    ? compareEvaluations(baselineReport.clips, results) : []
  const transitions = latest?.frames.filter(
    (frame, index, frames) => index === 0 || frame.fallState !== frames[index - 1].fallState
  ) ?? []

  async function importBaseline(file) {
    if (!file) return
    setBaselineError('')
    try {
      if (file.size > 10 * 1024 * 1024) {
        throw new Error('Escolha um relatório JSON de até 10 MB.')
      }
      const parsed = JSON.parse(await file.text())
      if (!validateBaselineReport(parsed)) {
        throw new Error('Este arquivo não é um relatório válido do laboratório do Amparo.')
      }
      setBaselineReport(parsed)
    } catch (importError) {
      setBaselineError(importError.message || 'Não foi possível ler o relatório.')
    }
  }

  return (
    <section className="space-y-6">
      <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-950">
        <p className="font-semibold">Laboratório de avaliação — somente testes locais</p>
        <p className="mt-1">
          Selecione vídeos curtos e autorizados. O arquivo não é enviado ao servidor,
          a IA é executada no navegador e nenhuma chamada de emergência é realizada.
          Não faça quedas físicas para produzir vídeos de teste.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-3">
          <label htmlFor="evaluation-video" className="block text-sm font-semibold text-slate-800">
            1. Vídeo de referência
          </label>
          <input
            id="evaluation-video"
            type="file"
            accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
            disabled={busy}
            onChange={(event) => {
              selectFile(event.target.files?.[0] ?? null)
              setEventTimeInput('')
            }}
            className="block w-full rounded-lg border border-slate-300 p-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-blue-800 disabled:opacity-50"
          />
          <p className="text-xs text-slate-500">
            A análise agora reproduz o vídeo continuamente, em velocidade normal (um vídeo de 15 s leva aproximadamente 15 s). Mantenha esta aba visível. Até 90 segundos, um movimento principal por arquivo. MP4 (H.264) ou WebM são
            os formatos mais indicados. Vídeos MOV podem depender do navegador.
          </p>
          {fileUrl ? (
            <video
              ref={videoRef}
              src={fileUrl}
              muted
              playsInline
              preload="auto"
              className="aspect-video w-full rounded-xl bg-slate-950 object-contain"
              aria-label="Pré-visualização do vídeo analisado"
            />
          ) : (
            <div className="flex aspect-video items-center justify-center rounded-xl bg-slate-900 text-sm text-slate-300">
              Nenhum vídeo selecionado
            </div>
          )}
          {file && <p className="break-all text-xs text-slate-500">Arquivo: {file.name}</p>}
        </div>

        <div className="space-y-4">
          <label htmlFor="evaluation-scenario" className="block text-sm font-semibold text-slate-800">
            2. O que realmente acontece neste vídeo?
          </label>
          <select
            id="evaluation-scenario"
            value={scenarioValue}
            disabled={busy}
            onChange={(event) => setScenarioValue(event.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white p-3 text-sm"
          >
            {SCENARIOS.map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
            ))}
          </select>

          <div>
            <label htmlFor="event-time" className="block text-sm font-medium text-slate-700">
              Instante em que começa o evento (segundos, opcional)
            </label>
            <input
              id="event-time"
              type="number"
              min="0"
              step="0.1"
              value={eventTimeInput}
              disabled={busy}
              onChange={(event) => setEventTimeInput(event.target.value)}
              placeholder="Ex.: 2.5"
              className="mt-2 w-full rounded-lg border border-slate-300 p-3 text-sm"
            />
            <p className="mt-1 text-xs text-slate-500">
              Em vídeos de queda simulada, marque quando o movimento começa para calcular o atraso.
              Deixe vazio quando não souber.
            </p>
          </div>

          <div className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
            Resultado esperado: <strong>{scenario.expectedFall ? 'suspeita de queda' : 'nenhuma suspeita'}</strong>.
            Uma queda simulada deve começar com a pessoa visível em pé ou sentada.
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={!file || busy}
              onClick={() => run({ scenario, eventTimeInput })}
              className="rounded-lg bg-blue-700 px-5 py-3 font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? 'Analisando...' : 'Analisar vídeo'}
            </button>
            {busy && (
              <button type="button" onClick={cancel} className="rounded-lg border border-slate-300 px-4 py-3 text-sm font-medium">
                Cancelar
              </button>
            )}
          </div>

          {busy && (
            <div role="status" aria-live="polite" className="space-y-2 text-sm text-slate-700">
              <p>{status === 'loading' ? 'Carregando o modelo de IA...' : `Analisando quadros: ${progress}%`}</p>
              <progress value={progress} max="100" className="w-full" />
            </div>
          )}
          {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          {status === 'cancelled' && <p className="text-sm text-slate-500">Análise cancelada. Nenhum resultado parcial foi salvo.</p>}
        </div>
      </div>

      {latest && (
        <section className="space-y-4 rounded-xl border border-slate-200 p-4">
          <h3 className="text-lg font-semibold text-slate-900">Última análise: {latest.fileName}</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg bg-slate-100 p-3">
              <p className="text-xs text-slate-600">Resultado</p>
              <p className="mt-1 font-semibold text-slate-900">
                {latest.summary.outcome} — {latest.summary.incomplete ? 'Vídeo terminou durante a verificação' : latest.summary.detectedFall ? 'Suspeita identificada' : 'Sem suspeita'}
              </p>
            </div>
            <div className="rounded-lg bg-slate-100 p-3">
              <p className="text-xs text-slate-600">Primeiro alerta</p>
              <p className="mt-1 font-semibold">{formatSeconds(latest.summary.alertAtSeconds)}</p>
            </div>
            <div className="rounded-lg bg-slate-100 p-3">
              <p className="text-xs text-slate-600">Pontos corporais rastreados</p>
              <p className="mt-1 font-semibold">{formatPercent(latest.summary.trackingPercent)}</p>
            </div>
            <div className="rounded-lg bg-slate-100 p-3">
              <p className="text-xs text-slate-600">Inferência média / P95</p>
              <p className="mt-1 font-semibold text-sm">
                {formatMilliseconds(latest.summary.averageInferenceMs)} / {formatMilliseconds(latest.summary.p95InferenceMs)}
              </p>
            </div>
          </div>
          {latest.summary.incomplete && (
            <p role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
              Resultado inconclusivo: o vídeo acabou enquanto o detector ainda estava verificando o movimento.
              Grave ou utilize um clipe com alguns segundos adicionais após o movimento, se disponível.
            </p>
          )}
          <p className="text-sm text-slate-600">
            {latest.summary.alertDelaySeconds === null
              ? 'Atraso não calculado: informe o instante do evento em um vídeo com suspeita.'
              : `Atraso do alerta em relação ao evento anotado: ${formatSeconds(latest.summary.alertDelaySeconds)}.`}
          </p>
          <details className="rounded-lg border border-slate-200 p-3">
            <summary className="cursor-pointer font-medium text-slate-800">Linha do tempo das mudanças de estado</summary>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead><tr className="border-b"><th className="p-2">Momento</th><th className="p-2">Estado</th><th className="p-2">Motivo</th></tr></thead>
                <tbody>
                  {transitions.map((frame) => (
                    <tr key={frame.timeSeconds} className="border-b border-slate-100">
                      <td className="p-2">{formatSeconds(frame.timeSeconds)}</td>
                      <td className="p-2">{frame.fallState}</td>
                      <td className="p-2">{frame.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </section>
      )}

      <section className="space-y-4 rounded-xl border border-slate-200 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-semibold text-slate-900">Conjunto de avaliação ({dataset.total} vídeos)</h3>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={results.length === 0 || busy}
              onClick={() => exportReport(results)}
              className="rounded-lg border border-blue-300 px-3 py-2 text-sm text-blue-800 disabled:opacity-40"
            >
              Exportar relatório JSON
            </button>
            <button
              type="button"
              disabled={results.length === 0 || busy}
              onClick={clearResults}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:opacity-40"
            >
              Limpar resultados
            </button>
          </div>
        </div>

        <p className="text-sm text-slate-600">
          VP: {dataset.VP} · VN: {dataset.VN} · FP: {dataset.FP} · FN: {dataset.FN} · INC: {dataset.INC}.
          Sensibilidade: {formatPercent(dataset.sensitivity === null ? null : dataset.sensitivity * 100)} ·
          Especificidade: {formatPercent(dataset.specificity === null ? null : dataset.specificity * 100)} ·
          Precisão: {formatPercent(dataset.precision === null ? null : dataset.precision * 100)}.
        </p>
        <p className="text-sm text-slate-600">
          Alarmes indevidos por minuto de vídeos sem queda: {Number.isFinite(dataset.falseAlertsPerMinute)
            ? dataset.falseAlertsPerMinute.toFixed(2) : '—'}.
        </p>
        <p className="text-xs text-slate-500">
          INC = vídeo terminou com a verificação em andamento (não entra nas taxas);
          VP = queda sinalizada; FN = queda não sinalizada; FP = alarme em movimento normal;
          VN = movimento normal sem alarme. Sem vídeos suficientes e rótulos confiáveis,
          esses percentuais não representam a precisão real do sistema.
          A análise usa reprodução contínua, não saltos de tempo. Resultados ficam em memória até fechar a página; exporte antes.
        </p>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <label htmlFor="baseline-json" className="block text-sm font-medium text-slate-800">
            Comparar com relatório de uma versão anterior (opcional)
          </label>
          <input
            id="baseline-json"
            type="file"
            accept=".json,application/json"
            onChange={(event) => importBaseline(event.target.files?.[0])}
            className="mt-2 block w-full text-sm"
          />
          {baselineError && <p role="alert" className="mt-2 text-sm text-red-700">{baselineError}</p>}
          {baselineReport && (
            <p className="mt-2 text-xs text-slate-600">
              Referência carregada: {baselineReport.clips.length} avaliações.
              Correspondência feita pelo nome do arquivo e pela categoria.
            </p>
          )}
          {baselineReport && comparison.length > 0 && (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead><tr className="border-b"><th className="p-2">Vídeo</th><th className="p-2">Antes</th><th className="p-2">Agora</th></tr></thead>
                <tbody>{comparison.map((row) => (
                  <tr key={`${row.fileName}-${row.scenarioLabel}`} className="border-b border-slate-200">
                    <td className="p-2">{row.fileName}</td>
                    <td className="p-2">{row.before}</td>
                    <td className="p-2 font-semibold">{row.after}{row.changed ? ' (alterou)' : ''}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
          {baselineReport && comparison.length === 0 && (
            <p className="mt-2 text-xs text-slate-500">
              Nenhum vídeo correspondente analisado nesta sessão.
            </p>
          )}
        </div>

        {results.length > 0 && (
          <div className="overflow-x-auto">
            <table className="min-w-[580px] w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="p-2">Vídeo</th>
                  <th className="p-2">Esperado</th>
                  <th className="p-2">Resultado</th>
                  <th className="p-2">Alerta</th>
                  <th className="p-2">Ação</th>
                </tr>
              </thead>
              <tbody>
                {results.map((item) => (
                  <tr key={item.id} className="border-b border-slate-100">
                    <td className="max-w-40 break-words p-2">{item.fileName}</td>
                    <td className="p-2">{item.scenarioLabel}</td>
                    <td className="p-2 font-semibold">{item.summary.outcome}</td>
                    <td className="p-2">{formatSeconds(item.summary.alertAtSeconds)}</td>
                    <td className="p-2">
                      <button type="button" disabled={busy} onClick={() => removeResult(item.id)} className="text-red-700 underline disabled:opacity-40">Remover</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  )
}
