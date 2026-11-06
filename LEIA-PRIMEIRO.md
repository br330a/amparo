# Amparo — áudios M4A fixos e escuta automática

## Arquivos substituídos
- `src/hooks/useVoiceConfirmation.js`
- `src/components/VoiceConfirmation.jsx`

## Áudios existentes (não enviados neste ZIP)
Coloque seus arquivos originais em:
- `public/audio/audio1.m4a`
- `public/audio/audio2.m4a`

A interface agora usa esses arquivos automaticamente. Não há mais seletor de voz, voz sintetizada do navegador nem checkbox de ativação dos áudios.

## Microfone
O áudio gravado e o reconhecimento de voz são recursos diferentes. A antiga versão não iniciava a escuta se o modo mãos-livres não tivesse sido autorizado.

- Antes de monitorar uma pessoa, clique uma vez em **Ativar escuta automática** e autorize o microfone.
- Para simulações, o botão **Simular protocolo de voz** também tenta solicitar a autorização, se ainda não estiver concedida.
- Quando a pergunta gravada terminar, a aplicação tenta iniciar `SpeechRecognition` automaticamente.
- Fale somente quando aparecer **Microfone ouvindo agora. Pode falar!**
- Se o navegador falhar, a interface mostrará o erro e os botões continuam funcionando.

O reconhecimento pode ser bloqueado pelo navegador mesmo após a permissão de microfone. O Amparo não oferece garantia de funcionamento como dispositivo de emergência real.

## Validar
```
npm run dev
npm run lint
npm run build
node --test src/utils/detectFall.test.js
```

Teste: primeira pergunta, resposta "estou bem", resposta "preciso de ajuda", não responder às duas perguntas, bloqueio de microfone, e simulação com câmera desligada. Não encene quedas perigosas.

**Git:** mantenha a branch `feat/protocolo-voz`; ainda não faça commit até confirmar a escuta automática em sua máquina.
