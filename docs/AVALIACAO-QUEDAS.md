# Amparo — Protocolo de avaliação por vídeo (Laboratório V2)

## Objetivo

Medir, em clips anotados, quando o detector de possíveis quedas identifica uma suspeita, em vez de ajustar limites por tentativa e erro. Esta ferramenta é de **uso experimental**: não demonstra segurança para uso real em emergências.

## Como funciona

1. Execute `npm run dev` e abra **Laboratório de vídeos**.
2. Escolha um arquivo MP4 (H.264) ou WebM de até 90 segundos; o vídeo deve conter apenas um evento principal.
3. Marque **o que realmente ocorreu** (queda *simulada* ou movimento cotidiano). Em clips de queda, anote o segundo aproximado em que o movimento começa.
4. Clique em **Analisar vídeo**. O laboratório reproduz o vídeo **continuamente**, sem saltos periódicos (`seek`) entre quadros. Usa o `Pose Landmarker Full` e os mesmos classificadores/detector da câmera, com inferência em intervalos aproximados de 70 ms e avaliação da lógica de queda em intervalos aproximados de 120 ms **do tempo do vídeo**. O navegador pode produzir intervalos variáveis.
5. Reanalisar o mesmo arquivo substitui o resultado anterior com o mesmo nome nesta sessão. Verifique **VP / FN / FP / VN / INC**, momento do alerta, porcentagem de quadros com pessoa rastreada, tempo de inferência e transições de estado. **INC** significa que o vídeo terminou com uma verificação ainda em andamento e sem suspeita confirmada.
6. Analise vários vídeos. Use **Exportar relatório JSON** para preservar os resultados por clip e por quadro. A ferramenta **não envia vídeos ao servidor** e **não grava imagens** no relatório.
7. Após alterações futuras no detector, repita os testes com os mesmos arquivos, mesmo navegador e mesma opção de modelo. Use o campo **Comparar com relatório de uma versão anterior** para importar o JSON anterior e ver o que mudou por vídeo. A comparação utiliza nome do arquivo e categoria, portanto garanta que o conteúdo do vídeo é realmente o mesmo.

> IMPORTANTE: os resultados ficam só em memória durante a sessão. Exporte o JSON antes de fechar ou atualizar a página. O JSON contém nomes de arquivos e medidas corporais derivadas; compartilhe apenas com quem estiver autorizado.

## Casos recomendados

- Em pé e caminhando sem queda
- Sentar, levantar, agachar e curvar-se
- Deitar lentamente em uma cama ou superfície segura
- Perda de rastreamento e oclusão parcial
- Simulações de queda frontal, traseira, lateral, no mesmo lugar e a partir de cadeira **apenas em vídeos já produzidos de maneira segura ou datasets obtidos com licença/consentimento**

**Não provoque quedas físicas para testar.** Vídeos sem uma queda real/simulada segura podem começar com testes de falsos positivos.

## Métricas e interpretação

- **VP:** havia evento rotulado como queda simulada e houve suspeita.
- **FN:** havia evento rotulado como queda simulada e não houve suspeita.
- **FP:** movimento cotidiano rotulado como não queda produziu suspeita.
- **VN:** movimento cotidiano sem suspeita.
- **INC:** vídeo encerrado durante o estado `verificando`, sem suspeita confirmada; não é contado como VP, FN, FP ou VN nas taxas calculadas.
- **Sensibilidade:** VP / (VP + FN). **Especificidade:** VN / (VN + FP). **Precisão:** VP / (VP + FP).
- **Atraso:** instante da primeira suspeita menos instante anotado do evento. Só é calculado quando esses instantes são conhecidos.
- **Rastreamento:** porcentagem dos quadros analisados com landmarks identificados. **Inferência média / P95:** tempo de inferência medido nos quadros registrados; não representa sozinho todo o custo de reproduzir/decodificar o vídeo.
- **`sampledFps`:** quantidade de quadros analisados dividida pela duração do vídeo; descreve a amostragem obtida, não o FPS da câmera nem uma taxa fixa garantida.

### Limitações

- A análise é **por vídeo**, não evento-a-evento: o detector mantém a primeira suspeita até reset; um clip deve conter só um evento principal.
- A amostragem usa **reprodução sequencial** com `requestVideoFrameCallback` quando disponível e `requestAnimationFrame` como alternativa. A frequência varia com navegador, desempenho e decodificação; os resultados não são determinísticos pixel a pixel.
- A análise acompanha aproximadamente a duração do vídeo e exige a aba visível. `sampledFps` não representa o FPS real da webcam e não é uma taxa fixa de 120 ms.
- Um vídeo terminado enquanto o detector ainda está `verificando` recebe **INC**, evitando classificá-lo automaticamente como falso negativo ou verdadeiro negativo.
- Um vídeo cujo evento começou antes do primeiro quadro pode causar um falso negativo: o algoritmo precisa observar postura inicial em pé ou sentada estável. Anote e interprete esse caso separadamente.
- Medir desempenho com os mesmos vídeos usados para ajustar limites cria viés. Separe dois grupos: **calibração** e **validação**. Não mude os rótulos depois de analisar.
- Uma taxa baseada em poucos vídeos não é estimativa confiável de desempenho em pessoas reais, ângulos e condições diversas.
- O laboratório não aciona o protocolo de voz e não envia nenhuma notificação.

## Checklist de validação técnica

```bash
npm test
npm run lint
npm run build
```

**Validação prática:** analisar vídeos seguros já existentes, conferir a classificação e as transições, exportar o JSON e comparar resultados em execuções equivalentes. Os testes automatizados, mesmo aprovados, não comprovam confiabilidade para socorro real. O detector V3 já foi integrado ao projeto; este documento descreve o laboratório atual e não solicita nova etapa de calibração.
