import { useEffect, useRef } from 'react'
import { useVoiceConfirmation } from '../hooks/useVoiceConfirmation'

export default function VoiceConfirmation({ cameraActive, fallState, onDismissFall, onFallOutcome }) {
  const {
    phase, attempt, secondsLeft, source, message, transcript,
    isListening, recognitionStage, recognitionError, micLevel,
    microphoneDevice, microphoneStatus, start, reset, listen,
    enableHandsFree, disableHandsFree, answerSafe, answerHelp,
  } = useVoiceConfirmation()

  const handledFallRef = useRef(false)
  const onDismissRef = useRef(onDismissFall)
  const onOutcomeRef = useRef(onFallOutcome)
  const reportedOutcomeRef = useRef(false)

  useEffect(() => {
    onDismissRef.current = onDismissFall
    onOutcomeRef.current = onFallOutcome
  }, [onDismissFall, onFallOutcome])

  useEffect(() => {
    if (!cameraActive || fallState !== 'suspeita') {
      handledFallRef.current = false
      return
    }
    if (!handledFallRef.current) {
      handledFallRef.current = true
      start('fall', () => onDismissRef.current?.('safe'))
    }
  }, [cameraActive, fallState, start])

  useEffect(() => {
    if (source === 'fall' &&
      (phase === 'speaking' || phase === 'waiting') &&
      (!cameraActive || fallState !== 'suspeita')) {
      reset()
    }
  }, [cameraActive, fallState, source, phase, reset])

  useEffect(() => {
    if (source !== 'fall' || !['safe', 'help', 'unanswered'].includes(phase)) {
      reportedOutcomeRef.current = false
      return
    }
    if (reportedOutcomeRef.current) return
    reportedOutcomeRef.current = true
    onOutcomeRef.current?.(phase)
  }, [source, phase])

  const inProgress = phase === 'speaking' || phase === 'waiting'
  const ready = microphoneStatus === 'ready'

  async function startSimulation() {
    if (!ready && microphoneStatus !== 'unsupported') {
      await enableHandsFree()
    }
    start('test')
  }

  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Confirmação por voz</h2>
        <p className="mt-1 text-sm text-slate-600">
          O Amparo reproduz as duas perguntas gravadas e tenta escutar automaticamente
          após cada uma. Os botões funcionam mesmo sem reconhecimento de fala.
        </p>
      </div>

      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
        <p className="font-medium text-slate-800">Preparação do microfone</p>
        <p className="mt-1 text-sm text-slate-600">
          {microphoneStatus === 'ready'
            ? 'Permissão concedida. O reconhecimento será iniciado após cada áudio.'
            : microphoneStatus === 'requesting'
              ? 'Aguardando autorização do navegador...'
              : microphoneStatus === 'unsupported'
                ? 'Este navegador não oferece SpeechRecognition compatível.'
                : microphoneStatus === 'blocked'
                  ? 'Microfone/reconhecimento bloqueado. Verifique permissões do site e dispositivo.'
                  : 'Clique uma vez para autorizar antes de iniciar o monitoramento.'}
        </p>
        {microphoneDevice && (
          <p className="mt-1 text-xs text-slate-500">
            Dispositivo de entrada: {microphoneDevice}
          </p>
        )}
        {microphoneStatus !== 'unsupported' && (
          <div className="mt-3 flex flex-wrap gap-2">
            {ready ? (
              <button type="button" onClick={disableHandsFree} disabled={inProgress}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium disabled:opacity-50">
                Desativar escuta automática
              </button>
            ) : (
              <button type="button" onClick={enableHandsFree}
                disabled={inProgress || microphoneStatus === 'requesting'}
                className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
                {microphoneStatus === 'requesting' ? 'Autorizando...' : 'Ativar escuta automática'}
              </button>
            )}
          </div>
        )}
      </div>

      {source === 'test' && phase !== 'idle' && (
        <p className="rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-800">
          Modo de simulação: nenhuma queda foi detectada.
        </p>
      )}

      {phase === 'idle' && (
        <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
          Aguardando uma suspeita. Também é possível testar sem ligar a câmera.
        </p>
      )}

      {inProgress && (
        <div className="space-y-3">
          <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
            <p className="text-sm text-blue-700">Pergunta {attempt} de 2</p>
            <p className="mt-1 text-xl font-semibold text-blue-950">
              {attempt === 1 ? 'Oi! Você tá bem?' : 'Ei! Você tá bem? Me responde, por favor.'}
            </p>
            <p className="mt-2 text-sm text-blue-800">
              {phase === 'speaking'
                ? 'Reproduzindo áudio gravado...'
                : `Escutando por até ${secondsLeft} segundos`}
            </p>
          </div>

          {phase === 'waiting' && (
            <div className="rounded-lg border border-slate-200 p-4">
              <p className="text-sm font-medium text-slate-800">Diagnóstico da escuta</p>
              <p className="mt-2 text-sm text-slate-600">
                Reconhecimento: <strong>{recognitionStage}</strong>
              </p>
              <p className="mt-1 text-sm text-slate-600">
                Entrada de microfone: {micLevel > 3 ? 'Sinal detectado' : 'Sem sinal significativo'}
              </p>
              <div role="meter" aria-label="Nível do microfone" aria-valuemin={0}
                aria-valuemax={100} aria-valuenow={micLevel}
                className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
                <div className="h-full bg-blue-600 transition-all" style={{ width: `${micLevel}%` }} />
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Se a barra mexer enquanto você fala, o microfone recebe som.
                Isso não garante que o serviço do navegador consiga transcrevê-lo.
              </p>
              <p className="mt-2 text-sm font-medium text-blue-900">
                {isListening ? 'Reconhecimento ativo. Pode falar!' : 'Preparando ou reiniciando reconhecimento...'}
              </p>
              {recognitionError && (
                <p role="status" className="mt-2 text-sm text-amber-800">
                  Código do último erro: <strong>{recognitionError}</strong>
                </p>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={answerSafe}
              className="rounded-lg bg-green-700 px-5 py-3 font-medium text-white">
              Estou bem
            </button>
            <button type="button" onClick={answerHelp}
              className="rounded-lg bg-red-700 px-5 py-3 font-medium text-white">
              Preciso de ajuda
            </button>
          </div>

          {phase === 'waiting' && microphoneStatus !== 'unsupported' && !isListening && (
            <button type="button" onClick={listen}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">
              Tentar reconhecimento novamente
            </button>
          )}
        </div>
      )}

      {phase === 'safe' && (
        <p className="rounded-lg border border-green-200 bg-green-50 p-4 font-medium text-green-800">
          Pessoa informou que está bem. Protocolo encerrado.
        </p>
      )}
      {phase === 'help' && (
        <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-4 text-red-800">
          Ajuda solicitada. Nenhum contato ou serviço de emergência foi acionado.
        </p>
      )}
      {phase === 'unanswered' && (
        <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-800">
          Sem resposta após duas perguntas. Nenhum alerta real foi enviado.
        </p>
      )}

      {message && <p aria-live="polite" className="text-sm text-slate-600">{message}</p>}
      {transcript && (
        <p className="text-sm text-slate-600">Texto reconhecido: <strong>{transcript}</strong></p>
      )}

      {source === 'test' && inProgress && (
        <button type="button" onClick={reset}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">
          Encerrar simulação
        </button>
      )}
      {fallState !== 'suspeita' && !inProgress && (
        <button type="button" onClick={startSimulation}
          disabled={microphoneStatus === 'requesting'}
          className="rounded-lg border border-blue-300 px-4 py-2.5 text-sm font-medium text-blue-800 disabled:opacity-50">
          Simular protocolo de voz
        </button>
      )}

      <p className="text-xs text-slate-500">
        Microfone ativado apenas durante a escuta. O sinal de áudio não é salvo.
        SpeechRecognition pode usar servidores do navegador. Protótipo experimental:
        não substitui acompanhamento humano ou serviços de emergência.
      </p>
    </section>
  )
}
