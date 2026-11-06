import { useCallback, useEffect, useRef, useState } from 'react'

const RESPONSE_TIME_MS = 8000
const AUDIO_TIMEOUT_MS = 12000
const LISTEN_RETRY_MS = 300

// Esses arquivos são a única voz do Amparo.
const AUDIO_FILES = {
  1: `${import.meta.env.BASE_URL}audio/audio1.m4a`,
  2: `${import.meta.env.BASE_URL}audio/audio2.m4a`,
}

function interpretResponse(transcript) {
  const phrase = transcript
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  if (!phrase) return null

  if (/\b(nao preciso de ajuda|nao precisa de ajuda)\b/.test(phrase)) {
    return 'safe'
  }

  if (
    /\b(nao estou bem|nao to bem|estou mal|to mal|preciso de ajuda|me ajuda|socorro|me machuquei|me feri)\b/.test(phrase) ||
    phrase === 'nao' ||
    phrase === 'ajuda'
  ) {
    return 'help'
  }

  if (
    /\b(estou bem|to bem|tudo bem|pode cancelar|estou legal)\b/.test(phrase) ||
    phrase === 'sim'
  ) {
    return 'safe'
  }

  return null
}

export function useVoiceConfirmation() {
  const [phase, setPhase] = useState('idle')
  const [attempt, setAttempt] = useState(0)
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [source, setSource] = useState(null)
  const [message, setMessage] = useState('')
  const [transcript, setTranscript] = useState('')
  const [isListening, setIsListening] = useState(false)
  const [microphoneStatus, setMicrophoneStatus] = useState(() => {
    if (typeof window === 'undefined') return 'unsupported'
    return window.SpeechRecognition || window.webkitSpeechRecognition
      ? 'off'
      : 'unsupported'
  })

  const phaseRef = useRef('idle')
  const sessionRef = useRef(0)
  const roundRef = useRef(0)
  const permissionRequestRef = useRef(0)
  const microphoneReadyRef = useRef(false)
  const recognitionRef = useRef(null)
  const audioRef = useRef(null)
  const listenRef = useRef(null)
  const onSafeRef = useRef(null)
  const timersRef = useRef({ countdown: null, timeout: null, audio: null, retry: null })

  const changePhase = useCallback((nextPhase) => {
    phaseRef.current = nextPhase
    setPhase(nextPhase)
  }, [])

  const stopRecognition = useCallback(() => {
    const recognition = recognitionRef.current
    recognitionRef.current = null

    if (recognition) {
      recognition.onstart = null
      recognition.onaudiostart = null
      recognition.onresult = null
      recognition.onerror = null
      recognition.onend = null

      try {
        recognition.abort()
      } catch {
        // O reconhecimento pode já estar encerrado.
      }
    }

    setIsListening(false)
  }, [])

  const clearRuntime = useCallback(() => {
    const timers = timersRef.current

    for (const key of Object.keys(timers)) {
      if (timers[key] !== null) {
        if (key === 'countdown') clearInterval(timers[key])
        else clearTimeout(timers[key])
        timers[key] = null
      }
    }

    stopRecognition()

    const audio = audioRef.current
    audioRef.current = null

    if (audio) {
      audio.onended = null
      audio.onerror = null
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
    }
  }, [stopRecognition])

  const complete = useCallback((outcome) => {
    if (phaseRef.current !== 'speaking' && phaseRef.current !== 'waiting') {
      return
    }

    sessionRef.current += 1
    clearRuntime()
    listenRef.current = null
    changePhase(outcome)
    setSecondsLeft(0)

    if (outcome === 'safe') {
      setMessage('Você confirmou que está bem. Protocolo encerrado.')
      onSafeRef.current?.()
    } else if (outcome === 'help') {
      setMessage('Ajuda solicitada. Nenhum alerta real foi enviado.')
    } else {
      setMessage('Sem resposta após duas perguntas. Nenhum alerta real foi enviado.')
    }
  }, [changePhase, clearRuntime])

  const reset = useCallback(() => {
    sessionRef.current += 1
    roundRef.current = 0
    clearRuntime()
    listenRef.current = null
    onSafeRef.current = null

    changePhase('idle')
    setAttempt(0)
    setSecondsLeft(0)
    setSource(null)
    setMessage('')
    setTranscript('')
  }, [changePhase, clearRuntime])

  // A autorização acontece uma vez, com ação explícita do usuário.
  // O fluxo da queda não precisa de novo clique para TENTAR ouvir.
  const enableHandsFree = useCallback(async () => {
    if (microphoneReadyRef.current) return true

    const Recognition =
      window.SpeechRecognition || window.webkitSpeechRecognition

    if (!Recognition || !navigator.mediaDevices?.getUserMedia) {
      setMicrophoneStatus('unsupported')
      setMessage('Reconhecimento de voz indisponível neste navegador.')
      return false
    }

    const requestId = ++permissionRequestRef.current
    setMicrophoneStatus('requesting')
    setMessage('Solicitando permissão de microfone...')

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: false,
      })

      // A permissão foi obtida; não mantemos uma gravação contínua.
      stream.getTracks().forEach((track) => track.stop())

      if (requestId !== permissionRequestRef.current) return false

      microphoneReadyRef.current = true
      setMicrophoneStatus('ready')
      setMessage('Microfone autorizado. A escuta começará após cada pergunta.')
      return true
    } catch (error) {
      if (requestId !== permissionRequestRef.current) return false

      console.warn('Falha ao autorizar microfone:', error)
      microphoneReadyRef.current = false
      setMicrophoneStatus('blocked')
      setMessage(
        error?.name === 'NotAllowedError'
          ? 'Permissão de microfone negada. Autorize nas configurações do navegador.'
          : 'Não foi possível acessar o microfone. Confira o dispositivo e a permissão.'
      )
      return false
    }
  }, [])

  const disableHandsFree = useCallback(() => {
    permissionRequestRef.current += 1
    microphoneReadyRef.current = false
    stopRecognition()
    setMicrophoneStatus('off')
    setMessage('Escuta automática desativada.')
  }, [stopRecognition])

  const start = useCallback((mode = 'test', onSafe = null) => {
    const session = ++sessionRef.current
    roundRef.current = 0
    clearRuntime()
    listenRef.current = null
    onSafeRef.current = onSafe

    setSource(mode)
    setAttempt(0)
    setSecondsLeft(0)
    setTranscript('')
    setMessage('')

    function startListening(round, deadline, manual = false) {
      if (
        session !== sessionRef.current ||
        round !== roundRef.current ||
        phaseRef.current !== 'waiting' ||
        recognitionRef.current ||
        (!manual && !microphoneReadyRef.current)
      ) {
        return
      }

      const Recognition =
        window.SpeechRecognition || window.webkitSpeechRecognition

      if (!Recognition) {
        setMessage('Reconhecimento de voz não suportado. Use os botões.')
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
        setMessage('Ouvindo sua resposta...')

        if (manual) {
          microphoneReadyRef.current = true
          setMicrophoneStatus('ready')
        }
      }

      recognition.onaudiostart = () => {
        if (session !== sessionRef.current || round !== roundRef.current) return
        setIsListening(true)
      }

      recognition.onresult = (event) => {
        if (session !== sessionRef.current || round !== roundRef.current) return

        const spoken = event.results?.[0]?.[0]?.transcript?.trim() ?? ''
        setTranscript(spoken)

        const response = interpretResponse(spoken)

        if (response) {
          complete(response)
        } else {
          setMessage('Não entendi. Diga “estou bem” ou “preciso de ajuda”.')
        }
      }

      recognition.onerror = (event) => {
        if (session !== sessionRef.current || round !== roundRef.current) return

        setIsListening(false)
        console.warn('Erro no reconhecimento de fala:', event.error)

        if (event.error === 'no-speech' || event.error === 'aborted') {
          setMessage('Nenhuma resposta reconhecida. Tentando ouvir novamente...')
          return
        }

        canRetry = false

        if (
          event.error === 'not-allowed' ||
          event.error === 'service-not-allowed' ||
          event.error === 'audio-capture'
        ) {
          microphoneReadyRef.current = false
          setMicrophoneStatus('blocked')
        }

        setMessage(
          `Falha no reconhecimento (${event.error}). Use os botões ou tente o microfone novamente.`
        )
      }

      recognition.onend = () => {
        if (recognitionRef.current === recognition) {
          recognitionRef.current = null
        }

        if (session !== sessionRef.current || round !== roundRef.current) return

        setIsListening(false)

        if (
          canRetry &&
          microphoneReadyRef.current &&
          phaseRef.current === 'waiting' &&
          Date.now() < deadline - 700
        ) {
          timersRef.current.retry = setTimeout(() => {
            timersRef.current.retry = null
            startListening(round, deadline)
          }, LISTEN_RETRY_MS)
        }
      }

      try {
        recognition.start()
      } catch (error) {
        recognitionRef.current = null
        setIsListening(false)
        console.warn('Não foi possível iniciar SpeechRecognition:', error)
        setMessage(
          `Não foi possível iniciar a escuta (${error?.name ?? 'erro'}). Use os botões.`
        )
      }
    }

    function beginWaiting(round) {
      if (session !== sessionRef.current || round !== roundRef.current) return

      changePhase('waiting')
      setSecondsLeft(RESPONSE_TIME_MS / 1000)
      const deadline = Date.now() + RESPONSE_TIME_MS

      listenRef.current = () => startListening(round, deadline, true)

      timersRef.current.countdown = setInterval(() => {
        if (session !== sessionRef.current || round !== roundRef.current) return
        setSecondsLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)))
      }, 250)

      timersRef.current.timeout = setTimeout(() => {
        if (session !== sessionRef.current || round !== roundRef.current) return
        if (round === 1) askQuestion(2)
        else complete('unanswered')
      }, RESPONSE_TIME_MS)

      if (microphoneReadyRef.current) {
        setMessage('Preparando a escuta automática...')
        timersRef.current.retry = setTimeout(() => {
          timersRef.current.retry = null
          startListening(round, deadline)
        }, 200)
      } else {
        setMessage('Microfone não preparado. Use os botões ou tente ativá-lo.')
      }
    }

    function askQuestion(round) {
      if (session !== sessionRef.current) return

      roundRef.current = round
      clearRuntime()
      listenRef.current = null
      changePhase('speaking')
      setAttempt(round)
      setSecondsLeft(0)
      setMessage('Reproduzindo a pergunta gravada...')

      const audio = new Audio(AUDIO_FILES[round])
      audio.preload = 'auto'
      audioRef.current = audio
      let finished = false

      function finishPlayback() {
        if (
          finished ||
          session !== sessionRef.current ||
          round !== roundRef.current
        ) {
          return
        }

        finished = true

        if (timersRef.current.audio !== null) {
          clearTimeout(timersRef.current.audio)
          timersRef.current.audio = null
        }

        beginWaiting(round)
      }

      audio.onended = finishPlayback
      audio.onerror = () => {
        setMessage(
          `Não foi possível tocar audio${round}.m4a. Confira public/audio/.`
        )
        finishPlayback()
      }

      timersRef.current.audio = setTimeout(() => {
        setMessage('O áudio demorou a terminar. Iniciando a escuta.')
        audio.pause()
        finishPlayback()
      }, AUDIO_TIMEOUT_MS)

      audio.play().catch((error) => {
        console.warn('Falha na reprodução do áudio:', error)
        setMessage('O navegador bloqueou o áudio. Verifique o volume e a permissão de reprodução.')
        finishPlayback()
      })
    }

    askQuestion(1)
  }, [changePhase, clearRuntime, complete])

  const listen = useCallback(() => {
    listenRef.current?.()
  }, [])

  useEffect(() => () => {
    permissionRequestRef.current += 1
    sessionRef.current += 1
    clearRuntime()
  }, [clearRuntime])

  return {
    phase,
    attempt,
    secondsLeft,
    source,
    message,
    transcript,
    isListening,
    microphoneStatus,
    start,
    reset,
    listen,
    enableHandsFree,
    disableHandsFree,
    answerSafe: () => complete('safe'),
    answerHelp: () => complete('help'),
  }
}
