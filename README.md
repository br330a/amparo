# Amparo — Sistema Inteligente de Detecção de Quedas

Protótipo acadêmico de monitoramento corporal em tempo real, utilizando inteligência artificial e visão computacional para identificar movimentos potencialmente compatíveis com quedas.

Desenvolvido para a Global Solution 2026.2 da FIAP, no curso de Engenharia de Software, dentro da proposta CitizenTech.

**Status:** protótipo funcional e publicado.

**Demonstração:** [Acessar Amparo](https://amparo-bay.vercel.app/)

## Sobre o projeto

O Amparo surgiu da necessidade de investigar soluções tecnológicas que auxiliem pessoas idosas, pessoas com mobilidade reduzida e suas redes de cuidado em situações de possíveis quedas.

A aplicação utiliza uma câmera para analisar movimentos e posturas corporais, identificar situações suspeitas, iniciar um protocolo de confirmação e registrar ocorrências para acompanhamento.

## Principais funcionalidades

- Monitoramento corporal em tempo real.
- Reconhecimento de 33 pontos corporais utilizando MediaPipe Pose Landmarker.
- Classificação de posturas: em pé, sentado, agachado e deitado.
- Reconhecimento de caminhada.
- Detecção experimental de possíveis quedas por regras temporais.
- Protocolo de confirmação por voz e controles manuais.
- Histórico de ocorrências com persistência de dados.
- Dashboard de acompanhamento.
- Laboratório de vídeos para avaliação do detector.
- Exportação de métricas experimentais em JSON.
- Interface responsiva.

## Tecnologias utilizadas

| Categoria | Tecnologias |
| --- | --- |
| Front-end | React, JavaScript, Vite, Tailwind CSS |
| Visão computacional | MediaPipe Pose Landmarker |
| Banco de dados | Supabase, PostgreSQL |
| Segurança de dados | Row Level Security (RLS) |
| Reconhecimento de voz | Web Speech API |
| Qualidade | Testes automatizados, Node.js Test Runner, ESLint |
| Hospedagem | Vercel |
| Versionamento | Git, GitHub |

## Minhas contribuições

**Bruno Gonçalves Minitti — Front-end Design e Web Development**

- Planejamento de funcionalidades e fluxos de interação.
- Desenvolvimento e validação das interfaces web.
- Integração do MediaPipe à aplicação.
- Definição e refinamento das regras de classificação de posturas e detecção de possíveis quedas.
- Desenvolvimento de cenários de teste e validação experimental.
- Integração do detector ao histórico de ocorrências.
- Melhorias de usabilidade e experiência do usuário.
- Versionamento e publicação da aplicação.

## Equipe

| Integrante | Área de atuação |
| --- | --- |
| Bruno Gonçalves Minitti | Front-end Design e Web Development |
| Nicolas Gomes de Almeida | Computational Thinking com Python e Edge Computing |
| Lucas Ferreira Rodrigues Silva | Software & Total Experience Design, matemática aplicada e storytelling |

## Privacidade e responsabilidade

O processamento de imagens da câmera ocorre no navegador. O sistema armazena metadados textuais das ocorrências, sem gravar vídeos ou armazenar áudios.

O Amparo é um protótipo acadêmico experimental. Não é um dispositivo médico, sistema de segurança certificado ou serviço de emergência. Pode gerar falsos positivos e deixar de detectar quedas.

Não realiza notificações reais a familiares ou serviços de emergência e não deve ser utilizado como única forma de supervisão ou assistência.

---

## Documentação técnica e acadêmica

As seções seguintes apresentam os requisitos, arquitetura, funcionalidades, instalação, testes e limitações do protótipo.

---

## 1. Ficha CitizenTech

| Item | Descrição |
| --- | --- |
| Problema | Uma pessoa sozinha pode sofrer uma queda e não conseguir pedir ajuda imediatamente. |
| Cidadão beneficiado | Potencialmente pessoas idosas, pessoas com mobilidade reduzida e seus cuidadores. Público-alvo proposto, **não validado em campo**. |
| Contexto da comunidade | Uso residencial com câmera fixa, preferencialmente em ambiente consentido, iluminado e com enquadramento adequado. |
| Cidade e bairro de aplicação | **São Paulo – SP, Vila Mariana.** Região escolhida como cenário proposto devido à elevada proporção de moradores idosos. Segundo dados da Prefeitura de São Paulo referentes a 2019, aproximadamente 25,1% dos moradores do distrito tinham 60 anos ou mais. Não houve implantação ou piloto em campo. |
| Proposta | Análise local de postura e movimento; identificação experimental de suspeitas; duas perguntas de confirmação; registro dos eventos. |
| ODS | ODS 3 — Saúde e Bem-Estar. |
| Indicador de impacto proposto | Percentual de eventos confirmados em vídeos de teste rotulados, falsos alarmes e tempo entre evento anotado e suspeita. Indicadores **experimentais**, não de eficácia clínica. |
| Limite do protótipo | Sem validação clínica, sem monitoramento contínuo fora da aba da câmera e sem acionamento real de socorro. |

### Equipe e responsabilidades

- **Bruno Gonçalves Minitti — RM 571981:** Front-end Design e Web Development (React, interface, integração do detector ao histórico e Git).
- **Nicolas Gomes de Almeida — RM 573079:** frente de Computational Thinking com Python e Edge Computing.
- **Lucas Ferreira Rodrigues Silva — RM 569742:** frente de Software & Total Experience Design, matemática aplicada e storytelling.
- **Equipe:** integração da proposta CitizenTech e preparação da apresentação. As entregas das demais disciplinas devem ser verificadas separadamente.

## 2. Funcionalidades implementadas

1. **Visão geral (Dashboard):** indicadores dos registros carregados e cinco eventos recentes, com acesso rápido às outras áreas.
2. **Monitoramento ao vivo:** vídeo da webcam, landmarks corporais com MediaPipe Pose Landmarker (modelo Full) e análise experimental de posturas (em pé, sentado, deitado e agachado), caminhada e possíveis quedas.
3. **Protocolo de confirmação:** dois áudios locais de perguntas, tentativa de reconhecimento de voz (`SpeechRecognition` ou `webkitSpeechRecognition`) e controles manuais como alternativa. Uma resposta de ajuda **não envia notificação real**.
4. **Registro automático de suspeitas:** ao confirmar uma suspeita, grava uma ocorrência no Supabase; registra resposta positiva, pedido de ajuda, ausência de resposta ou descarte, quando disponíveis.
5. **Histórico de eventos com CRUD externo:** criar registros de teste, consultar, pesquisar, filtrar, editar status/observação e excluir eventos após confirmação.
6. **Laboratório de vídeos:** avalia arquivos locais com reprodução contínua, registra amostras e métricas, exporta JSON e compara versões da avaliação. Vídeos não são enviados para o banco.
7. **Interface responsiva:** navegação e controles de desktop/celular, feedback de carregamento/erro e recursos básicos de acessibilidade.

**Significado dos status do histórico:** `pendente` (não resolvido), `verificado` (pedido de ajuda registrado, sem envio de alerta), `resolvido` (pessoa informou estar bem ou edição manual) e `falso_alarme` (suspeita descartada ou edição manual).

## 3. Tecnologias e arquitetura

- **Interface:** React, Vite e Tailwind CSS.
- **Visão computacional:** `@mediapipe/tasks-vision` / Pose Landmarker Full.
- **Lógica experimental:** regras temporais em `src/utils/detectFall.js`, classificação em `classifyPosture.js` e caminhada em `detectWalking.js`.
- **Dados:** Supabase JavaScript SDK, PostgreSQL, autenticação anônima e Row Level Security (RLS).
- **Áudio e voz:** arquivos `.m4a` em `public/audio/`; API de reconhecimento de fala disponibilizada pelo navegador, quando compatível.
- **Testes:** Node.js (`node --test`), ESLint e build do Vite.

```text
src/
  components/
    dashboard/       # indicadores e eventos recentes
    events/          # listagem, formulário e confirmação
    layout/          # cabeçalho e navegação
    PoseCamera.jsx   # câmera, inferência e fluxo de suspeitas
    VoiceConfirmation.jsx
    VideoEvaluation.jsx
  pages/             # HomePage, DashboardPage e HistoryPage
  hooks/             # useEvents, useVoiceConfirmation, useVideoEvaluation
  services/          # SDK Supabase, CRUD, gravador de eventos, MediaPipe
  utils/             # regras e métricas, com testes
supabase/migrations/ # criação da tabela e políticas RLS
```

O tratamento de câmera e vídeo ocorre no **navegador**. Apenas dados textuais das ocorrências são enviados ao Supabase, incluindo horário, tipo, origem, descrição e status. A aplicação não implementa gravação de vídeo nem armazenamento de áudio.

## 4. Instalação e execução local

### Pré-requisitos

- Node.js compatível com a versão do Vite instalada e npm.
- Navegador moderno com acesso à webcam. Para reconhecimento de fala, use preferencialmente Chrome/Edge, com suporte à API de fala e permissões adequadas.
- Projeto no Supabase com **Anonymous Sign-Ins** habilitado e a migração SQL executada.

### Passo a passo

```bash
npm ci
cp .env.example .env.local
```

Preencha **somente** `.env.local` com os dados do **seu** projeto Supabase:

```dotenv
VITE_SUPABASE_URL=https://ID_DO_PROJETO.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_SUA_CHAVE_PUBLICA
```

> A URL deve ser a **Project URL**, sem `/rest/v1` nem `/auth/v1`. Nunca coloque senha do banco, `service_role` ou `sb_secret_...` no frontend. `.env.local` não deve ser versionado.

Em seguida:

```bash
npm run dev
```

Abra o endereço local exibido pelo Vite. Para testar e compilar:

```bash
npm test
npm run lint
npm run build
npm run preview
```

### Configuração do banco

No painel do Supabase, ative a autenticação anônima e execute uma vez o arquivo `supabase/migrations/20261110_create_monitoring_events.sql` no **SQL Editor** do projeto correto. A migração cria a tabela `monitoring_events`, campos e políticas RLS. Não é necessário executá-la a cada inicialização.

Cada navegador recebe uma sessão anônima própria. As políticas RLS limitam a leitura e escrita aos **eventos daquela sessão**. Limpar os dados do navegador, trocar de dispositivo ou entrar em uma nova sessão pode impedir o acesso aos registros anteriores. O dashboard resume **até 100 eventos recentes carregados**, não o total histórico do banco.

## 5. Como testar as funcionalidades

1. Abra **Histórico**, cadastre um **teste manual**, edite o status e a descrição, use a busca/filtro e exclua o registro.
2. Abra **Visão geral** e confira a atualização dos indicadores após os testes do Histórico.
3. Na **Visão geral**, clique em **Abrir monitoramento** para entrar na área de câmera e iniciar a captura com um único clique (o navegador solicitará permissão, se necessário). O botão manual de iniciar continua disponível. A análise para ao sair da área ou encerrar a câmera.
4. Use a opção de **simulação do protocolo de voz** ou uma situação segura de demonstração; confira a ocorrência no Histórico, sem provocar quedas reais.
5. Abra **Laboratório**, importe vídeos locais autorizados e exporte a avaliação em JSON. A interpretação de VP/VN/FP/FN/INC depende da rotulagem e da duração dos vídeos.

**Limitações conhecidas:** o reconhecimento de voz varia por navegador/serviço e pode depender de rede; a postura pode falhar por oclusão, iluminação e ângulo; o detector não fornece diagnóstico médico; uma aba de dashboard aberta não significa câmera ativa; resultados de vídeos simulados não comprovam precisão em situações reais.

## 6. Deploy

**Aplicação publicada (HTTPS):** https://amparo-bay.vercel.app/

**Repositório do projeto:** https://github.com/br330a/amparo (acesso conforme permissões da equipe).

Para publicar com **Vercel**:

1. Envie a branch validada para `main` no GitHub e importe o repositório em um projeto Vercel (framework **Vite**).
2. Configure no painel da Vercel as mesmas variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` com os **valores reais**, para os ambientes que serão usados. O Vite incorpora as variáveis `VITE_*` no build: use apenas dados publicáveis.
3. Faça o deploy/redeploy, acesse a URL `https://...vercel.app` e valide o carregamento da aplicação, o CRUD, a câmera e o protocolo de voz.
4. Após o deploy, confirme que a URL publicada indicada acima funciona e que o GitHub e o ZIP enviados nas duas disciplinas correspondem à mesma versão.

Por ser uma demonstração com contas anônimas, antes de divulgação ampla avalie limitação de abuso de cadastros e configuração de proteção anti-bot no Supabase. O sistema não foi projetado para armazenar dados sensíveis de terceiros.

## 7. Privacidade, segurança e responsabilidade

- Use imagens de pessoas apenas com consentimento; prefira vídeos próprios e simulados com segurança.
- Não grave quedas reais nem peça a pessoas vulneráveis que caiam para testar o protótipo.
- A API externa armazena **metadados textuais de eventos**, não vídeo ou áudio.
- A segurança dos dados depende também das políticas RLS; **não** desative RLS para corrigir erros de integração.
- `SpeechRecognition` pode transmitir áudio ao serviço de fala do navegador; o projeto não controla essa infraestrutura externa.
- O protótipo não oferece resgate, acionamento de familiares nem monitoramento permanente.

## 8. Entrega acadêmica

Esta base de código é usada em **Front-end Design** e **Web Development**, com submissões **separadas** conforme o enunciado da FIAP. Antes de entregar, conferir: histórico de pelo menos 15 commits significativos, acesso de escrita dos professores ao repositório privado, URL do deploy HTTPS, README e `AI.md` atualizados, testes/lint/build e ZIP do código **sem** `node_modules`, `dist` nem `.env.local`.

**Conferências antes da submissão:** a Ficha CitizenTech utiliza **São Paulo – SP, Vila Mariana** como cenário acadêmico proposto, sem alegar implantação ou pesquisa de campo. Confirmar que os professores aceitaram os convites e possuem acesso de escrita ao GitHub privado; verificar o ZIP final e realizar a entrega separada em Front-end Design e Web Development no Teams. Alinhar as outras cinco disciplinas à mesma proposta. Incluir evidências de pesquisa com o público-alvo apenas se realmente existirem.

Veja `AI.md` para o registro de uso de IA e `docs/AVALIACAO-QUEDAS.md` para o protocolo de avaliação experimental.
