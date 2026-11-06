
import {
  FilesetResolver,
  PoseLandmarker,
} from '@mediapipe/tasks-vision'

const WASM_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.2/wasm'

const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'

export async function createPoseDetector() {
  const vision = await FilesetResolver.forVisionTasks(WASM_URL)

  const options = {
    runningMode: 'VIDEO',
    numPoses: 1,
    minPoseDetectionConfidence: 0.5,
    minPosePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  }

  try {
    return await PoseLandmarker.createFromOptions(vision, {
      ...options,
      baseOptions: {
        modelAssetPath: MODEL_URL,
        delegate: 'GPU',
      },
    })
  } catch {
    console.warn('GPU indisponível. Tentando executar na CPU.')

    return PoseLandmarker.createFromOptions(vision, {
      ...options,
      baseOptions: {
        modelAssetPath: MODEL_URL,
        delegate: 'CPU',
      },
    })
  }
}
