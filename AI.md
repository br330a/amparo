# Uso de Inteligência Artificial — Amparo

## Ferramentas e finalidades

**ChatGPT (OpenAI):** apoio ao planejamento da arquitetura React/Vite/Tailwind, implementação iterativa da câmera MediaPipe, classificação por regras, análise temporal de caminhada e suspeita de queda, fluxo de confirmação por voz e geração de testes sintéticos. O código foi revisado e testado em conjunto com a equipe, sem tratar sugestões da IA como validação científica.

**MediaPipe Pose Landmarker (Google):** modelo pré-treinado executado no navegador para estimar landmarks corporais 2D e 3D. Ele **não é um classificador de quedas**: a decisão de possível queda é uma heurística adicional implementada pela aplicação.

**Amazon Polly (AWS), conforme uso relatado pela equipe:** geração dos dois arquivos de fala curtos incorporados ao projeto em `public/audio`. A aplicação reproduz os arquivos locais, sem chamar o Polly em tempo real.

## Interações representativas com a IA generativa

1. Como iniciar um projeto React com Vite e Tailwind e organizar componentes, hooks, serviços e utilitários?
2. Como usar a webcam com MediaPipe Pose Landmarker em modo VIDEO e desenhar articulações em um canvas, sem armazenar vídeo?
3. Como distinguir posturas comuns e caminhada com deslocamento aparente em vez de apenas movimento das pernas?
4. Como detectar possíveis quedas analisando movimento temporal, evitar alertas por deitar lentamente e fornecer métricas de diagnóstico?
5. Como integrar duas perguntas curtas gravadas, reconhecimento de voz opcional, botões de confirmação, temporizadores e tratamento de permissões?
6. Como verificar erros reais a partir de um ZIP do projeto e produzir testes reprodutíveis?

Os itens acima resumem interações reais; **não são um log integral de todos os prompts**. Se a disciplina exigir o registro exato de prompts, adicionar o histórico autorizado pela equipe antes da entrega.

## Validação e análise crítica

- Foram elaborados testes unitários sintéticos em `src/utils/detectFall.test.js` e `src/utils/interpretVoiceResponse.test.js`.
- Cenários sintéticos abrangem postura inicialmente deitada, descida rápida frontal, inclinação 3D, recuperação após movimento rápido, lentidão da transição, perda de rastreamento, respostas positivas e pedidos de ajuda.
- Testes sintéticos **não medem taxa de acerto com pessoas reais**. A eficiência da detecção requer um conjunto anotado de vídeos e testes seguros.
- O `SpeechRecognition` pode falhar por serviço, idioma, rede e permissão mesmo quando o microfone físico funciona. A versão revisada expõe indicadores para localizar a falha.
- Critérios e constantes são experimentais, ajustados para sensibilidade maior, com risco de falsos positivos.

## Cuidados

Evitar afirmar que o sistema detecta quedas reais com confiabilidade médica, notifica socorristas ou executa monitoramento permanente. Explicar riscos de privacidade, uso de serviços externos de reconhecimento de fala e limitações de um único ângulo de câmera.

**Revisão:** 06/11/2026 — auditoria técnica e correções experimentais.
