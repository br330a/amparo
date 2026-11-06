
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  DrawingUtils,
  PoseLandmarker,
} from '@mediapipe/tasks-vision'

import { createPoseDetector } from '../services/poseLandmarker'

export default function PoseCamera() {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const streamRef = useRef(null)
  const detectorRef = useRef(null)
  const animationRef = useRef(null)
  const sessionRef = useRef(0)
  const loadingRef = useRef(false)

  const [status, setStatus] = useState('idle')
  const [personDetected, setPersonDetected] = useState(false)
  const [error, setError] = useState('')

  const releaseResources = useCallback(() => {
    if (animationRef.current !== null) {
      cancelAnimationFrame(animationRef.current)
      animationRef.current = null
    }

    streamRef.current?.getTracks().forEach((track) => {
      track.stop()
    })
    streamRef.current = null

    if (videoRef.current) {
      videoRef.current.pause()
      videoRef.current.srcObject = null
    }

    detectorRef.current?.close()
    detectorRef.current = null

    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')

    if (canvas && context) {
      context.clearRect(0, 0, canvas.width, canvas.height)
    }
  }, [])

  useEffect(() => {
    return () => {
      sessionRef.current += 1
      releaseResources()
    }
  }, [releaseResources])

  function stopCamera() {
    sessionRef.current += 1
    releaseResources()

    setStatus('idle')
    setPersonDetected(false)
    setError('')
  }

  async function startCamera() {
    if (loadingRef.current || streamRef.current) return

    loadingRef.current = true
    const session = ++sessionRef.current

    setStatus('loading')
    setError('')
    setPersonDetected(false)

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('CAMERA_UNAVAILABLE')
      }

      const detector = await createPoseDetector()

      if (session !== sessionRef.current) {
        detector.close()
        return
      }

      detectorRef.current = detector

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user',
        },
      })

      if (session !== sessionRef.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }

      streamRef.current = stream

      const video = videoRef.current
      const canvas = canvasRef.current

      if (!video || !canvas) {
        throw new Error('VIDEO_UNAVAILABLE')
      }

      video.srcObject = stream
      await video.play()

      if (session !== sessionRef.current) return

      canvas.width = video.videoWidth
      canvas.height = video.videoHeight

      const context = canvas.getContext('2d')

      if (!context) {
        throw new Error('CANVAS_UNAVAILABLE')
      }

      const drawing = new DrawingUtils(context)
      let lastVideoTime = -1
      let lastStatusUpdate = 0

      function renderFrame(timestamp) {
        if (session !== sessionRef.current) return

        try {
          if (
            video.readyState >= 2 &&
            video.currentTime !== lastVideoTime
          ) {
            lastVideoTime = video.currentTime

            const result = detector.detectForVideo(video, timestamp)
            const landmarks = result.landmarks[0]

            context.clearRect(
              0,
              0,
              canvas.width,
              canvas.height,
            )

            if (landmarks) {
              drawing.drawConnectors(
                landmarks,
                PoseLandmarker.POSE_CONNECTIONS,
                {
                  color: '#22c55e',
                  lineWidth: 3,
                },
              )

              drawing.drawLandmarks(landmarks, {
                color: '#ffffff',
                radius: 3,
              })
            }

            if (timestamp - lastStatusUpdate >= 400) {
              setPersonDetected(Boolean(landmarks))
              lastStatusUpdate = timestamp
            }
          }

          animationRef.current = requestAnimationFrame(renderFrame)
        } catch (detectionError) {
          console.error('Erro no reconhecimento:', detectionError)

          sessionRef.current += 1
          releaseResources()

          setStatus('error')
          setPersonDetected(false)
          setError('O reconhecimento corporal foi interrompido.')
        }
      }

      setStatus('active')
      animationRef.current = requestAnimationFrame(renderFrame)
    } catch (cameraError) {
      if (session !== sessionRef.current) return

      console.error('Erro ao iniciar a câmera:', cameraError)
      releaseResources()

      setStatus('error')

      if (cameraError.name === 'NotAllowedError') {
        setError('Permissão da câmera negada pelo navegador.')
      } else if (cameraError.name === 'NotFoundError') {
        setError('Nenhuma câmera foi encontrada.')
      } else if (cameraError.name === 'NotReadableError') {
        setError('A câmera está indisponível ou sendo usada.')
      } else {
        setError('Não foi possível iniciar a câmera ou carregar a IA.')
      }
    } finally {
      loadingRef.current = false
    }
  }

  const isActive = status === 'active'
  const isLoading = status === 'loading'

  return (
    <section className="space-y-5">
      <div className="relative aspect-4/3 overflow-hidden rounded-xl bg-slate-950">
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="absolute inset-0 h-full w-full -scale-x-100 object-contain"
        />

        <canvas
          ref={canvasRef}
          className="pointer-events-none absolute inset-0 h-full w-full -scale-x-100 object-contain"
        />

        {!isActive && (
          <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-slate-300">
            {isLoading
              ? 'Carregando inteligência artificial...'
              : 'Câmera desligada'}
          </div>
        )}
      </div>

      <div
        aria-live="polite"
        className="rounded-lg bg-slate-100 px-4 py-3 text-sm text-slate-700"
      >
        {isActive
          ? personDetected
            ? 'Pessoa detectada'
            : 'Aguardando identificação corporal'
          : isLoading
            ? 'Inicializando o monitoramento'
            : 'Monitoramento desativado'}
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={startCamera}
          disabled={isActive || isLoading}
          className="rounded-lg bg-blue-700 px-5 py-3 font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoading ? 'Carregando...' : 'Iniciar câmera'}
        </button>

        <button
          type="button"
          onClick={stopCamera}
          disabled={!isActive}
          className="rounded-lg border border-slate-300 px-5 py-3 font-medium text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Parar câmera
        </button>
      </div>

      <p className="text-sm text-slate-500">
        Protótipo experimental. A análise ocorre no navegador,
        sem gravação de vídeo pelo Amparo.
      </p>
    </section>
  )
}
