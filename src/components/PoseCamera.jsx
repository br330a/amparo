
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  DrawingUtils,
  PoseLandmarker,
} from '@mediapipe/tasks-vision'

import { createPoseDetector } from '../services/poseLandmarker'
import { analyzePosture } from '../utils/classifyPosture'
import { createWalkingDetector } from '../utils/detectWalking'
import { createFallDetector } from '../utils/detectFall'

export default function PoseCamera() {
    const videoRef = useRef(null)
    const canvasRef = useRef(null)
    const streamRef = useRef(null)
    const detectorRef = useRef(null)
    const animationRef = useRef(null)
    const sessionRef = useRef(0)
    const loadingRef = useRef(false)

    const postureHistoryRef = useRef([])
    const walkingDetectorRef = useRef(createWalkingDetector())
    const fallDetectorRef = useRef(createFallDetector())

    const [status, setStatus] = useState('idle')
    const [personDetected, setPersonDetected] = useState(false)
    const [posture, setPosture] = useState('Indeterminada')
    const [isWalking, setIsWalking] = useState(false)
    const [walkingInfo, setWalkingInfo] = useState(null)
    const [fallInfo, setFallInfo] = useState(null)
    const [metrics, setMetrics] = useState(null)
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
        context.clearRect(
        0,
        0,
        canvas.width,
        canvas.height
        )
    }
    }, [])

    const resetAnalysis = useCallback(() => {
    postureHistoryRef.current = []
    walkingDetectorRef.current.reset()
    fallDetectorRef.current.reset()
    }, [])

    useEffect(() => {
    return () => {
        sessionRef.current += 1
        releaseResources()
        resetAnalysis()
    }
    }, [releaseResources, resetAnalysis])

    function stopCamera() {
    sessionRef.current += 1
    releaseResources()
    resetAnalysis()

    setStatus('idle')
    setPersonDetected(false)
    setPosture('Indeterminada')
    setIsWalking(false)
    setWalkingInfo(null)
    setFallInfo(null)
    setMetrics(null)
    setError('')
    }

    function dismissFall() {
    const result = fallDetectorRef.current.dismiss(
        performance.now()
    )

    setFallInfo(result)
    }

    async function startCamera() {
    if (loadingRef.current || streamRef.current) return

    loadingRef.current = true
    const session = ++sessionRef.current

    resetAnalysis()

    setStatus('loading')
    setError('')
    setPersonDetected(false)
    setPosture('Indeterminada')
    setIsWalking(false)
    setWalkingInfo(null)
    setFallInfo(null)
    setMetrics(null)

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

        const stream =
        await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: {
            width: { ideal: 640 },
            height: { ideal: 480 },
            facingMode: 'user',
            },
        })

        if (session !== sessionRef.current) {
        stream.getTracks().forEach((track) => {
            track.stop()
        })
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
        let lastInferenceTime = 0
        let lastAnalysisTime = 0

        function renderFrame(timestamp) {
        if (session !== sessionRef.current) return

        try {
            const newFrame =
            video.readyState >= 2 &&
            video.currentTime !== lastVideoTime

            if (
            newFrame &&
            timestamp - lastInferenceTime >= 70
            ) {
            lastVideoTime = video.currentTime
            lastInferenceTime = timestamp

            const result = detector.detectForVideo(
                video,
                timestamp
            )

            const landmarks = result.landmarks?.[0]
            const worldLandmarks =
                result.worldLandmarks?.[0]

            context.clearRect(
                0,
                0,
                canvas.width,
                canvas.height
            )

            if (landmarks) {
                drawing.drawConnectors(
                landmarks,
                PoseLandmarker.POSE_CONNECTIONS,
                {
                    color: '#22c55e',
                    lineWidth: 3,
                }
                )

                drawing.drawLandmarks(landmarks, {
                color: '#ffffff',
                radius: 3,
                })
            }

            if (timestamp - lastAnalysisTime >= 120) {
                lastAnalysisTime = timestamp

                setPersonDetected(Boolean(landmarks))

                if (!landmarks) {
                postureHistoryRef.current = []
                walkingDetectorRef.current.reset()

                const fallResult =
                    fallDetectorRef.current.update(
                    null,
                    null,
                    timestamp
                    )

                setPosture('Indeterminada')
                setIsWalking(false)
                setWalkingInfo(null)
                setFallInfo(fallResult)
                setMetrics(null)
                } else {
                const analysis = analyzePosture(
                    landmarks,
                    worldLandmarks,
                    canvas.width,
                    canvas.height
                )

                // Estabiliza a postura apresentada.
                const history = postureHistoryRef.current

                history.push(analysis.label)

                if (history.length > 7) {
                    history.shift()
                }

                const counts = new Map()

                for (const value of history) {
                    counts.set(
                    value,
                    (counts.get(value) ?? 0) + 1
                    )
                }

                const [mostFrequent, occurrences] =
                    [...counts.entries()].sort(
                    (a, b) => b[1] - a[1]
                    )[0]

                if (occurrences >= 4) {
                    setPosture(mostFrequent)
                }

                // Analisa a caminhada.
                const walkingResult =
                    walkingDetectorRef.current.update(
                    analysis,
                    timestamp,
                    landmarks
                    )

                setIsWalking(walkingResult.isWalking)
                setWalkingInfo(walkingResult)

                // Analisa possíveis quedas.
                const fallResult =
                    fallDetectorRef.current.update(
                    analysis,
                    landmarks,
                    timestamp
                    )

                setFallInfo(fallResult)

                setMetrics({
                    quality: analysis.quality,
                    torsoAngle: analysis.torsoAngle,
                    kneeAngles: analysis.kneeAngles,
                })
                }
            }
            }

            animationRef.current =
            requestAnimationFrame(renderFrame)
        } catch (detectionError) {
            console.error(
            'Erro no reconhecimento:',
            detectionError
            )

            sessionRef.current += 1
            releaseResources()
            resetAnalysis()

            setStatus('error')
            setPersonDetected(false)
            setPosture('Indeterminada')
            setIsWalking(false)
            setWalkingInfo(null)
            setFallInfo(null)
            setMetrics(null)

            setError(
            'O reconhecimento corporal foi interrompido.'
            )
        }
        }

        setStatus('active')

        animationRef.current =
        requestAnimationFrame(renderFrame)
    } catch (cameraError) {
        if (session !== sessionRef.current) return

        console.error(
        'Erro ao iniciar a câmera:',
        cameraError
        )

        releaseResources()
        resetAnalysis()

        setStatus('error')
        setPersonDetected(false)
        setPosture('Indeterminada')
        setIsWalking(false)
        setWalkingInfo(null)
        setFallInfo(null)
        setMetrics(null)

        if (cameraError.name === 'NotAllowedError') {
        setError(
            'Permissão da câmera negada pelo navegador.'
        )
        } else if (cameraError.name === 'NotFoundError') {
        setError('Nenhuma câmera foi encontrada.')
        } else if (cameraError.name === 'NotReadableError') {
        setError(
            'A câmera está indisponível ou sendo usada.'
        )
        } else {
        setError(
            'Não foi possível iniciar a câmera ou carregar a IA.'
        )
        }
    } finally {
        loadingRef.current = false
    }
    }

    const isActive = status === 'active'
    const isLoading = status === 'loading'
    const fallState = fallInfo?.state ?? 'normal'

    const isSuspected = fallState === 'suspeita'
    const isVerifying = fallState === 'verificando'

    function formatAngle(value) {
    return Number.isFinite(value)
        ? `${Math.round(value)}°`
        : 'Indisponível'
    }

    function formatNumber(value, suffix = '') {
        return Number.isFinite(value)
            ? `${value.toFixed(1)}${suffix}`
            : 'Indisponível'
    }
    function formatEventDate(value) {
        if (!value) return 'Aguardando confirmação'

        const date = new Date(value)

        if (Number.isNaN(date.getTime())) {
            return 'Horário indisponível'
        }

        return new Intl.DateTimeFormat('pt-BR', {
            dateStyle: 'short',
            timeStyle: 'medium',
        }).format(date)
    }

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

        <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3">
            <p className="text-sm text-blue-700">
            Postura estimada
            </p>

            <p className="mt-1 text-lg font-semibold text-blue-950">
            {isActive
                ? posture
                : 'Monitoramento desativado'}
            </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-sm text-slate-600">
            Atividade identificada
            </p>

            <p className="mt-1 text-lg font-semibold text-slate-900">
            {isActive && personDetected
                ? isWalking
                ? 'Caminhando (estimativa)'
                : 'Sem caminhada identificada'
                : 'Indisponível'}
            </p>

            {isActive && walkingInfo && (
            <p className="mt-2 text-xs text-slate-500">
                {walkingInfo.reason}
            </p>
            )}
        </div>
        </div>

        <div
        className={
            isSuspected
            ? 'rounded-xl border border-red-300 bg-red-50 p-5'
            : isVerifying
                ? 'rounded-xl border border-amber-300 bg-amber-50 p-5'
                : 'rounded-xl border border-slate-200 bg-slate-50 p-5'
        }
        >
        <p className="text-sm font-medium text-slate-600">
            Análise de possíveis quedas
        </p>

        <p
            role={isSuspected ? 'alert' : undefined}
            className={
            isSuspected
                ? 'mt-2 text-xl font-bold text-red-800'
                : isVerifying
                ? 'mt-2 text-xl font-bold text-amber-800'
                : 'mt-2 text-xl font-semibold text-slate-900'
            }
        >
            {!isActive
            ? 'Monitoramento desativado'
            : isSuspected
                ? 'Suspeita de queda identificada'
                : isVerifying
                ? 'Verificando movimento suspeito'
                : 'Nenhuma suspeita ativa'}
        </p>

        {isActive && fallInfo && (
            <p className="mt-2 text-sm text-slate-600">
            {fallInfo.reason}
            </p>
        )}

        {isActive && fallInfo?.movementAt && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-slate-200 bg-white p-3">
                <p className="text-xs text-slate-500">
                    Movimento suspeito identificado
                </p>

                <p className="mt-1 font-semibold text-slate-900">
                    {formatEventDate(fallInfo.movementAt)}
                </p>
                </div>

                <div className="rounded-lg border border-slate-200 bg-white p-3">
                <p className="text-xs text-slate-500">
                    Suspeita confirmada
                </p>

                <p className="mt-1 font-semibold text-slate-900">
                    {formatEventDate(fallInfo.confirmedAt)}
                </p>
                </div>
            </div>
            )}

        {isSuspected && isActive && (
            <>
            <p className="mt-3 text-sm text-red-800">
                Evento experimental. Nenhuma chamada
                ou notificação será enviada.
            </p>

            <button
                type="button"
                onClick={dismissFall}
                className="mt-4 rounded-lg bg-red-700 px-5 py-3 font-medium text-white hover:bg-red-800"
            >
                Descartar suspeita
            </button>
            </>
        )}
        </div>

        {isActive && metrics && (
        <details className="rounded-lg border border-slate-200 p-4">
            <summary className="cursor-pointer font-medium text-slate-700">
            Indicadores de reconhecimento
            </summary>

            <div className="mt-3 grid gap-2 text-sm text-slate-600 sm:grid-cols-2">
            <p>
                Qualidade dos pontos: {metrics.quality}
            </p>

            <p>
                Inclinação do tronco: {
                formatAngle(metrics.torsoAngle)
                }
            </p>

            <p>
                Joelho esquerdo: {
                formatAngle(metrics.kneeAngles[0])
                }
            </p>

            <p>
                Joelho direito: {
                formatAngle(metrics.kneeAngles[1])
                }
            </p>
            </div>
        </details>
        )}

        {isActive && walkingInfo && (
        <details className="rounded-lg border border-slate-200 p-4">
            <summary className="cursor-pointer font-medium text-slate-700">
            Indicadores de caminhada
            </summary>

            <div className="mt-3 grid gap-3 text-sm text-slate-600 sm:grid-cols-2">
            <p>
                Alternâncias das pernas: {
                walkingInfo.alternations
                }
            </p>

            <p>
                Padrão de passos: {
                walkingInfo.stepsDetected ? 'Sim' : 'Não'
                }
            </p>

            <p>
                Deslocamento identificado: {
                walkingInfo.displacementDetected
                    ? 'Sim'
                    : 'Não'
                }
            </p>

            <p>
                Direção estimada: {
                walkingInfo.movement
                }
            </p>

            <p>
                Deslocamento lateral: {
                walkingInfo.lateralPct
                }%
            </p>

            <p>
                Variação aparente de escala: {
                walkingInfo.depthPct
                }%
            </p>

            <p>
                Janela analisada: {
                walkingInfo.observationSeconds
                } s
            </p>
            </div>
        </details>
        )}

        {isActive && fallInfo && (
        <details
            open={isVerifying}
            className="rounded-lg border border-slate-200 p-4"
        >
            <summary className="cursor-pointer font-medium text-slate-700">
            Indicadores de possíveis quedas
            </summary>

            <div className="mt-3 grid gap-3 text-sm text-slate-600 sm:grid-cols-2">
            <p>
                Estado: {fallInfo.state}
            </p>

            <p>
                Variação de inclinação: {
                formatAngle(fallInfo.angleChange)
                }
            </p>

            <p>
                Velocidade angular estimada: {
                formatNumber(
                    fallInfo.angularSpeed,
                    '°/s'
                )
                }
            </p>

            <p>
                Descida dos ombros na imagem: {
                formatNumber(
                    Number.isFinite(fallInfo.shoulderDrop)
                    ? fallInfo.shoulderDrop * 100
                    : null,
                    '%'
                )
                }
            </p>

            <p>
                Permanência horizontal: {
                formatNumber(
                    fallInfo.horizontalMs / 1000,
                    ' s'
                )
                }
            </p>
            </div>

            <p className="mt-3 text-xs text-slate-500">
            Indicadores experimentais calculados
            a partir da imagem. Não são medições
            clínicas nem confirmam uma queda real.
            </p>
        </details>
        )}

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
            {isLoading
            ? 'Carregando...'
            : 'Iniciar câmera'}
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
        Protótipo experimental. O processamento
        de imagem ocorre no navegador, sem
        gravação de vídeo pelo Amparo.
        </p>
    </section>
    )
}
