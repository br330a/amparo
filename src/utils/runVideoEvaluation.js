import { analyzePosture } from './classifyPosture.js'
import { createFallDetector } from './detectFall.js'

// Mesmo ritmo aproximado do PoseCamera: inferência a cada ~70 ms e
// atualização da lógica de queda a cada ~120 ms do TEMPO DO VÍDEO.
// Reproduz quadros consecutivos; não pula via currentTime a cada amostra.
const INFERENCE_INTERVAL_MS = 70
const ANALYSIS_INTERVAL_MS = 120
const MAX_DURATION_SECONDS = 90
const WAIT_TIMEOUT_MS = 15000

function abortError() {
  const error = new Error('Análise cancelada.')
  error.name = 'AbortError'
  return error
}

function videoEvent(video, eventName, signal, timeoutMs = WAIT_TIMEOUT_MS, trigger) {
  return new Promise((resolve, reject) => {
    let timeoutId
    const cleanup = () => {
      clearTimeout(timeoutId)
      video.removeEventListener(eventName, success)
      video.removeEventListener('error', failure)
      signal?.removeEventListener('abort', cancelled)
    }
    const success = () => { cleanup(); resolve() }
    const failure = () => { cleanup(); reject(new Error('Não foi possível decodificar o vídeo. Use MP4 (H.264) ou WebM.')) }
    const cancelled = () => { cleanup(); reject(abortError()) }

    if (signal?.aborted) { reject(abortError()); return }
    video.addEventListener(eventName, success, { once: true })
    video.addEventListener('error', failure, { once: true })
    signal?.addEventListener('abort', cancelled, { once: true })
    timeoutId = setTimeout(() => {
      cleanup()
      reject(new Error(`Tempo excedido ao preparar o vídeo (${eventName}).`))
    }, timeoutMs)
    try { trigger?.() } catch (error) { cleanup(); reject(error) }
  })
}

async function prepareVideo(video, signal) {
  if (signal?.aborted) throw abortError()
  if (video.readyState < 1) await videoEvent(video, 'loadedmetadata', signal)
  if (video.readyState < 2) await videoEvent(video, 'loadeddata', signal)
  if (!Number.isFinite(video.duration) || video.duration <= 0) {
    throw new Error('O vídeo precisa ter uma duração válida.')
  }
  if (video.duration > MAX_DURATION_SECONDS) {
    throw new Error('Use um vídeo com até 90 segundos e um único evento principal.')
  }
  video.pause()
  video.muted = true // Reprodução sem áudio: também permite autoplay após carregar o modelo.
  video.playbackRate = 1
  if (video.currentTime > 0.005) {
    await videoEvent(video, 'seeked', signal, WAIT_TIMEOUT_MS, () => { video.currentTime = 0 })
  }
}

// É importante consumir QUADROS DECODIFICADOS CONSECUTIVOS.
// Fazer seek a cada 120 ms reinicia/perturba o rastreamento temporal interno
// do PoseLandmarker, e não reproduz a webcam em movimento contínuo.
// requestVideoFrameCallback é usado quando disponível; requestAnimationFrame
// é uma alternativa para navegadores que não o implementam.
export async function runVideoEvaluation({ video, detector, signal, onProgress }) {
  await prepareVideo(video, signal)
  if (signal?.aborted) throw abortError()

  const duration = video.duration
  const fallDetector = createFallDetector()
  const frames = []
  let lastInferenceTime = -Infinity
  let lastAnalysisTime = -Infinity
  let lastMediaTime = -Infinity
  let lastProgress = -1

  await new Promise((resolve, reject) => {
    let settled = false
    let frameId = null
    let watchdogId = null
    const useVideoFrames = typeof video.requestVideoFrameCallback === 'function' &&
      typeof video.cancelVideoFrameCallback === 'function'

    function cleanup() {
      clearTimeout(watchdogId)
      if (frameId !== null) {
        if (useVideoFrames) video.cancelVideoFrameCallback(frameId)
        else if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frameId)
      }
      frameId = null
      video.pause()
      video.removeEventListener('ended', onEnded)
      video.removeEventListener('error', onError)
      signal?.removeEventListener('abort', onAbort)
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibility)
    }
    function finish(error = null) {
      if (settled) return
      settled = true
      cleanup()
      if (error) reject(error)
      else {
        onProgress?.(100)
        resolve()
      }
    }
    function onEnded() { finish() }
    function onError() { finish(new Error('Erro ao reproduzir o vídeo.')) }
    function onAbort() { finish(abortError()) }
    function onVisibility() {
      if (document.hidden) finish(new Error('A análise foi interrompida porque a aba ficou em segundo plano. Deixe-a visível e tente novamente.'))
    }
    function scheduleFrame() {
      if (settled || signal?.aborted) return
      frameId = useVideoFrames
        ? video.requestVideoFrameCallback(onFrame)
        : requestAnimationFrame(onFrame)
    }
    function onFrame(_now, metadata) {
      frameId = null
      if (settled) return
      if (signal?.aborted) { finish(abortError()); return }
      try {
        const mediaSeconds = useVideoFrames ? metadata.mediaTime : video.currentTime
        const mediaMs = mediaSeconds * 1000
        if (!Number.isFinite(mediaMs) || mediaMs <= lastMediaTime) {
          scheduleFrame()
          return
        }
        lastMediaTime = mediaMs
        if (mediaMs - lastInferenceTime < INFERENCE_INTERVAL_MS) {
          scheduleFrame()
          return
        }
        lastInferenceTime = mediaMs

        const inferenceStart = performance.now()
        const result = detector.detectForVideo(video, mediaMs)
        const inferenceMs = performance.now() - inferenceStart
        // Mesmo modelo continua rastreando nos quadros intermediários, como na câmera.
        if (mediaMs - lastAnalysisTime >= ANALYSIS_INTERVAL_MS) {
          lastAnalysisTime = mediaMs
          const landmarks = result.landmarks?.[0] ?? null
          const worldLandmarks = result.worldLandmarks?.[0] ?? null
          const analysis = landmarks ? analyzePosture(
            landmarks, worldLandmarks, video.videoWidth, video.videoHeight,
          ) : null
          const fall = fallDetector.update(analysis, landmarks, mediaMs, worldLandmarks)

          frames.push({
            timeSeconds: Number(mediaSeconds.toFixed(3)),
            personDetected: Boolean(landmarks),
            posture: analysis?.label ?? 'Indeterminada',
            trackingQuality: analysis?.quality ?? 'Insuficiente',
            torsoAngle: analysis?.torsoAngle ?? null,
            fallState: fall.state,
            reason: fall.reason,
            trigger: fall.trigger,
            angleChange: fall.angleChange,
            angularSpeed: fall.angularSpeed,
            peakAngularSpeed: fall.peakAngularSpeed,
            centerDrop: fall.centerDrop,
            spatialTilt: fall.spatialTilt,
            inferenceMs,
          })
        }
        const progress = Math.min(99, Math.round(mediaSeconds / duration * 100))
        if (progress > lastProgress) {
          lastProgress = progress
          onProgress?.(progress)
        }
        scheduleFrame()
      } catch (error) {
        finish(error)
      }
    }

    if (signal?.aborted) { finish(abortError()); return }
    if (typeof document !== 'undefined' && document.hidden) {
      finish(new Error('Mantenha esta aba visível durante a análise do vídeo.'))
      return
    }
    video.addEventListener('ended', onEnded, { once: true })
    video.addEventListener('error', onError, { once: true })
    signal?.addEventListener('abort', onAbort, { once: true })
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibility)
    // Evita ficar aguardando indefinidamente caso o navegador congele a reprodução.
    watchdogId = setTimeout(
      () => finish(new Error('A reprodução não terminou no tempo esperado. Confira o codec ou tente novamente.')),
      Math.max(20000, duration * 3000 + 15000),
    )
    try {
      Promise.resolve(video.play()).then(() => {
        if (!settled && !video.ended) scheduleFrame()
      }).catch((error) => {
        finish(new Error(`Não foi possível reproduzir o vídeo: ${error.message}`))
      })
    } catch (error) {
      finish(new Error(`Não foi possível iniciar a reprodução: ${error.message}`))
    }
  })

  if (frames.length === 0) throw new Error('Nenhum quadro foi analisado. Tente outro formato de vídeo.')
  return {
    durationSeconds: duration,
    frames,
    frameStepSeconds: null, // Amostragem real: intervalos variáveis conforme o navegador.
    samplingMode: 'reproducao-continua',
  }
}
