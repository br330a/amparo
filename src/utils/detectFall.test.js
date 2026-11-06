
import test from 'node:test'
import assert from 'node:assert/strict'
import { createFallDetector } from './detectFall.js'

function createPose(shoulderY, hipY) {
  const points = Array.from(
    { length: 33 },
    () => ({ x: 0.5, y: 0.5, visibility: 1 })
  )

  points[11] = {
    x: 0.46, y: shoulderY, visibility: 1,
  }
  points[12] = {
    x: 0.54, y: shoulderY, visibility: 1,
  }
  points[23] = {
    x: 0.46, y: hipY, visibility: 1,
  }
  points[24] = {
    x: 0.54, y: hipY, visibility: 1,
  }

  return points
}

const standing = {
  label: 'Em pé',
  torsoAngle: 12,
  upright: true,
}

const horizontal = {
  label: 'Deitado (estimativa)',
  torsoAngle: 78,
  upright: false,
}

test('não sinaliza pessoa já deitada', () => {
  const detector = createFallDetector()

  for (let time = 0; time < 4000; time += 150) {
    const result = detector.update(
      horizontal,
      createPose(0.59, 0.65),
      time
    )

    assert.equal(result.state, 'normal')
  }
})

test('identifica transição brusca persistente', () => {
  const detector = createFallDetector()

  for (let time = 0; time < 700; time += 120) {
    detector.update(
      standing,
      createPose(0.25, 0.5),
      time
    )
  }

  const candidate = detector.update(
    horizontal,
    createPose(0.59, 0.65),
    850
  )

  assert.equal(candidate.state, 'verificando')

  detector.update(
    horizontal,
    createPose(0.59, 0.65),
    2050
  )

  const result = detector.update(
    horizontal,
    createPose(0.59, 0.65),
    2300
  )

  assert.equal(result.state, 'suspeita')
})

test('cancela suspeita ao recuperar postura', () => {
  const detector = createFallDetector()

  detector.update(standing, createPose(0.25, 0.5), 100)

  detector.update(
    horizontal,
    createPose(0.59, 0.65),
    400
  )

  const result = detector.update(
    standing,
    createPose(0.25, 0.5),
    900
  )

  assert.equal(result.state, 'normal')
})

test('não sinaliza transição lenta', () => {
  const detector = createFallDetector()

  detector.update(standing, createPose(0.25, 0.5), 100)

  detector.update(
    { label: 'Indeterminada', torsoAngle: 32 },
    createPose(0.32, 0.54),
    650
  )

  detector.update(
    { label: 'Indeterminada', torsoAngle: 48 },
    createPose(0.4, 0.58),
    1200
  )

  const result = detector.update(
    horizontal,
    createPose(0.59, 0.65),
    2200
  )

  assert.equal(result.state, 'normal')
})

test('cancela verificação após perder a pessoa', () => {
  const detector = createFallDetector()

  detector.update(standing, createPose(0.25, 0.5), 100)

  detector.update(
    horizontal,
    createPose(0.59, 0.65),
    400
  )

  const result = detector.update(null, null, 1000)

  assert.equal(result.state, 'normal')
})

test('permite descartar uma suspeita', () => {
  const detector = createFallDetector()

  detector.update(standing, createPose(0.25, 0.5), 100)

  detector.update(
    horizontal,
    createPose(0.59, 0.65),
    400
  )

  detector.update(
    horizontal,
    createPose(0.59, 0.65),
    1900
  )

  const result = detector.dismiss(2000)

  assert.equal(result.state, 'normal')
})
