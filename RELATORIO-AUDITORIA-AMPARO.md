# Auditoria técnica do Amparo — ZIP `amparo-main.zip`

**Data:** 06/11/2026  
**Origem:** arquivos efetivamente encontrados no ZIP enviado pelo grupo; não houve acesso ao histórico Git do repositório privado.  
**Escopo:** inspeção estática completa da estrutura e revisão aprofundada de câmera, MediaPipe, classificador, caminhada, detecção de quedas e protocolo de voz. Uma auditoria estática não reproduz o microfone, a webcam, os serviços do navegador nem prova a segurança do produto.

## Diagnóstico — achados por prioridade

### Críticos para a demonstração

1. **Queda excessivamente restritiva.** Em `src/utils/detectFall.js`, era necessária a combinação simultânea de várias condições (`inclined && fast && descending`). A referência precisava de duas amostras de postura vertical, com janela curta. O detector tratava apenas da geometria 2D; `worldLandmarks` não chegava a ele. Uma pessoa podia aparecer como deitada no classificador sem que houvesse evento de queda, porque os dois componentes usam regras diferentes.
2. **Queda frontal/de costas.** Inclinação 2D não basta para identificar movimento em direção à lente. Uma descida rápida no enquadramento ou uma mudança espacial estimada deve poder abrir uma verificação. A versão revisada adiciona ambas as possibilidades, sem garantir que uma única câmera detectará todas as quedas.
3. **Escuta automática sem diagnóstico suficiente.** O hook `useVoiceConfirmation.js` testava a permissão do microfone via `getUserMedia` e depois tentava `SpeechRecognition`. São mecanismos distintos. O segundo pode falhar por permissão, entrada de áudio, idioma ou rede mesmo quando o primeiro passa. No ZIP não havia um indicador que distinguisse se o microfone recebia som ou se o serviço de reconhecimento transcrevia palavras.
4. **Tratamento de fala dependente da transcrição.** A interpretação de respostas só ocorre depois de `onresult`. Quando o navegador não entrega nenhum texto, aumentar palavras-chave não resolve. O painel revisado mostra estágio de reconhecimento, código do erro e nível da entrada física para localizar o problema real.

### Importantes para a FIAP

5. **`README.md` estava intacto do template do Vite**, sem Ficha CitizenTech, arquitetura do Amparo, instruções reais ou limitações. Foi substituído por uma versão específica para o projeto.
6. **`AI.md` estava desatualizado**, descrevendo somente configuração inicial e reconhecimento corporal, sem registrar geração de áudios, análise de quedas, marcha e protocolo de voz. Foi atualizado com interações representativas, limitações e validação crítica.
7. **O front-end ainda não satisfaz todos os requisitos finais já discutidos.** Há 2 componentes React próprios em `src/components` e 1 hook personalizado em `src/hooks`. Ainda faltam 8 componentes reutilizáveis, ao menos 2 hooks personalizados, integração real com API externa com CRUD completo, dashboard e histórico persistente. A ausência desses itens é normal em uma etapa intermediária, mas é relevante para o prazo da GS.
8. **Não é possível validar a quantidade ou autoria dos commits** pelo Download ZIP do GitHub, pois ele não contém `.git`.

### Limitações reais da arquitetura

9. O modelo MediaPipe fornece landmarks, não uma decisão validada de queda; quando o corpo sai do enquadramento, fica oculto ou é mal rastreado, não há evidência suficiente para confirmar o evento.
10. Os modelos e arquivos WASM são obtidos de endereços externos; a inicialização da câmera precisa de acesso à rede para esses ativos (salvo cache).
11. O reconhecimento por `SpeechRecognition` pode depender de serviço de nuvem do navegador e de políticas de autoplay/permissão. **Não se deve prometer escuta mãos-livres garantida**. A versão atual tem botões de contingência, mas eles não resolvem o caso de uma pessoa fisicamente incapaz de interagir.
12. Não existem contatos de emergência, disparos reais, assistência médica ou histórico em banco de dados. Ainda é um protótipo experimental.

## Correções implementadas no pacote revisado

- `src/utils/detectFall.js`: máquina de estados revisada. A análise permite que inclinação rápida 2D, inclinação espacial estimada 3D **ou** descida corporal rápida iniciem a verificação. A suspeita só é consolidada com permanência em condição baixa/inclinada. Eventos lentos e a pessoa já deitada não bastam. Adicionados tolerância a oscilação breve e novos indicadores; preservados horários e descarte manual.
- `src/components/PoseCamera.jsx`: passa os pontos 3D ao detector e mostra critério de disparo, inclinação espacial e variação de escala.
- `src/hooks/useVoiceConfirmation.js`: mantém MP3/M4A locais usados no site, escuta automática após a pergunta (se pré-autorizada), erros legíveis, diagnóstico de eventos de reconhecimento e um medidor independente da entrada do microfone.
- `src/components/VoiceConfirmation.jsx`: apresenta o diagnóstico e mantém a simulação e os botões de resposta.
- `src/utils/interpretVoiceResponse.js`: interpreta frases positivas/negativas com prioridade a pedidos de ajuda, acompanhada por testes unitários.
- `README.md` e `AI.md`: documentação específica do Amparo.

## Testes executados nesta revisão

**16/16 testes Node (`node --test`) aprovados**, incluindo casos sintéticos de permanência deitada, movimento frontal, mudança espacial 3D, deitada lenta, perda de rastreamento, recuperação, suspeita descartada, sentar rapidamente e interpretação de frases em português. Os `.js` passaram em `node --check` e os `.jsx` passaram na análise sintática pelo parser TypeScript.

**Não foi possível executar `npm run lint` nem `npm run build` neste ambiente**, porque `npm ci` não concluiu a instalação das dependências; a tentativa offline não encontrou os pacotes necessários. É obrigatório executar esses comandos no computador da equipe antes de integrar a branch.

**Não foi possível testar** webcam real, microfone, a resposta `SpeechRecognition` do navegador nem a naturalidade dos arquivos M4A. A melhoria da detecção depende de avaliação com vídeos seguros, rotulados e consentidos. Não faça quedas físicas para testes.

## Roteiro recomendado para conferir os dois problemas

### Queda

Use vídeos controlados ou movimentos sem impacto. Observe no painel o **Critério de suspeita** e o tempo de permanência. Depois compare com a postura classificada, a inclinação espacial e a descida do centro. Se o corpo desaparecer do enquadramento durante um evento, a limitação poderá persistir.

### Voz

1. Use preferencialmente Chrome/Edge atualizado em `localhost` e autorize o microfone antes de iniciar a câmera.
2. Execute **Simular protocolo de voz**; espere terminar o áudio gravado e fale quando o painel indicar que o reconhecedor começou.
3. Observe **Dispositivo de entrada**, **Nível do microfone**, **Estágio do reconhecimento** e **Código do último erro**.
4. Se a barra não se mover enquanto fala, confira o dispositivo de entrada no Windows e as permissões do navegador.
5. Se a barra se mover mas ocorrer `network`, `service-not-allowed`, `no-speech`, etc., o serviço de reconhecimento é o suspeito; nesse caso uma transcrição via serviço próprio/API ou modelo local será uma etapa posterior, não uma solução garantida pelo código front-end.

## Próxima prioridade

Validar detector e microfone, corrigir regressões reais e então implementar os demais requisitos de Web Development e Front-end Design. Não fazer merge antes dos testes locais.
