import test from 'node:test'
import assert from 'node:assert/strict'
import { interpretVoiceResponse } from './interpretVoiceResponse.js'

test('reconhece respostas positivas com sotaques/acento', () => {
  for (const phrase of ['Estou bem!', 'tô bem', 'Tá tudo bem', 'Sim', 'não preciso de ajuda']) {
    assert.equal(interpretVoiceResponse(phrase), 'safe', phrase)
  }
})

test('solicitações de ajuda têm prioridade', () => {
  for (const phrase of ['Socorro!', 'Não estou bem', 'tô mal', 'preciso de ajuda', 'me machuquei', 'sim, não estou bem']) {
    assert.equal(interpretVoiceResponse(phrase), 'help', phrase)
  }
})

test('fala ambígua não encerra o protocolo', () => {
  for (const phrase of ['', 'bom dia', 'talvez', 'não sei']) {
    assert.equal(interpretVoiceResponse(phrase), null, phrase)
  }
})
