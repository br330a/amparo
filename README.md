# Amparo — CitizenTech | FIAP Global Solution 2026.2

Protótipo experimental de acompanhamento visual para identificar **movimentos potencialmente compatíveis com uma queda**, solicitar confirmação da pessoa por voz e simular um fluxo de assistência.

## Ficha CitizenTech

- **Problema:** uma pessoa sozinha pode sofrer uma queda e não conseguir solicitar ajuda imediatamente.
- **Público potencial:** pessoas idosas ou com necessidade de acompanhamento, familiares e cuidadores.
- **Proposta:** câmera fixa + reconhecimento corporal no navegador + confirmação por voz.
- **ODS relacionada:** ODS 3 — Saúde e Bem-Estar.
- **Contexto:** proposta acadêmica de solução para a comunidade, ainda sem validação em campo.
- **Integrantes:** Bruno Gonçalves Minitti (RM 571981), Nicolas Gomes de Almeida (RM 573079) e Lucas Ferreira Rodrigues Silva (RM 569742).

## Funcionalidades presentes nesta versão

- Webcam e pontos corporais com MediaPipe Pose Landmarker (modelo Full).
- Classificação experimental de **em pé, sentado, deitado e agachado**.
- Caminhada estimada quando há padrão de passos **e deslocamento aparente na imagem**.
- Detecção experimental de suspeitas de queda por **movimento rápido + permanência em condição baixa ou inclinada**, com indicadores e horários.
- Duas perguntas gravadas em `.m4a`; tentativa de reconhecimento de respostas por voz, ou botões de confirmação.
- Diagnóstico de permissão, entrada do microfone e evento do reconhecimento de fala.
- Testes unitários com sequências sintéticas (não validados em quedas reais).
- **Laboratório de vídeos:** análise local de clips rotulados, métricas VP/VN/FP/FN, primeira suspeita, rastreamento, tempo de inferência, relatório JSON e comparação com relatório de versão anterior.

**Importante:** não é dispositivo médico ou sistema de emergência certificado. O protótipo pode gerar falsos alarmes e deixar de reconhecer quedas. **Não envia notificações reais nem aciona serviços de emergência.** Não faça quedas reais para testá-lo.

## Requisitos e execução

Node.js compatível com as versões de Vite instaladas; navegador moderno com permissão de câmera. Para usar o reconhecimento de fala, preferencialmente Chrome ou Edge em `localhost` ou HTTPS, com permissão de microfone e acesso ao serviço de fala do navegador.

```bash
npm ci
npm run dev
```

Para validar:

```bash
npm test
npm run lint
npm run build
```

## Laboratório de avaliação

Abra a aba **Laboratório de vídeos**, selecione um vídeo local curto (MP4 ou WebM) e informe o que ocorre nele. O Amparo reproduz a análise com o **mesmo classificador e detector da câmera**, em amostras de aproximadamente 120 ms; nenhum vídeo é enviado ou gravado. Exportações contêm métricas derivadas e nomes dos arquivos, não pixels do vídeo. Para verificar mudanças futuras, importe um relatório de versão anterior e rode os mesmos arquivos.

Leia [docs/AVALIACAO-QUEDAS.md](docs/AVALIACAO-QUEDAS.md) para cenários, métricas e limites. **Não provoque quedas físicas para teste.**

## Áudios

O Amparo utiliza automaticamente os arquivos abaixo (MP4/AAC `.m4a`, dependente do suporte do navegador):

- `public/audio/audio1.m4a` — “Oi! Você tá bem?”
- `public/audio/audio2.m4a` — “Ei! Você tá bem? Me responde, por favor.”

Os arquivos foram fornecidos para este protótipo. A interface não oferece seletor de voz; a reprodução de áudio não requer envio para um serviço de TTS em tempo real.

## Privacidade e limites

- A imagem é processada no navegador; o protótipo não implementa gravação de vídeo.
- O nível do microfone é calculado localmente; o protótipo não salva gravações nem históricos de áudio.
- **SpeechRecognition pode processar áudio em um serviço externo do navegador.** A autorização pelo `getUserMedia` não assegura que o reconhecimento funcionará.
- O detector requer câmera fixa, iluminação/enquadramento adequados e pessoa suficientemente visível.
- Em testes de software, simule coordenadas ou use vídeos com consentimento, sem provocar quedas físicas.

## Arquitetura atual

- `src/services/poseLandmarker.js`: inicialização da IA.
- `src/components/PoseCamera.jsx`: webcam, análise e interface.
- `src/utils/classifyPosture.js`: postura + indicadores.
- `src/utils/detectWalking.js`: movimento e deslocamento.
- `src/utils/detectFall.js`: máquina de estados da suspeita de queda.
- `src/hooks/useVoiceConfirmation.js`: áudio, permissões e reconhecimento.
- `src/components/VoiceConfirmation.jsx`: interface e diagnóstico de voz.
- `src/utils/interpretVoiceResponse.js`: interpretação local de textos transcritos.
- `src/components/VideoEvaluation.jsx`: laboratório de análise de vídeos locais.
- `src/hooks/useVideoEvaluation.js`: seleção, cancelamento e coleta dos resultados.
- `src/utils/runVideoEvaluation.js`: inferência por quadros e reprodução do detector temporal.
- `src/utils/evaluationMetrics.js`: métricas por vídeo e por conjunto.
- `src/utils/compareEvaluations.js`: comparação de relatórios entre versões.

## Próximas entregas

Dashboard completo, histórico persistente de eventos, API e CRUD externo, contatos de emergência, integração com Edge/IoT e documentação acadêmica final. Essas funcionalidades **ainda não estão implementadas** neste ZIP.

Consulte também `AI.md` para transparência sobre o uso de ferramentas de IA.
