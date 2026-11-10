// Compara avaliações do MESMO clipe e da MESMA categoria em duas versões.
// Compara resultados, não os frames. Nomes iguais não provam vídeos idênticos.
export function compareEvaluations(baselineClips, currentClips) {
  const baselineByKey = new Map()
  for (const item of baselineClips) {
    if (item?.fileName && item?.scenario && item?.summary) {
      baselineByKey.set(`${item.fileName}::${item.scenario}`, item)
    }
  }

  const latestCurrentByKey = new Map()
  for (const item of currentClips) {
    if (item?.fileName && item?.scenario && item?.summary) {
      latestCurrentByKey.set(`${item.fileName}::${item.scenario}`, item)
    }
  }

  return [...latestCurrentByKey.values()].flatMap((current) => {
    const before = baselineByKey.get(`${current.fileName}::${current.scenario}`)
    if (!before || before.expectedFall !== current.expectedFall) return []
    return [{
      fileName: current.fileName,
      scenarioLabel: current.scenarioLabel,
      before: before.summary.outcome,
      after: current.summary.outcome,
      beforeAlert: before.summary.alertAtSeconds,
      afterAlert: current.summary.alertAtSeconds,
      changed: before.summary.outcome !== current.summary.outcome,
    }]
  })
}

export function validateBaselineReport(data) {
  return Boolean(
    data &&
    ['amparo-video-evaluation-v1', 'amparo-video-evaluation-v2'].includes(data.format) &&
    Array.isArray(data.clips) &&
    data.clips.every((item) =>
      typeof item.fileName === 'string' &&
      typeof item.scenario === 'string' &&
      typeof item.expectedFall === 'boolean' &&
      item.summary &&
      ['VP', 'VN', 'FP', 'FN', 'INC'].includes(item.summary.outcome)
    )
  )
}
