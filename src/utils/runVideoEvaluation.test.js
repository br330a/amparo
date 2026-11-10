import test from 'node:test'
import assert from 'node:assert/strict'
import { runVideoEvaluation } from './runVideoEvaluation.js'
import { setImmediate } from 'node:timers'

// Simula a reprodução e a entrega consecutiva de quadros; não executa o MediaPipe.
class FakeVideo extends EventTarget {
  constructor({ duration = 1.2, frameSeconds = 0.04, withVideoFrameCallback = true } = {}) {
    super()
    this.duration = duration
    this.frameSeconds = frameSeconds
    this.readyState = 4
    this.videoWidth = 640
    this.videoHeight = 480
    this.currentTime = 0
    this.paused = true
    this.ended = false
    this.muted = false
    this.playbackRate = 1
    this.callbacks = new Map()
    this.nextId = 0
    if (!withVideoFrameCallback) {
      this.requestVideoFrameCallback = undefined
      this.cancelVideoFrameCallback = undefined
    }
  }
  pause() { this.paused = true }
  play() {
    this.paused = false
    this.ended = false
    return Promise.resolve()
  }
  requestVideoFrameCallback(callback) {
    const id = ++this.nextId
    this.callbacks.set(id, callback)
    setImmediate(() => {
      if (this.paused || !this.callbacks.has(id)) return
      this.callbacks.delete(id)
      this.currentTime = Math.min(this.duration, this.currentTime + this.frameSeconds)
      callback(performance.now(), { mediaTime: this.currentTime })
      if (this.currentTime >= this.duration && !this.paused) {
        this.ended = true
        this.dispatchEvent(new Event('ended'))
      }
    })
    return id
  }
  cancelVideoFrameCallback(id) { this.callbacks.delete(id) }
}

const noPersonDetector = { detectForVideo: () => ({ landmarks: [], worldLandmarks: [] }) }

test('analisa os quadros em reprodução contínua, sem realizar seeks', async () => {
  const video = new FakeVideo()
  const timestamps = []
  const progress = []
  const detector = {
    detectForVideo(_video, timestamp) {
      timestamps.push(timestamp)
      return { landmarks: [], worldLandmarks: [] }
    },
  }
  const result = await runVideoEvaluation({ video, detector, onProgress: x => progress.push(x) })
  assert.equal(result.samplingMode, 'reproducao-continua')
  assert.equal(result.frameStepSeconds, null)
  assert.ok(timestamps.length > result.frames.length)
  assert.ok(result.frames.length >= 7 && result.frames.length <= 11)
  assert.ok(timestamps.every((x, i) => i === 0 || x > timestamps[i - 1]))
  assert.ok(result.frames.every(f => f.fallState === 'normal' && !f.personDetected))
  assert.equal(progress.at(-1), 100)
  assert.equal(video.paused, true)
})

test('aceita alterações de FPS com tempos variáveis, sem exigir múltiplos exatos de 120ms', async () => {
  const video = new FakeVideo({ duration: 1.4, frameSeconds: 0.033 })
  const result = await runVideoEvaluation({ video, detector: noPersonDetector })
  assert.ok(result.frames.length > 5)
  assert.ok(result.frames.some(f => f.timeSeconds % 0.12 > 0.005))
  assert.ok(result.frames.every((x, i) => i === 0 || x.timeSeconds > result.frames[i-1].timeSeconds))
})

test('cancela a análise e interrompe a reprodução', async () => {
  const controller = new AbortController()
  const video = new FakeVideo()
  await assert.rejects(
    runVideoEvaluation({ video, detector: noPersonDetector,
      signal: controller.signal, onProgress: () => controller.abort() }),
    { name: 'AbortError' },
  )
  assert.equal(video.paused, true)
  assert.equal(video.callbacks.size, 0)
})

test('cancela antes de começar a reprodução', async () => {
  const controller = new AbortController()
  controller.abort()
  await assert.rejects(
    runVideoEvaluation({ video: new FakeVideo(), detector: noPersonDetector, signal: controller.signal }),
    { name: 'AbortError' },
  )
})

test('rejeita vídeos que ultrapassam o limite', async () => {
  await assert.rejects(
    runVideoEvaluation({ video: new FakeVideo({ duration: 100 }), detector: noPersonDetector }),
    /90 segundos/,
  )
})

test('libera os recursos ao falhar a inferência', async () => {
  const video = new FakeVideo()
  await assert.rejects(runVideoEvaluation({
    video,
    detector: { detectForVideo: () => { throw new Error('Falha simulada') } },
  }), /Falha simulada/)
  assert.equal(video.paused, true)
  assert.equal(video.callbacks.size, 0)
})
