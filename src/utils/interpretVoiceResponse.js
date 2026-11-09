// Interpretação local e conservadora de frases curtas reconhecidas.
export function interpretVoiceResponse(transcript) {
  const text = String(transcript ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  if (!text) return null

  // "Não preciso de ajuda" deve ser tratado ANTES de "preciso de ajuda".
  if (/\b(nao preciso de ajuda|nao precisa de ajuda)\b/.test(text)) {
    return 'safe'
  }

  // Prioriza pedidos de ajuda e negativas para não cancelar a suspeita.
  if (
    /\b(nao estou bem|nao to bem|nao ta bem|estou mal|to mal|preciso de ajuda|precisando de ajuda|me ajuda|socorro|me machuquei|me feri|me socorre|nao consigo levantar)\b/.test(text) ||
    text === 'nao' || text === 'ajuda'
  ) return 'help'

  if (
    !/\bnao\b/.test(text) &&
    (/\b(estou bem|to bem|ta tudo bem|tudo bem|pode cancelar|estou legal|to legal|estou otimo)\b/.test(text) || text === 'sim')
  ) return 'safe'

  return null
}
