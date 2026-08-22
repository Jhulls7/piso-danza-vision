import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';

interface InitRequest {
  type: 'init';
  modelUrl: string;
  wasmUrl: string;
}

interface DetectRequest {
  type: 'detect';
  bitmap: ImageBitmap;
  timestamp: number;
}

interface CloseRequest {
  type: 'close';
}

type WorkerRequest = InitRequest | DetectRequest | CloseRequest;

interface LandmarkOutput {
  x: number;
  y: number;
  confidence: number;
}

interface WorkerResponse {
  type: 'ready' | 'error' | 'result';
  message?: string;
  timestamp?: number;
  inferenceLatencyMs?: number;
  landmarks?: LandmarkOutput[] | null;
}

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  postMessage: (message: WorkerResponse) => void;
};

let poseLandmarker: PoseLandmarker | null = null;
let initializing = false;

const initialize = async (request: InitRequest): Promise<void> => {
  if (poseLandmarker || initializing) return;
  initializing = true;
  try {
    const vision = await FilesetResolver.forVisionTasks(request.wasmUrl);
    poseLandmarker = await PoseLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: request.modelUrl,
        delegate: 'GPU',
      },
      runningMode: 'VIDEO',
      numPoses: 1,
      minPoseDetectionConfidence: 0.45,
      minPosePresenceConfidence: 0.45,
      minTrackingConfidence: 0.45,
    });
    scope.postMessage({ type: 'ready' });
  } catch (error) {
    scope.postMessage({
      type: 'error',
      message: error instanceof Error ? error.message : 'No se pudo cargar Pose Landmarker.',
    });
  } finally {
    initializing = false;
  }
};

const detect = (request: DetectRequest): void => {
  if (!poseLandmarker) {
    request.bitmap.close();
    return;
  }
  const startedAt = performance.now();
  try {
    const result = poseLandmarker.detectForVideo(request.bitmap, request.timestamp);
    const pose = result.landmarks[0] ?? null;
    const landmarks = pose?.map((landmark) => ({
      x: landmark.x,
      y: landmark.y,
      confidence: landmark.visibility ?? 1,
    })) ?? null;
    scope.postMessage({
      type: 'result',
      timestamp: request.timestamp,
      inferenceLatencyMs: performance.now() - startedAt,
      landmarks,
    });
  } catch (error) {
    scope.postMessage({
      type: 'error',
      message: error instanceof Error ? error.message : 'Falló la inferencia de Pose Landmarker.',
    });
  } finally {
    request.bitmap.close();
  }
};

scope.onmessage = (event: MessageEvent<WorkerRequest>): void => {
  const request = event.data;
  if (request.type === 'init') {
    void initialize(request);
  } else if (request.type === 'detect') {
    detect(request);
  } else if (request.type === 'close') {
    poseLandmarker?.close();
    poseLandmarker = null;
  }
};
