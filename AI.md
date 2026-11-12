# AI.md — Registro do uso de inteligência artificial no Amparo

**Projeto:** Amparo — FIAP Global Solution 2026.2 (CitizenTech)  
**Equipe:** Bruno Gonçalves Minitti (RM 571981), Nicolas Gomes de Almeida (RM 573079) e Lucas Ferreira Rodrigues Silva (RM 569742).  
**Última revisão deste documento:** 12/11/2026.

## 1. Ferramentas utilizadas e limites

| Ferramenta | Finalidade no projeto | Limite e responsabilidade |
| --- | --- | --- |
| **ChatGPT (OpenAI)** | Planejamento, revisão de requisitos, propostas de arquitetura, patches de código, testes automatizados, identificação de erros e documentação. | Sugestões e código gerado precisam de revisão da equipe, execução dos testes e validação humana. |
| **MediaPipe Pose Landmarker (Google)** | Modelo pré-treinado que estima landmarks do corpo em vídeo. | **Não classifica quedas por si só**; o Amparo usa regras temporais próprias para isso. |
| **Amazon Polly (AWS)** | Ferramenta de geração dos arquivos curtos de fala utilizados localmente no protótipo, conforme relatado no desenvolvimento. | Não é chamado em tempo real no frontend; os áudios são reproduzidos de `public/audio/`. |

O laboratório de vídeos, Supabase, React e Vite **não são ferramentas de IA generativa**; são, respectivamente, recurso de teste, backend externo, biblioteca de interface e ferramenta de build.

## 2. Exemplos verificáveis de prompts e respostas

Os prompts entre aspas nesta seção são **trechos literais das mensagens do grupo no ChatGPT**. Os textos de resposta são **trechos literais curtos** de respostas recebidas; não são transcrições integrais. Os patches foram recebidos e aplicados em etapas. As decisões e testes finais foram feitos pelo grupo no projeto local.

### Interação A — melhoria da detecção

**Prompt da equipe:**
> “faça as alterações necessárias para melhorar a detecção e pronto, acho que podemos parar por aqui nesse aperfeiçoamento e seguimos com os proximos passos e requisitos do trabalho principalmente”

**Trecho da resposta da IA:**
> “Concluí a última rodada de melhorias na detecção de quedas do Amparo.”

**Como foi utilizada:** refinamento das decisões da máquina de estados, incluindo diferenciação entre deitar e queda e tratamento de mudanças verticais, com testes sintéticos adicionais. Arquivos principais: `src/utils/detectFall.js`, `src/utils/detectFall.test.js`, `src/utils/evaluationMetrics.js` e teste correspondente. O grupo encerrou a etapa de ajustes de sensibilidade para priorizar requisitos acadêmicos.

**Validação e crítica:** testes sintéticos do Node.js e comparação em laboratório; houve falsos positivos ao deitar e resultados inconclusivos em vídeos curtos. Não afirmar precisão real a partir desses testes.

### Interação B — auditoria de requisitos acadêmicos

**Prompt da equipe:**
> “ok, analise abosulutamente tudo oq falta de acordo com o ultimo zip que te amndei e as alterações que fizemos depois e os requisitos do trabalho, analise tudo e me diga oq fazer.. oq alterar..”

**Trecho da resposta da IA:**
> “A conclusão principal é: o reconhecimento corporal já constitui um protótipo funcional, mas a aplicação ainda não atende a todos os requisitos obrigatórios de Front-end Design e Web Development.”

**Como foi utilizada:** identificação de prioridades — CRUD externo, oito componentes, hooks, dashboard, histórico, documentação e deploy. Evitou uma reescrita do detector. A equipe conferiu as exigências e separou os commits por funcionalidades.

### Interação C — persistência via API externa

**Prompt da equipe:**
> “perfeito, vamos seguir”

**Trecho da resposta da IA (etapa de CRUD):**
> “Preparei as alterações. Agora o Amparo terá as quatro operações de banco de dados: **criar, consultar, atualizar e excluir eventos**.”

**Como foi utilizada:** criação de `src/services/eventsService.js`, `src/services/eventsApi.js` e testes, conectando a tabela `monitoring_events` do Supabase. O usuário validou no navegador a criação, leitura, atualização e exclusão de evento fictício. A autenticação anônima e as políticas RLS foram configuradas no painel e no SQL Editor, sem inserir chaves secretas no repositório.

**Validação e crítica:** além dos testes unitários por injeção de dependência, a equipe executou o CRUD real com uma sessão anônima. Isso comprova uma integração de demonstração, **não** uma solução pronta para operar dados médicos.

### Interação D — dashboard e histórico

**Prompt da equipe:**
> “feito! tudo certo”

**Trecho da resposta da IA:**
> “Preparei a implementação do Dashboard, integrado ao Supabase e ao Histórico que já fizemos.”

**Como foi utilizada:** componentes para indicadores e eventos recentes, navegação entre áreas e consumo de `useEvents`. Em outra etapa foi construída a tela de Histórico, com busca, filtros, formulário e confirmação de exclusão. Arquivos: `src/pages/DashboardPage.jsx`, `src/pages/HistoryPage.jsx`, `src/components/dashboard/`, `src/components/events/` e `src/hooks/useEvents.js`.

**Validação e crítica:** a equipe confirmou a execução do CRUD na interface e os resultados dos testes. Os indicadores consideram até 100 registros carregados e não representam estatísticas populacionais ou total absoluto do banco.

### Interação E — ligação da detecção ao registro de eventos

**Prompt da equipe:**
> “feito!”

**Trecho da resposta da IA:**
> “Preparei as alterações para que o Amparo registre automaticamente uma suspeita de queda no Supabase e atualize o evento conforme a resposta da pessoa.”

**Como foi utilizada:** criação de `src/services/fallEventRecorder.js`, testes e integração em `PoseCamera.jsx`/`VoiceConfirmation.jsx`, garantindo no fluxo testado um registro por entrada no estado de suspeita e atualização posterior do status.

**Validação e crítica:** o serviço tem testes automatizados para corrida entre gravação e resposta, duplicidade de eventos e tratamentos de resultado. Um registro marcado `verificado` não representa um contato de emergência acionado.

### Interação F — abrir o monitoramento com um clique

**Prompt da equipe:**
> “beleza, vamos fazer essa alteração, vamos criar uma nova branch para essas ultimas alterações e dar os commits necessários”

**Trecho da resposta da IA:**
> “Preparei a alteração! Vamos fazer uma nova branch e dois commits finais: um para iniciar a câmera automaticamente e outro para atualizar o README com a URL da Vercel.”

**Como foi utilizada:** ajuste de `src/pages/HomePage.jsx`, `src/pages/DashboardPage.jsx` e `src/components/PoseCamera.jsx` para que o botão **Abrir monitoramento**, no dashboard, solicite o início da câmera ao navegar, preservando o controle manual e a parada da captura. A ativação não acontece ao simplesmente abrir o site.

**Validação e crítica:** a equipe relatou ter validado a mudança no navegador e publicado a versão na Vercel. A permissão de câmera continua sob controle do navegador e pode ser negada pelo usuário.

## 3. Evolução técnica e critérios de validação

- **Protótipo corporal:** MediaPipe + regras para postura, caminhada e detecção temporal de possíveis quedas.
- **Laboratório inicial e V2:** vídeos locais, coleta de indicadores, comparação em JSON, processamento em reprodução contínua e sinalização de verificações inconclusivas. O processamento de vídeos não é uma prova de confiabilidade clínica.
- **Detector V3:** revisão de evidências de descida e transição, com testes de cenários de deitar, agachar e quedas simuladas.
- **Persistência:** SDK do Supabase com sessão anônima, migração SQL e RLS; CRUD isolado em serviço testável.
- **React:** hook `useEvents`, componentes reutilizáveis, dashboard e histórico.
- **Fluxo integrado:** câmera grava evento de suspeita e resposta de voz/ação atualiza status, mantendo aviso de que não há notificações reais.
- **Acessibilidade e navegação:** melhoria dos rótulos, controles clicáveis, navegação responsiva e início da câmera pelo botão do dashboard, com permissão controlada pelo navegador.

Na revisão do ZIP final, foram executados **109 testes Node.js**, todos aprovados. A equipe também relatou validações locais de lint/build e testes no navegador. O site foi publicado em **https://amparo-bay.vercel.app/**; a equipe confirmou em produção a persistência de um evento de teste, o funcionamento da câmera e o registro de uma suspeita no Histórico. Essas verificações demonstram o funcionamento do protótipo nos cenários experimentados, mas **não** constituem validação clínica, garantia de detecção de quedas reais ou comprovação de envio de alertas externos.

## 4. Decisões humanas e análise crítica

**Decisões de escopo da equipe:** manter JavaScript/React + MediaPipe, terminar o detector como protótipo experimental, usar Supabase para demonstrar CRUD real e registrar eventos em vez de construir uma plataforma de notificações de emergência. A equipe definiu a abordagem de câmera sem vestível e manteve os vídeos de teste locais.

**Riscos e limitações observados:**

1. Posturas deitar/agachar podem parecer quedas; quedas com oclusão podem não ser reconhecidas; vídeos encerrados cedo podem ser inconclusivos.
2. O reconhecimento de voz depende de navegador, permissão e eventualmente de infraestrutura externa.
3. Uma sessão anônima não garante recuperação do histórico após limpar os dados do navegador ou trocar de dispositivo.
4. O deploy público requer configuração correta das variáveis `VITE_*` e da segurança do Supabase. Nenhuma chave secreta deve ir para o cliente.
5. A IA auxiliou na geração de código, mas **não substitui engenharia, testes ou responsabilidade pela interpretação dos resultados**.

## 5. Situação da entrega e pontos de atenção

- **Deploy:** publicado em `https://amparo-bay.vercel.app/`, com testes básicos de funcionamento relatados pela equipe.
- **Ficha CitizenTech:** **São Paulo – SP, Vila Mariana** é o cenário de aplicação **proposto** no README, não um local onde o Amparo tenha sido implantado. Nenhuma pesquisa de campo é alegada; acrescentar evidências apenas se houver pesquisa real.
- **GitHub:** a equipe informou ter superado o mínimo de 15 commits e enviado convites aos professores; ainda é necessário confirmar a aceitação e o acesso de escrita ao repositório privado.
- **Entrega:** gerar o ZIP definitivo da `main` e realizar as submissões **separadamente** para Front-end Design e Web Development no Teams. A submissão ainda não é declarada concluída neste documento.
- **Integração das disciplinas:** conferir a coerência com Python, Edge, Matemática, Software Design e Storytelling. Este documento se refere principalmente ao aplicativo React.
- **Limites:** não atribuir ao protótipo validação clínica, pesquisa comunitária não realizada ou acionamento real de familiares/emergências.
