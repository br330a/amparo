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
  const recovered = update(detector, frame(950, 10, 0.25, 0.5, 'Em pé'))
  assert.equal(recovered.state, 'normal')
})

test('perda prolongada da pessoa cancela verificação', () => {
  const detector = createFallDetector()
  baseline(detector)
  update(detector, frame(600, 35, 0.36, 0.52))
  const candidate = update(detector, frame(720, 70, 0.58, 0.63, 'Deitado (estimativa)'))
  assert.equal(candidate.state, 'verificando')
  const lost = detector.update(null, null, 1500)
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

test('deitar após estar sentado não causa suspeita', () => {
  const detector = createFallDetector()
  const sitting = { torsoAngle: 20, label: 'Sentado (estimativa)', upright: false }
  for (let time = 0; time <= 600; time += 120) detector.update(sitting, pose(0.32, 0.5), time)
  for (let time = 720; time < 3000; time += 120) {
    assert.equal(detector.update({ torsoAngle: 79, label: 'Deitado (estimativa)', upright: false }, pose(0.58, 0.64), time).state, 'normal')
  }
})


test('inclinação rápida sem descida corporal não cria suspeita', () => {
  const detector = createFallDetector()
  baseline(detector)
  update(detector, frame(600, 36, 0.25, 0.50))
  const result = update(detector, frame(720, 78, 0.27, 0.51, 'Deitado (estimativa)'))
  assert.equal(result.state, 'normal')
})

test('posição sentada não é referência vertical mesmo com upright impreciso', () => {
  const detector = createFallDetector()
  for (const time of [0, 120, 240, 360, 480]) {
    detector.update({ torsoAngle: 10, label: 'Sentado (estimativa)', upright: true }, pose(0.30, 0.5), time)
  }
  const result = detector.update({ torsoAngle: 78, label: 'Deitado (estimativa)', upright: false }, pose(0.58, 0.65), 650)
  assert.equal(result.state, 'normal')
})
