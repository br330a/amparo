# Amparo — suspeita de queda a partir da posição sentada

## Base
Esta atualização foi criada sobre o perfil intermediário de detecção de quedas enviado anteriormente (`amparo-ajuste-equilibrado-queda.zip`). Não altera os limites de sensibilidade nem outros componentes.

## O que muda
- A referência inicial pode ser uma pessoa **em pé** (comportamento anterior) ou uma pessoa **sentada de forma estável**.
- Para a referência sentada, o detector exige aproximadamente 480 ms de observações contínuas compatíveis com postura sentada e pequena variação de ângulo e posição, evitando que um agachamento momentâneo seja usado como referência sentada.
- As regras seguintes de mudança rápida, posição final persistente, cancelamento por recuperação e proteção contra agachamento permanecem iguais.
- Uma pessoa já deitada continua sem iniciar suspeita por esse fato isolado.

## Instalação
Na branch atual `fix/deteccao-queda-e-voz`, extraia este ZIP na raiz de `amparo/` e sobrescreva apenas os dois arquivos:
- `src/utils/detectFall.js`
- `src/utils/detectFall.test.js`

## Testes
```bash
node --test src/utils/detectFall.test.js
npm run lint
npm run build
npm run dev
```

Nesta revisão, **26 testes sintéticos** passaram com Node.js, incluindo as regressões anteriores, queda lateral e descida frontal partindo de pessoa sentada, movimento lento, agachamento e recuperação. São testes de lógica, não validação clínica ou garantia de detecção em imagens reais.

Para simular as condições visuais, prefira vídeos gravados em segurança e com consentimento. Não se jogue para tentar acionar o detector.

Depois de validar, atualize `AI.md` com as alterações/testes reais e só então faça commit e push na branch; não é preciso criar outra branch.
