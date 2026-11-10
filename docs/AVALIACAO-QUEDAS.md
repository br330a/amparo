# Amparo — Protocolo de avaliação por vídeo (Etapa A)

## Objetivo

Medir, em clips anotados, quando o detector de possíveis quedas identifica uma suspeita, em vez de ajustar limites por tentativa e erro. Esta ferramenta é de **uso experimental**: não demonstra segurança para uso real em emergências.

## Como funciona

1. Execute `npm run dev` e abra **Laboratório de vídeos**.
2. Escolha um arquivo MP4 (H.264) ou WebM de até 90 segundos; o vídeo deve conter apenas um evento principal.
3. Marque **o que realmente ocorreu** (queda *simulada* ou movimento cotidiano). Em clips de queda, anote o segundo aproximado em que o movimento começa.
4. Clique em **Analisar vídeo**. O laboratório percorre o vídeo em saltos de 120 ms, passando os quadros ao mesmo modelo `Pose Landmarker Full`, ao classificador e ao detector `detectFall.js` existentes.
5. Reanalisar o mesmo arquivo substitui o resultado anterior com o mesmo nome nesta sessão. Verifique **VP / FN / FP / VN**, momento do alerta, porcentagem de quadros com pessoa rastreada, tempo de inferência e transições de estado.
6. Analise vários vídeos. Use **Exportar relatório JSON** para preservar os resultados por clip e por quadro. A ferramenta **não envia vídeos ao servidor** e **não grava imagens** no relatório.
7. Após alterações futuras no detector, repita os testes com os mesmos arquivos, mesmo navegador e mesma opção de modelo. Use o campo **Comparar com relatório de uma versão anterior** para importar o JSON anterior e ver o que mudou por vídeo. A comparação utiliza nome do arquivo e categoria, portanto garanta que o conteúdo do vídeo é realmente o mesmo.

> IMPORTANTE: os resultados ficam só em memória durante a sessão. Exporte o JSON antes de fechar ou atualizar a página. O JSON contém nomes de arquivos e medidas corporais derivadas; compartilhe apenas com quem estiver autorizado.

## Casos recomendados

- Em pé e caminhando sem queda
- Sentar, levantar, agachar e curvar-se
- Deitar lentamente em uma cama ou superfície segura
- Perda de rastreamento e oclusão parcial
- Simulações de queda frontal, traseira, lateral e a partir de cadeira **apenas em vídeos já produzidos de maneira segura ou datasets obtidos com licença/consentimento**

**Não provoque quedas físicas para testar.** Vídeos sem uma queda real/simulada segura podem começar com testes de falsos positivos.

## Métricas e interpretação

- **VP:** havia evento rotulado como queda simulada e houve suspeita.
- **FN:** havia evento rotulado como queda simulada e não houve suspeita.
- **FP:** movimento cotidiano rotulado como não queda produziu suspeita.
- **VN:** movimento cotidiano sem suspeita.
- **Sensibilidade:** VP / (VP + FN). **Especificidade:** VN / (VN + FP). **Precisão:** VP / (VP + FP).
- **Atraso:** instante da primeira suspeita menos instante anotado do evento. Só é calculado quando esses instantes são conhecidos.
- **Rastreamento:** porcentagem dos quadros amostrados com landmarks identificados. **Inferência média / P95:** desempenho do modelo por quadro, sem incluir custo de buscar/decodificar um frame.

### Limitações

- A análise é **por vídeo**, não evento-a-evento: o detector mantém a primeira suspeita até reset; um clip deve conter só um evento principal.
- Amostragem por `seek` com intervalo nominal de 120 ms; codecs, busca por quadros-chave, hardware e GPU podem mudar a imagem efetivamente decodificada e o resultado. É **reproduzível aproximadamente**, não determinística pixel a pixel.
- O processamento offline por busca de quadros **não equivale a medir FPS em tempo real**; `sampledFps` representa a taxa nominal de quadros analisados, não a velocidade real da webcam.
- Um vídeo cujo evento começou antes do primeiro quadro pode causar um falso negativo: o algoritmo precisa observar postura inicial em pé ou sentada estável. Anote e interprete esse caso separadamente.
- Medir desempenho com os mesmos vídeos usados para ajustar limites cria viés. Separe dois grupos: **calibração** e **validação**. Não mude os rótulos depois de analisar.
- Uma taxa baseada em poucos vídeos não é estimativa confiável de desempenho em pessoas reais, ângulos e condições diversas.
- O laboratório não aciona o protocolo de voz e não envia nenhuma notificação.

## Checklist de validação técnica

```bash
node --test src/utils/*.test.js
npm run lint
npm run build
```

Critério de conclusão da Etapa A: os testes passam e o usuário consegue analisar pelo menos **três vídeos seguros**, observar os resultados coerentes, reexecutar um mesmo vídeo e exportar o JSON. Só então faz sentido recalibrar a detecção na Etapa B.
