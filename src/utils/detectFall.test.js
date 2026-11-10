import test from 'node:test'
import assert from 'node:assert/strict'
import { createFallDetector } from './detectFall.js'

function pose(shoulderY, hipY) {
  const points = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 1 }))
  for (const i of [11, 12]) points[i] = { x: i === 11 ? 0.46 : 0.54, y: shoulderY, visibility: 1 }
  for (const i of [23, 24]) points[i] = { x: i === 23 ? 0.46 : 0.54, y: hipY, visibility: 1 }
  return points
}
function frame(time, angle, shoulderY, hipY, label = 'Indeterminada') {
  return { time, angle, shoulderY, hipY, label,
    data: { torsoAngle: angle, label, upright: label === 'Em pé' } }
}
function update(detector, f) { return detector.update(f.data, pose(f.shoulderY, f.hipY), f.time) }
function baseline(detector) {
  for (const time of [0, 120, 240, 360, 480]) {
    update(detector, frame(time, 9, 0.25, 0.5, 'Em pé'))
  }
}

test('não considera queda alguém já deitado', () => {
  const detector = createFallDetector()
  for (let time = 0; time < 5000; time += 120) {
    assert.equal(update(detector, frame(time, 79, 0.58, 0.64, 'Deitado (estimativa)')).state, 'normal')
  }
})

test('identifica queda com descida rápida e permanência horizontal', () => {
  const detector = createFallDetector()
  baseline(detector)
  const positions = [
    frame(600, 32, 0.35, 0.52),
    frame(720, 61, 0.46, 0.56),
    frame(840, 76, 0.60, 0.66, 'Deitado (estimativa)'),
  ]
  const values = positions.map((f) => update(detector, f))
  assert.equal(values.at(-1).state, 'verificando')
  assert.ok(values.at(-1).movementAt)
  for (const time of [1080, 1320, 1560, 1800, 2040, 2280, 2520]) {
    var result = update(detector, frame(time, 78, 0.60, 0.66, 'Deitado (estimativa)'))
  }
  assert.equal(result.state, 'suspeita')
  assert.ok(result.confirmedAt)
})

test('não confunde deitar lentamente com queda', () => {
  const detector = createFallDetector()
  baseline(detector)
  let value
  const angles = [16, 22, 27, 32, 38, 43, 49, 55, 61, 68, 75]
  angles.forEach((angle, i) => {
    value = update(detector, frame(720 + i * 250, angle, 0.27 + i * .03, 0.5 + i * .012))
  })
  for (const t of [3500, 3750, 4000, 4250]) {
    value = update(detector, frame(t, 75, 0.59, 0.64, 'Deitado (estimativa)'))
  }
  assert.equal(value.state, 'normal')
})

test('recuperar a postura antes do período horizontal cancela', () => {
  const detector = createFallDetector()
  baseline(detector)
  update(detector, frame(600, 35, 0.36, 0.52))
  update(detector, frame(720, 70, 0.58, 0.63, 'Deitado (estimativa)'))
  update(detector, frame(950, 10, 0.25, 0.5, 'Em pé'))
  const recovered = update(detector, frame(1090, 10, 0.25, 0.5, 'Em pé'))
  assert.equal(recovered.state, 'normal')
})

test('perda prolongada da pessoa cancela verificação', () => {
  const detector = createFallDetector()
  baseline(detector)
  update(detector, frame(600, 35, 0.36, 0.52))
  const candidate = update(detector, frame(720, 70, 0.58, 0.63, 'Deitado (estimativa)'))
  assert.equal(candidate.state, 'verificando')
  const lost = detector.update(null, null, 2100)
  assert.equal(lost.state, 'normal')
})

test('permite descartar suspeita e aplica pausa', () => {
  const detector = createFallDetector()
  baseline(detector)
  update(detector, frame(600, 35, 0.36, 0.52))
  update(detector, frame(720, 70, 0.58, 0.63, 'Deitado (estimativa)'))
  const dismissed = detector.dismiss(850)
  assert.equal(dismissed.state, 'normal')
  assert.equal(update(detector, frame(950, 70, 0.58, 0.63, 'Deitado (estimativa)')).state, 'normal')
})

function seatedBaseline(detector) {
  for (const time of [0, 120, 240, 360, 480, 600]) {
    update(detector, frame(time, 20, 0.32, 0.50, 'Sentado (estimativa)'))
  }
}

test('pessoa sentada de forma estável pode ter suspeita após queda brusca', () => {
  const detector = createFallDetector()
  seatedBaseline(detector)
  const first = update(detector, frame(750, 73, 0.56, 0.67, 'Deitado (estimativa)'))
  assert.equal(first.state, 'verificando')
  let result
  for (const time of [900, 1050, 1200, 1350, 1500, 1650, 1800, 1950, 2100]) {
    result = update(detector, frame(time, 74, 0.56, 0.67, 'Deitado (estimativa)'))
  }
  assert.equal(result.state, 'suspeita')
  assert.ok(result.movementAt)
  assert.ok(result.confirmedAt)
})

test('descida frontal brusca a partir de sentado pode confirmar suspeita', () => {
  const detector = createFallDetector()
  seatedBaseline(detector)
  const first = update(detector, frame(750, 23, 0.50, 0.66, 'Indeterminada'))
  assert.equal(first.state, 'verificando')
  assert.equal(first.trigger, 'Descida corporal rápida')
  let result
  for (const time of [900, 1050, 1200, 1350, 1500, 1650, 1800, 1950, 2100]) {
    result = update(detector, frame(time, 24, 0.50, 0.66, 'Indeterminada'))
  }
  assert.equal(result.state, 'suspeita')
})

test('perda de equilíbrio sentado seguida de recuperação não confirma suspeita', () => {
  const detector = createFallDetector()
  seatedBaseline(detector)
  assert.equal(update(detector, frame(750, 70, 0.55, 0.65, 'Deitado (estimativa)')).state, 'verificando')
  update(detector, frame(900, 21, 0.32, 0.50, 'Sentado (estimativa)'))
  const result = update(detector, frame(1050, 21, 0.32, 0.50, 'Sentado (estimativa)'))
  assert.equal(result.state, 'normal')
})

test('deitar lentamente após estar sentado não confirma queda', () => {
  const detector = createFallDetector()
  seatedBaseline(detector)
  let result
  // Transição deliberadamente lenta: pequenas variações a cada 600 ms.
  const frames = [
    frame(1200, 26, 0.33, 0.51, 'Sentado (estimativa)'),
    frame(1800, 34, 0.35, 0.52, 'Indeterminada'),
    frame(2400, 41, 0.38, 0.53, 'Indeterminada'),
    frame(3000, 48, 0.41, 0.55, 'Indeterminada'),
    frame(3600, 57, 0.46, 0.57, 'Indeterminada'),
    frame(4200, 68, 0.50, 0.60, 'Deitado (estimativa)'),
    frame(4800, 75, 0.54, 0.62, 'Deitado (estimativa)'),
  ]
  for (const f of frames) {
    result = update(detector, f)
    assert.notEqual(result.state, 'suspeita')
  }
  for (const time of [4950, 5100, 5250, 5400]) {
    result = update(detector, frame(time, 75, 0.54, 0.62, 'Deitado (estimativa)'))
    assert.notEqual(result.state, 'suspeita')
  }
})

test('pequena inclinação para frente na cadeira não aciona suspeita', () => {
  const detector = createFallDetector()
  seatedBaseline(detector)
  let result
  for (const time of [750, 900, 1050, 1200, 1350, 1500, 1650]) {
    result = update(detector, frame(time, 35, 0.36, 0.52, 'Sentado (estimativa)'))
    assert.equal(result.state, 'normal')
  }
})

test('posição sentada momentânea não serve como referência para queda', () => {
  const detector = createFallDetector()
  for (const time of [0, 120, 240]) {
    update(detector, frame(time, 20, 0.32, 0.50, 'Sentado (estimativa)'))
  }
  const value = update(detector, frame(360, 76, 0.55, 0.65, 'Deitado (estimativa)'))
  assert.equal(value.state, 'normal')
})


test('inclinação rápida sem descida abre verificação, mas recuperação a encerra', () => {
  const detector = createFallDetector()
  baseline(detector)
  update(detector, frame(600, 36, 0.25, 0.50))
  const result = update(detector, frame(720, 78, 0.27, 0.51, 'Deitado (estimativa)'))
  assert.equal(result.state, 'verificando')
  update(detector, frame(920, 9, 0.25, 0.50, 'Em pé'))
  const recovered = update(detector, frame(1060, 9, 0.25, 0.50, 'Em pé'))
  assert.equal(recovered.state, 'normal')
})

test('postura sentada estável serve de referência mesmo com upright impreciso', () => {
  const detector = createFallDetector()
  for (const time of [0, 120, 240, 360, 480, 600]) {
    detector.update({ torsoAngle: 10, label: 'Sentado (estimativa)', upright: true }, pose(0.30, 0.50), time)
  }
  const result = detector.update({ torsoAngle: 78, label: 'Deitado (estimativa)', upright: false }, pose(0.58, 0.65), 750)
  assert.equal(result.state, 'verificando')
})


function worldPose(tilt = 8) {
  const points = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 1 }))
  const radians = tilt * Math.PI / 180
  for (const i of [11, 12]) {
    points[i] = { x: i === 11 ? -0.08 : 0.08, y: -0.48 * Math.cos(radians), z: 0.48 * Math.sin(radians), visibility: 1 }
  }
  for (const i of [23, 24]) points[i] = { x: i === 23 ? -0.07 : 0.07, y: 0, z: 0, visibility: 1 }
  return points
}

test('frontal: descida brusca sem inclinação 2D confirma suspeita', () => {
  const detector = createFallDetector()
  baseline(detector)
  const first = update(detector, frame(700, 16, 0.46, 0.71))
  assert.equal(first.state, 'verificando')
  assert.equal(first.trigger, 'Descida corporal rápida')
  let result
  for (let time = 850; time <= 2100; time += 150) {
    result = update(detector, frame(time, 18, 0.48, 0.72))
  }
  assert.equal(result.state, 'suspeita')
})

test('inclinação 3D detecta movimento frontal sem inclinação 2D', () => {
  const detector = createFallDetector()
  for (const time of [0, 120, 240, 360]) {
    detector.update(frame(time, 12, 0.25, 0.50, 'Em pé').data,
      pose(0.25, 0.50), time, worldPose(10))
  }
  const candidate = detector.update(frame(500, 14, 0.26, 0.51).data,
    pose(0.26, 0.51), 500, worldPose(82))
  assert.equal(candidate.state, 'verificando')
  assert.equal(candidate.trigger, 'Inclinação espacial 3D')
  let result
  for (let time = 650; time < 2000; time += 150) {
    result = detector.update(frame(time, 14, 0.27, 0.52).data,
      pose(0.27, 0.52), time, worldPose(81))
  }
  assert.equal(result.state, 'suspeita')
})

test('sentar rapidamente não confirma suspeita', () => {
  const detector = createFallDetector()
  baseline(detector)
  // Descida rápida detectada, mas a postura sentada deve cancelar.
  update(detector, frame(650, 25, 0.45, 0.63, 'Sentado (estimativa)'))
  let result
  for (let time = 800; time < 2600; time += 150) {
    result = update(detector, frame(time, 24, 0.45, 0.63, 'Sentado (estimativa)'))
  }
  assert.equal(result.state, 'normal')
})

test('movimento rápido com recuperação antes do intervalo não confirma', () => {
  const detector = createFallDetector()
  baseline(detector)
  assert.equal(update(detector, frame(650, 65, 0.52, 0.67)).state, 'verificando')
  update(detector, frame(850, 10, 0.25, 0.50, 'Em pé'))
  assert.equal(update(detector, frame(990, 10, 0.25, 0.50, 'Em pé')).state, 'normal')
})

test('inclinação sem deslocamento relevante não é confirmada como queda', () => {
  const detector = createFallDetector()
  baseline(detector)
  const first = update(detector, frame(600, 42, 0.31, 0.53))
  assert.equal(first.state, 'verificando')
  assert.equal(first.trigger, 'Inclinação rápida 2D')
  let result
  for (const time of [750, 900, 1050, 1200, 1350, 1500, 1650, 1800, 1950]) {
    result = update(detector, frame(time, 55, 0.37, 0.56, 'Deitado (estimativa)'))
  }
  assert.equal(result.state, 'normal')
})

test('perfil intermediário: descida moderada isolada não confirma queda', () => {
  const detector = createFallDetector()
  baseline(detector)
  update(detector, frame(600, 19, 0.36, 0.55))
  let result
  for (const time of [750, 900, 1050, 1200, 1350, 1500, 1650, 1850, 2050]) {
    result = update(detector, frame(time, 19, 0.38, 0.57))
    assert.notEqual(result.state, 'suspeita')
  }
})

test('perfil sensível: pequeno ajuste postural não inicia verificação', () => {
  const detector = createFallDetector()
  baseline(detector)
  let result
  for (const time of [600, 750, 900, 1050, 1200]) {
    result = update(detector, frame(time, 27, 0.28, 0.52, 'Indeterminada'))
  }
  assert.equal(result.state, 'normal')
})

test('perfil sensível: postura vertical confiável mas indeterminada serve de referência', () => {
  const detector = createFallDetector()
  const standingLike = {
    torsoAngle: 12,
    label: 'Indeterminada',
    upright: false,
    quality: 'Boa',
    kneeAngles: [163, 170],
  }
  for (const time of [0, 120, 240, 360, 480]) {
    detector.update(standingLike, pose(0.25, 0.50), time)
  }
  const candidate = update(detector, frame(600, 70, 0.53, 0.64))
  assert.equal(candidate.state, 'verificando')
})


test('agachamento rápido não vira suspeita mesmo com grande descida', () => {
  const detector = createFallDetector()
  baseline(detector)
  let result
  for (const time of [600, 750, 900, 1050, 1200, 1350, 1500, 1650, 1800, 1950, 2100]) {
    result = detector.update({
      torsoAngle: 30,
      label: 'Agachado (estimativa)',
      upright: false,
      kneeAngles: [98, 105],
      quality: 'Boa',
    }, pose(0.48, 0.68), time)
    assert.notEqual(result.state, 'suspeita')
  }
  assert.equal(result.state, 'normal')
})

test('joelhos dobrados com classificação indeterminada protegem agachamento', () => {
  const detector = createFallDetector()
  baseline(detector)
  let result
  for (const time of [600, 750, 900, 1050, 1200, 1350, 1500, 1650, 1800, 1950, 2100]) {
    result = detector.update({
      torsoAngle: 38,
      label: 'Indeterminada',
      upright: false,
      kneeAngles: [115, 121],
      quality: 'Boa',
    }, pose(0.48, 0.68), time)
    assert.notEqual(result.state, 'suspeita')
  }
  assert.equal(result.state, 'normal')
})

test('se inicialmente indeterminado, agachamento identificado cancela verificação', () => {
  const detector = createFallDetector()
  baseline(detector)
  const first = detector.update({
    torsoAngle: 40, label: 'Indeterminada', upright: false, quality: 'Parcial', kneeAngles: [null, null]
  }, pose(0.46, 0.65), 600)
  assert.equal(first.state, 'verificando')
  let result
  for (const time of [750, 900, 1050, 1200, 1350, 1500, 1650, 1800]) {
    result = detector.update({
      torsoAngle: 32, label: 'Agachado (estimativa)', upright: false, quality: 'Boa', kneeAngles: [100, 105]
    }, pose(0.48, 0.68), time)
  }
  assert.equal(result.state, 'normal')
})

test('inclinação horizontal forte ainda confirma suspeita mesmo com rótulo de agachado', () => {
  const detector = createFallDetector()
  baseline(detector)
  const first = detector.update({
    torsoAngle: 73, label: 'Agachado (estimativa)', upright: false, kneeAngles: [99, 105]
  }, pose(0.57, 0.69), 600)
  assert.equal(first.state, 'verificando')
  let result
  for (const time of [750, 900, 1050, 1200, 1350, 1500, 1650, 1800, 1950]) {
    result = detector.update({
      torsoAngle: 75, label: 'Agachado (estimativa)', upright: false, kneeAngles: [99, 105]
    }, pose(0.57, 0.69), time)
  }
  assert.equal(result.state, 'suspeita')
})


test('N10: reclinar gradualmente com pequena descida não dispara alerta', () => {
  const detector = createFallDetector()
  baseline(detector)
  const reclining = [
    frame(650, 20, 0.26, 0.51),
    frame(850, 29, 0.27, 0.52),
    frame(1050, 40, 0.28, 0.53),
    frame(1250, 57, 0.29, 0.54),
    frame(1450, 75, 0.31, 0.56, 'Deitado (estimativa)'),
  ]
  for (const item of reclining) {
    assert.notEqual(update(detector, item).state, 'suspeita')
  }
  let result
  for (let time = 1650; time <= 4200; time += 200) {
    result = update(detector, frame(time, 83, 0.32, 0.57, 'Deitado (estimativa)'))
    assert.notEqual(result.state, 'suspeita')
  }
  assert.equal(result.state, 'normal')
})

test('N11: reclinar rapidamente sem queda significativa do centro não dispara alerta', () => {
  const detector = createFallDetector()
  baseline(detector)
  update(detector, frame(600, 20, 0.26, 0.51, 'Em pé'))
  update(detector, frame(800, 39, 0.27, 0.52))
  assert.equal(update(detector, frame(1000, 60, 0.28, 0.53)).state, 'verificando')
  let result
  for (let time = 1200; time <= 3600; time += 200) {
    result = update(detector, frame(time, 87, 0.40, 0.58, 'Deitado (estimativa)'))
    assert.notEqual(result.state, 'suspeita')
  }
  assert.equal(result.state, 'normal')
})

test('inclinação 2D forte mais descida expressiva segue confirmando queda', () => {
  const detector = createFallDetector()
  baseline(detector)
  assert.equal(update(detector, frame(600, 64, 0.42, 0.64)).state, 'verificando')
  let result
  for (let time = 800; time <= 2200; time += 200) {
    result = update(detector, frame(time, 78, 0.43, 0.66, 'Deitado (estimativa)'))
  }
  assert.equal(result.state, 'suspeita')
})

test('Q01: a postura sentada no chão não cancela descida muito grande', () => {
  const detector = createFallDetector()
  baseline(detector)
  assert.equal(update(detector, frame(650, 47, 0.62, 0.75)).state, 'verificando')
  let result
  for (let time = 850; time <= 2400; time += 200) {
    result = update(detector, frame(time, 27, 0.65, 0.79, 'Sentado (estimativa)'))
  }
  assert.equal(result.state, 'suspeita')
})

test('Q04: queda quase vertical com mudança espacial persistente pode confirmar', () => {
  const detector = createFallDetector()
  for (const time of [0, 120, 240, 360, 480, 600]) {
    detector.update(frame(time, 10, 0.30, 0.50, 'Sentado (estimativa)').data,
      pose(0.30, 0.50), time, worldPose(12))
  }
  let result = detector.update(frame(750, 34, 0.35, 0.56, 'Indeterminada').data,
    pose(0.35, 0.56), 750, worldPose(81))
  assert.equal(result.state, 'verificando')
  assert.equal(result.trigger, 'Inclinação espacial 3D')
  result = detector.update(frame(900, 61, 0.38, 0.58, 'Indeterminada').data,
    pose(0.38, 0.58), 900, worldPose(85))
  for (let time = 1050; time <= 2400; time += 150) {
    result = detector.update(frame(time, 25, 0.36, 0.57, 'Sentado (estimativa)').data,
      pose(0.36, 0.57), time, worldPose(56))
  }
  assert.equal(result.state, 'suspeita')
})
