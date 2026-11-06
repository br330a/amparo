import { useEffect, useRef } from 'react'
import { useVoiceConfirmation } from '../hooks/useVoiceConfirmation'

export default function VoiceConfirmation({
  cameraActive,
  fallState,
  onDismissFall,
}) {
  const {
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
    answerSafe,
    answerHelp,
  } = useVoiceConfirmation()

  const handledFallRef = useRef(false)
  const onDismissRef = useRef(onDismissFall)

  useEffect(() => {
    onDismissRef.current = onDismissFall
  }, [onDismissFall])

  useEffect(() => {
    if (!cameraActive || fallState !== 'suspeita') {
      handledFallRef.current = false
      return
    }

    if (!handledFallRef.current) {
      handledFallRef.current = true
      start('fall', () => onDismissRef.current?.())
    }
  }, [cameraActive, fallState, start])

  useEffect(() => {
    if (
      source === 'fall' &&
      (phase === 'speaking' || phase === 'waiting') &&
      (!cameraActive || fallState !== 'suspeita')
    ) {
      reset()
    }
  }, [cameraActive, fallState, source, phase, reset])

  const inProgress = phase === 'speaking' || phase === 'waiting'
  const ready = microphoneStatus === 'ready'

  async function startSimulation() {
    // O clique na simulação já pode solicitar a autorização inicial.
    if (!ready && microphoneStatus !== 'unsupported') {
      await enableHandsFree()
    }

    start('test')
  }

  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">
          Confirmação por voz
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Após uma possível queda, o Amparo faz duas perguntas e
          tenta ouvir sua resposta automaticamente.
        </p>
      </div>

      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
        <p className="font-medium text-slate-800">
          Microfone para respostas automáticas
        </p>

        <p className="mt-1 text-sm text-slate-600">
          {microphoneStatus === 'ready'
            ? 'Permissão concedida. A escuta será iniciada após cada áudio.'
            : microphoneStatus === 'requesting'
              ? 'Aguardando autorização do microfone...'
              : microphoneStatus === 'unsupported'
                ? 'Reconhecimento de fala indisponível neste navegador.'
                : microphoneStatus === 'blocked'
                  ? 'Microfone ou reconhecimento bloqueado. Verifique as permissões.'
                  : 'Antes de monitorar quedas, autorize o microfone uma vez.'}
        </p>

        {microphoneStatus !== 'unsupported' && (
          <div className="mt-3 flex flex-wrap gap-2">
            {ready ? (
              <button
                type="button"
                onClick={disableHandsFree}
                disabled={inProgress}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 disabled:opacity-50"
              >
                Desativar microfone automático
              </button>
            ) : (
              <button
                type="button"
                onClick={enableHandsFree}
                disabled={inProgress || microphoneStatus === 'requesting'}
                className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                {microphoneStatus === 'requesting'
                  ? 'Autorizando...'
                  : 'Ativar escuta automática'}
              </button>
            )}
          </div>
        )}
      </div>

      <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
        <p className="font-medium text-blue-950">Voz do Amparo</p>
        <p className="mt-1 text-sm text-blue-800">
          Áudios gravados ativados automaticamente:
          {' '}<code>audio1.m4a</code> e <code>audio2.m4a</code>.
        </p>
      </div>

      {source === 'test' && phase !== 'idle' && (
        <p className="rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-800">
          Simulação: nenhuma queda real foi detectada.
        </p>
      )}

      {phase === 'idle' && (
        <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
          Aguardando possível queda. Você também pode testar
          o protocolo sem ligar a câmera.
        </p>
      )}

      {inProgress && (
        <div className="space-y-3">
          <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
            <p className="text-sm text-blue-700">Pergunta {attempt} de 2</p>
            <p className="mt-1 text-xl font-semibold text-blue-950">
              {attempt === 1
                ? 'Oi! Você tá bem?'
                : 'Ei! Você tá bem? Me responde, por favor.'}
            </p>
            <p className="mt-2 text-sm text-blue-800">
              {phase === 'speaking'
                ? 'Reproduzindo áudio gravado...'
                : `Tempo para responder: ${secondsLeft} s`}
            </p>
            {phase === 'waiting' && (
              <p className="mt-2 font-medium text-blue-900">
                {isListening
                  ? 'Microfone ouvindo agora. Pode falar!'
                  : ready
                    ? 'Iniciando reconhecimento de voz...'
                    : 'Escuta automática indisponível. Use os botões.'}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={answerSafe}
              className="rounded-lg bg-green-700 px-5 py-3 font-medium text-white"
            >
              Estou bem
            </button>
            <button
              type="button"
              onClick={answerHelp}
              className="rounded-lg bg-red-700 px-5 py-3 font-medium text-white"
            >
              Preciso de ajuda
            </button>
          </div>

          {phase === 'waiting' &&
            microphoneStatus !== 'unsupported' &&
            !isListening && (
              <button
                type="button"
                onClick={listen}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
              >
                Tentar microfone novamente
              </button>
            )}
        </div>
      )}

      {phase === 'safe' && (
        <p className="rounded-lg border border-green-200 bg-green-50 p-4 font-medium text-green-800">
          Você informou que está bem. Protocolo encerrado.
        </p>
      )}

      {phase === 'help' && (
        <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-4 text-red-800">
          Ajuda solicitada. O protótipo ainda não envia alertas reais.
        </p>
      )}

      {phase === 'unanswered' && (
        <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-800">
          Não houve resposta após duas perguntas. Nenhum alerta real foi enviado.
        </p>
      )}

      {message && (
        <p aria-live="polite" className="text-sm text-slate-600">
          {message}
        </p>
      )}

      {transcript && (
        <p className="text-sm text-slate-600">
          Resposta reconhecida: <strong>{transcript}</strong>
        </p>
      )}

      {source === 'test' && inProgress && (
        <button
          type="button"
          onClick={reset}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
        >
          Encerrar simulação
        </button>
      )}

      {fallState !== 'suspeita' && !inProgress && (
        <button
          type="button"
          onClick={startSimulation}
          disabled={microphoneStatus === 'requesting'}
          className="rounded-lg border border-blue-300 px-4 py-2.5 text-sm font-medium text-blue-800 disabled:opacity-50"
        >
          Simular protocolo de voz
        </button>
      )}

      <p className="text-xs text-slate-500">
        O microfone é ativado durante a escuta, após as perguntas.
        O reconhecimento depende do navegador e pode utilizar
        serviços externos. O Amparo não grava áudio nem salva
        transcrições no banco de dados nesta etapa.
      </p>
    </section>
  )
}
