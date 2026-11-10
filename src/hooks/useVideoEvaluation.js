import { useCallback, useEffect, useRef, useState } from 'react'
import { createPoseDetector } from '../services/poseLandmarker'
import { runVideoEvaluation } from '../utils/runVideoEvaluation'
import { summarizeVideoEvaluation } from '../utils/evaluationMetrics'

export function useVideoEvaluation() {
  const [source, setSource] = useState({ file: null, url: '' })
  const { file, url: fileUrl } = source
  const [status, setStatus] = useState('idle')
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  const [results, setResults] = useState([])
  const abortRef = useRef(null)
  const videoRef = useRef(null)

  const cancel = useCallback(() => {
    abortRef.current?.abort()
  }, [])

  useEffect(() => {
    return () => abortRef.current?.abort()
  }, [])

  useEffect(() => {
    return () => {
      if (fileUrl) URL.revokeObjectURL(fileUrl)
    }
  }, [fileUrl])

  const selectFile = useCallback((selected) => {
    if (status === 'running' || status === 'loading') return
    setSource({
      file: selected,
      url: selected ? URL.createObjectURL(selected) : '',
    })
    setError('')
    setProgress(0)
    setStatus('idle')
  }, [status])

  const run = useCallback(async ({ scenario, eventTimeInput }) => {
    if (!file || !videoRef.current || abortRef.current) return
    const controller = new AbortController()
    abortRef.current = controller
    setStatus('loading')
    setProgress(0)
    setError('')

    let detector
    try {
      detector = await createPoseDetector()
      if (controller.signal.aborted) return
      setStatus('running')

      const runResult = await runVideoEvaluation({
        video: videoRef.current,
        detector,
        signal: controller.signal,
        onProgress: (value) => {
          if (!controller.signal.aborted) setProgress(value)
        },
      })
      if (controller.signal.aborted) return

      const expectedFall = scenario.expectedFall
      const parsedEventTime = eventTimeInput.trim() === ''
        ? null : Number(eventTimeInput)

      if (parsedEventTime !== null && (
        !Number.isFinite(parsedEventTime) ||
        parsedEventTime < 0 || parsedEventTime > runResult.durationSeconds
      )) {
        throw new Error('O instante do evento deve estar dentro da duração do vídeo.')
      }

      const summary = summarizeVideoEvaluation({
        frames: runResult.frames,
        durationSeconds: runResult.durationSeconds,
        expectedFall,
        eventTimeSeconds: parsedEventTime,
      })

      setResults((previous) => [
        ...previous.filter((item) => item.fileName !== file.name),
        {
          id: `${Date.now()}-${previous.length}`,
          fileName: file.name,
          scenario: scenario.value,
          scenarioLabel: scenario.label,
          expectedFall,
          eventTimeSeconds: parsedEventTime,
          ...runResult,
          summary,
          evaluatedAt: new Date().toISOString(),
        },
      ])
      setStatus('done')
    } catch (runError) {
      if (controller.signal.aborted) {
        setStatus('cancelled')
      } else {
        console.error('Erro no laboratório de vídeos:', runError)
        setError(runError.message || 'Falha na análise do vídeo.')
        setStatus('error')
      }
    } finally {
      detector?.close()
      if (abortRef.current === controller) abortRef.current = null
      if (controller.signal.aborted) setStatus('cancelled')
    }
  }, [file])

  const removeResult = useCallback((id) => {
    setResults((current) => current.filter((result) => result.id !== id))
  }, [])

  return {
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
    clearResults: () => setResults([]),
  }
}
