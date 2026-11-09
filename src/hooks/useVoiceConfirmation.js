import { useCallback, useEffect, useRef, useState } from 'react'
import { interpretVoiceResponse } from '../utils/interpretVoiceResponse'

const RESPONSE_MS = 10000
const AUDIO_TIMEOUT_MS = 12000
const RESTART_DELAY_MS = 350
const AUDIO_FILES = {
  1: `${import.meta.env.BASE_URL}audio/audio1.m4a`,
  2: `${import.meta.env.BASE_URL}audio/audio2.m4a`,
}

const ERROR_MESSAGES = {
  'no-speech': 'Nenhuma fala reconhecida. O Amparo tentará ouvir novamente.',
  'not-allowed': 'O navegador bloqueou o reconhecimento de fala. Confira a permissão do site.',
  'service-not-allowed': 'O serviço de reconhecimento foi bloqueado pelo navegador.',
  'audio-capture': 'O reconhecimento não conseguiu acessar o dispositivo de áudio.',
  network: 'Falha de rede no serviço de reconhecimento de fala do navegador.',
  'language-not-supported': 'Português brasileiro não disponível no serviço de reconhecimento.',
  aborted: 'O reconhecimento foi interrompido.',
}

export function useVoiceConfirmation() {
  const [phase, setPhase] = useState('idle')
  const [attempt, setAttempt] = useState(0)
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [source, setSource] = useState(null)
  const [message, setMessage] = useState('')
  const [transcript, setTranscript] = useState('')
  const [isListening, setIsListening] = useState(false)
  const [recognitionStage, setRecognitionStage] = useState('Não iniciado')
  const [recognitionError, setRecognitionError] = useState('')
  const [micLevel, setMicLevel] = useState(0)
  const [microphoneDevice, setMicrophoneDevice] = useState('')
  const [microphoneStatus, setMicrophoneStatus] = useState(() => {
    if (typeof window === 'undefined') return 'unsupported'
    return window.SpeechRecognition || window.webkitSpeechRecognition
      ? 'off' : 'unsupported'
  })

  const phaseRef = useRef('idle')
  const sessionRef = useRef(0)
  const roundRef = useRef(0)
  const readyRef = useRef(false)
  const permissionRef = useRef(0)
  const recognitionRef = useRef(null)
  const audioRef = useRef(null)
  const onSafeRef = useRef(null)
  const manualListenRef = useRef(null)
  const meterRef = useRef({ stream: null, context: null })
  const timersRef = useRef({ countdown: null, timeout: null, audio: null, retry: null, meter: null })

  const setCurrentPhase = useCallback((value) => {
    phaseRef.current = value
    setPhase(value)
  }, [])

  const stopMeter = useCallback(() => {
    const meter = meterRef.current
    meterRef.current = { stream: null, context: null }
    meter.stream?.getTracks().forEach((track) => track.stop())
    if (meter.context) {
      meter.context.close().catch(() => {})
    }
    setMicLevel(0)
  }, [])

  const stopRecognition = useCallback(() => {
    const recognition = recognitionRef.current
    recognitionRef.current = null
    if (recognition) {
      recognition.onstart = null
      recognition.onaudiostart = null
      recognition.onsoundstart = null
      recognition.onspeechstart = null
      recognition.onresult = null
      recognition.onerror = null
      recognition.onend = null
      try { recognition.abort() } catch { /* Já finalizado. */ }
    }
    setIsListening(false)
  }, [])

  const cleanup = useCallback(() => {
    for (const [key, timer] of Object.entries(timersRef.current)) {
      if (timer != null) {
        if (key === 'countdown' || key === 'meter') clearInterval(timer)
        else clearTimeout(timer)
        timersRef.current[key] = null
      }
    }
    stopRecognition()
    stopMeter()
    const audio = audioRef.current
    audioRef.current = null
    if (audio) {
      audio.onended = null
      audio.onerror = null
      audio.pause()
      audio.removeAttribute('src')
    }
  }, [stopRecognition, stopMeter])

  const complete = useCallback((outcome) => {
    if (phaseRef.current !== 'speaking' && phaseRef.current !== 'waiting') return
    sessionRef.current += 1
    cleanup()
    manualListenRef.current = null
    setCurrentPhase(outcome)
    setSecondsLeft(0)
    setRecognitionStage('Concluído')

    if (outcome === 'safe') {
      setMessage('Resposta positiva recebida: suspeita descartada.')
      onSafeRef.current?.()
    } else if (outcome === 'help') {
      setMessage('Ajuda solicitada. Nenhum alerta real foi enviado.')
    } else {
      setMessage('Sem resposta após duas perguntas. Nenhum alerta real foi enviado.')
    }
  }, [cleanup, setCurrentPhase])

  const reset = useCallback(() => {
    sessionRef.current += 1
    roundRef.current = 0
    cleanup()
    manualListenRef.current = null
    onSafeRef.current = null
    setCurrentPhase('idle')
    setAttempt(0)
    setSecondsLeft(0)
    setSource(null)
    setMessage('')
    setTranscript('')
    setRecognitionStage('Não iniciado')
    setRecognitionError('')
  }, [cleanup, setCurrentPhase])

  // Pré-autorização explícita. Ter acesso pelo getUserMedia NÃO assegura
  // que o serviço SpeechRecognition funcionará (podem existir erros de rede).
  const enableHandsFree = useCallback(async () => {
    if (readyRef.current) return true
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!Recognition || !navigator.mediaDevices?.getUserMedia) {
      setMicrophoneStatus('unsupported')
      setMessage('Este navegador não oferece reconhecimento de fala compatível.')
      return false
    }
    const request = ++permissionRef.current
    setMicrophoneStatus('requesting')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true }, video: false,
      })
      const device = stream.getAudioTracks()[0]?.label ?? ''
      stream.getTracks().forEach((track) => track.stop())
      if (request !== permissionRef.current) return false
      readyRef.current = true
      setMicrophoneDevice(device)
      setMicrophoneStatus('ready')
      setMessage('Microfone autorizado. O reconhecimento será testado na próxima pergunta.')
      return true
    } catch (error) {
      if (request !== permissionRef.current) return false
      readyRef.current = false
      setMicrophoneStatus('blocked')
      setRecognitionError(error?.name ?? 'permission')
      setMessage('Não foi possível autorizar o microfone: ' + (error?.message ?? 'erro'))
      return false
    }
  }, [])

  const disableHandsFree = useCallback(() => {
    permissionRef.current += 1
    readyRef.current = false
    stopRecognition()
    stopMeter()
    setMicrophoneStatus('off')
    setMessage('Escuta automática desativada.')
  }, [stopRecognition, stopMeter])

  const start = useCallback((mode = 'test', onSafe = null) => {
    const session = ++sessionRef.current
    roundRef.current = 0
    cleanup()
    onSafeRef.current = onSafe
    manualListenRef.current = null
    setSource(mode)
    setAttempt(0)
    setSecondsLeft(0)
    setTranscript('')
    setRecognitionError('')
    setRecognitionStage('Não iniciado')
    setMessage('')

    async function startInputMeter(round) {
      // O medidor apenas calcula a amplitude do microfone, sem gravar áudio.
      if (!navigator.mediaDevices?.getUserMedia || !readyRef.current) return
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true }, video: false,
        })
        if (session !== sessionRef.current || round !== roundRef.current ||
          phaseRef.current !== 'waiting') {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        const AudioContextClass = window.AudioContext || window.webkitAudioContext
        if (!AudioContextClass) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        const context = new AudioContextClass()
        const analyser = context.createAnalyser()
        analyser.fftSize = 1024
        context.createMediaStreamSource(stream).connect(analyser)
        meterRef.current = { stream, context }
        setMicrophoneDevice(stream.getAudioTracks()[0]?.label ?? '')
        const values = new Uint8Array(analyser.fftSize)
        timersRef.current.meter = setInterval(() => {
          analyser.getByteTimeDomainData(values)
          const rms = Math.sqrt(values.reduce((acc, v) =>
            acc + ((v - 128) / 128) ** 2, 0) / values.length)
          setMicLevel(Math.min(100, Math.round(rms * 900)))
        }, 160)
      } catch (error) {
        setRecognitionError(error?.name ?? 'mic-meter')
        setMessage('Falha ao medir o microfone. Veja a permissão e o dispositivo de entrada.')
      }
    }

    function startRecognition(round, deadline) {
      if (session !== sessionRef.current || round !== roundRef.current ||
        phaseRef.current !== 'waiting' || recognitionRef.current) return
      const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition
      if (!Recognition) {
        setRecognitionError('unsupported')
        setRecognitionStage('Indisponível')
        return
      }
      const recognition = new Recognition()
      recognition.lang = 'pt-BR'
      recognition.continuous = false
      recognition.interimResults = false
      recognition.maxAlternatives = 1
      recognitionRef.current = recognition
      let canRetry = true

      recognition.onstart = () => {
        if (session !== sessionRef.current || round !== roundRef.current) return
        setIsListening(true)
        setRecognitionStage('Reconhecedor iniciado')
      }
      recognition.onaudiostart = () => {
        if (session !== sessionRef.current || round !== roundRef.current) return
        setRecognitionStage('Capturando áudio')
      }
      recognition.onsoundstart = () => {
        if (session !== sessionRef.current || round !== roundRef.current) return
        setRecognitionStage('Som detectado')
      }
      recognition.onspeechstart = () => {
        if (session !== sessionRef.current || round !== roundRef.current) return
        setRecognitionStage('Fala detectada')
      }
      recognition.onresult = (event) => {
        if (session !== sessionRef.current || round !== roundRef.current) return
        const spoken = event.results?.[0]?.[0]?.transcript?.trim() ?? ''
        setTranscript(spoken)
        setRecognitionStage('Transcrição recebida')
        const intent = interpretVoiceResponse(spoken)
        if (intent) complete(intent)
        else setMessage('Ouvi, mas não entendi a resposta. Diga “estou bem” ou “preciso de ajuda”.')
      }
      recognition.onerror = (event) => {
        if (session !== sessionRef.current || round !== roundRef.current) return
        const code = event.error ?? 'unknown'
        setRecognitionError(code)
        setRecognitionStage('Falha de reconhecimento')
        setIsListening(false)
        setMessage(ERROR_MESSAGES[code] ?? `Erro no reconhecimento: ${code}`)
        console.warn('[Amparo] SpeechRecognition:', code, event.message ?? '')
        if (!['no-speech', 'aborted'].includes(code)) canRetry = false
        if (['not-allowed', 'service-not-allowed', 'audio-capture'].includes(code)) {
          readyRef.current = false
          setMicrophoneStatus('blocked')
        }
      }
      recognition.onend = () => {
        if (recognitionRef.current === recognition) recognitionRef.current = null
        if (session !== sessionRef.current || round !== roundRef.current) return
        setIsListening(false)
        if (canRetry && phaseRef.current === 'waiting' &&
          Date.now() < deadline - 900) {
          timersRef.current.retry = setTimeout(() => {
            timersRef.current.retry = null
            startRecognition(round, deadline)
          }, RESTART_DELAY_MS)
        }
      }
      try {
        recognition.start()
        setRecognitionStage('Iniciando reconhecimento...')
      } catch (error) {
        recognitionRef.current = null
        setRecognitionError(error?.name ?? 'start-failed')
        setRecognitionStage('Falha ao iniciar')
        setMessage('Falha ao iniciar reconhecimento: ' + (error?.message ?? 'erro'))
      }
    }

    function beginWaiting(round) {
      if (session !== sessionRef.current || round !== roundRef.current) return
      setCurrentPhase('waiting')
      const deadline = Date.now() + RESPONSE_MS
      setSecondsLeft(RESPONSE_MS / 1000)
      manualListenRef.current = () => startRecognition(round, deadline)
      timersRef.current.countdown = setInterval(() => {
        if (session !== sessionRef.current || round !== roundRef.current) return
        setSecondsLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)))
      }, 250)
      timersRef.current.timeout = setTimeout(() => {
        if (session !== sessionRef.current || round !== roundRef.current) return
        if (round === 1) ask(round + 1)
        else complete('unanswered')
      }, RESPONSE_MS)

      if (readyRef.current) {
        setRecognitionStage('Preparando microfone...')
        // A medição independe do serviço externo de reconhecimento.
        startInputMeter(round)
        timersRef.current.retry = setTimeout(() => {
          timersRef.current.retry = null
          startRecognition(round, deadline)
        }, 350)
      } else {
        setRecognitionStage('Microfone não autorizado')
        setMessage('Escuta automática desativada. Autorize antes de iniciar o monitoramento.')
      }
    }

    function ask(round) {
      if (session !== sessionRef.current) return
      roundRef.current = round
      cleanup()
      manualListenRef.current = null
      setCurrentPhase('speaking')
      setAttempt(round)
      setSecondsLeft(0)
      setRecognitionStage('Aguardando fim da pergunta gravada')
      setMessage('Reproduzindo áudio gravado...')
      const audio = new Audio(AUDIO_FILES[round])
      audioRef.current = audio
      let done = false
      function finish() {
        if (done || session !== sessionRef.current || round !== roundRef.current) return
        done = true
        if (timersRef.current.audio != null) {
          clearTimeout(timersRef.current.audio)
          timersRef.current.audio = null
        }
        beginWaiting(round)
      }
      audio.onended = finish
      audio.onerror = () => {
        setMessage(`Não encontrei audio${round}.m4a em public/audio/.`)
        finish()
      }
      timersRef.current.audio = setTimeout(() => {
        audio.pause()
        finish()
      }, AUDIO_TIMEOUT_MS)
      audio.play().catch((error) => {
        setMessage('O navegador bloqueou a reprodução de áudio: ' + (error?.name ?? 'erro'))
        finish()
      })
    }

    ask(1)
  }, [cleanup, complete, setCurrentPhase])

  const listen = useCallback(() => {
    manualListenRef.current?.()
  }, [])

  useEffect(() => () => {
    permissionRef.current += 1
    sessionRef.current += 1
    cleanup()
  }, [cleanup])

  return {
    phase, attempt, secondsLeft, source, message, transcript, isListening,
    recognitionStage, recognitionError, micLevel, microphoneDevice,
    microphoneStatus, start, reset, listen,
    enableHandsFree, disableHandsFree,
    answerSafe: () => complete('safe'),
    answerHelp: () => complete('help'),
  }
}
