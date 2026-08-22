import { APP_CONFIG, MODEL_URL, WASM_URL } from '../core/constants';
import type { Settings, VisionSnapshot } from '../core/types';
import { cellFromFloorPoint, mirrorPoint, normalizePoint, rotatePoint } from '../utils/math';
import { HomographyCalibration } from './HomographyCalibration';
import { FootSmoother } from './FootSmoother';
import { ReplaySource } from './ReplaySource';
import type { RawFootFrame, RawFootPoint } from './types';
import { Telemetry } from '../core/Telemetry';
import type { StepSequence } from '../core/types';

interface WorkerInitMessage {
  type: 'init';
  modelUrl: string;
  wasmUrl: string;
}

interface WorkerDetectMessage {
  type: 'detect';
  bitmap: ImageBitmap;
  timestamp: number;
}

interface WorkerCloseMessage {
  type: 'close';
}

type WorkerRequest = WorkerInitMessage | WorkerDetectMessage | WorkerCloseMessage;

interface WorkerReadyResponse {
  type: 'ready';
}

interface WorkerErrorResponse {
  type: 'error';
  message: string;
}

interface WorkerResultResponse {
  type: 'result';
  timestamp: number;
  inferenceLatencyMs: number;
  landmarks: Array<{ x: number; y: number; confidence: number }> | null;
}

type WorkerResponse = WorkerReadyResponse | WorkerErrorResponse | WorkerResultResponse;

export type TrackerStatus = 'loading' | 'ready' | 'mock' | 'error' | 'stopped';

export interface FootTrackerCallbacks {
  onSnapshot: (snapshot: VisionSnapshot) => void;
  onStatus?: (status: TrackerStatus, message?: string) => void;
}

export class FootTracker {
  private readonly calibration: HomographyCalibration;
  private readonly settingsProvider: () => Settings;
  private readonly callbacks: FootTrackerCallbacks;
  private readonly smoother = new FootSmoother();
  private readonly telemetry = new Telemetry();
  private readonly replay = new ReplaySource();
  private worker: Worker | null = null;
  private video: HTMLVideoElement | null = null;
  private stream: MediaStream | null = null;
  private sequence: StepSequence | null = null;
  private running = false;
  private source: 'camera' | 'replay' = 'camera';
  private frameRequest = 0;
  private lastCaptureAt = 0;
  private inferenceBusy = false;
  private replayStartedAt = 0;
  private modelStatus: VisionSnapshot['modelStatus'] = 'idle';
  private latest: VisionSnapshot | null = null;

  public constructor(
    calibration: HomographyCalibration,
    settingsProvider: () => Settings,
    callbacks: FootTrackerCallbacks,
  ) {
    this.calibration = calibration;
    this.settingsProvider = settingsProvider;
    this.callbacks = callbacks;
  }

  public getLatest(): VisionSnapshot | null {
    return this.latest;
  }

  public async startCamera(video: HTMLVideoElement): Promise<void> {
    await this.stop();
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Este navegador no expone getUserMedia. Usa el modo replay o un navegador compatible.');
    }

    const settings = this.settingsProvider();
    const size = settings.cameraResolution === '480p'
      ? { width: { ideal: 854 }, height: { ideal: 480 } }
      : { width: { ideal: 1280 }, height: { ideal: 720 } };
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        ...size,
        facingMode: { ideal: 'environment' },
      },
    });
    this.video = video;
    video.srcObject = this.stream;
    video.muted = true;
    video.playsInline = true;
    await video.play();
    const track = this.stream.getVideoTracks()[0];
    if (track) track.addEventListener('ended', this.handleCameraEnded);

    this.source = 'camera';
    this.running = true;
    this.modelStatus = 'loading';
    this.callbacks.onStatus?.('loading', 'Cargando Pose Landmarker en un Worker…');
    this.ensureWorker();
    this.frameRequest = requestAnimationFrame(this.cameraLoop);
  }

  public startReplay(sequence: StepSequence): void {
    void this.stop();
    if (!this.calibration.isReady()) {
      this.calibration.setCorners({
        topLeft: { x: 0, y: 0 },
        topRight: { x: 1, y: 0 },
        bottomRight: { x: 1, y: 1 },
        bottomLeft: { x: 0, y: 1 },
      });
    }
    this.sequence = sequence;
    this.source = 'replay';
    this.modelStatus = 'mock';
    this.running = true;
    this.replayStartedAt = performance.now();
    this.callbacks.onStatus?.('mock', 'Replay determinista activo');
    this.frameRequest = requestAnimationFrame(this.replayLoop);
  }

  public syncReplayClock(timestamp: number): void {
    if (this.source === 'replay') {
      this.replayStartedAt = timestamp;
      this.latest = null;
      this.smoother.clear();
    }
  }

  public async stop(): Promise<void> {
    this.running = false;
    if (this.frameRequest) cancelAnimationFrame(this.frameRequest);
    this.frameRequest = 0;
    this.inferenceBusy = false;
    this.lastCaptureAt = 0;
    this.smoother.clear();
    if (this.stream) {
      for (const track of this.stream.getTracks()) track.stop();
      this.stream = null;
    }
    if (this.video) this.video.srcObject = null;
    this.video = null;
    if (this.worker) {
      this.worker.postMessage({ type: 'close' } satisfies WorkerCloseMessage);
      this.worker.terminate();
      this.worker = null;
    }
    this.modelStatus = 'idle';
    this.callbacks.onStatus?.('stopped');
  }

  private ensureWorker(): void {
    if (this.worker) return;
    try {
      this.worker = new Worker(new URL('../workers/vision.worker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = (event: MessageEvent<WorkerResponse>) => this.handleWorkerMessage(event.data);
      this.worker.onerror = (event) => {
        this.modelStatus = 'error';
        this.callbacks.onStatus?.('error', event.message || 'No se pudo inicializar el Worker de visión.');
      };
      const message: WorkerInitMessage = { type: 'init', modelUrl: MODEL_URL, wasmUrl: WASM_URL };
      this.worker.postMessage(message satisfies WorkerRequest);
    } catch (error) {
      this.modelStatus = 'error';
      this.callbacks.onStatus?.('error', error instanceof Error ? error.message : 'No se pudo crear el Worker.');
    }
  }

  private readonly cameraLoop = (timestamp: number): void => {
    if (!this.running || this.source !== 'camera') return;
    if (timestamp - this.lastCaptureAt >= 1000 / APP_CONFIG.inferenceFps) {
      this.lastCaptureAt = timestamp;
      if (this.inferenceBusy || !this.worker || this.modelStatus === 'error') {
        this.telemetry.dropped();
      } else if (this.video) {
        this.inferenceBusy = true;
        void createImageBitmap(this.video)
          .then((bitmap) => {
            if (!this.worker || !this.running) {
              bitmap.close();
              return;
            }
            const message: WorkerDetectMessage = { type: 'detect', bitmap, timestamp };
            this.worker.postMessage(message, [bitmap]);
          })
          .catch((error: unknown) => {
            this.callbacks.onStatus?.('error', error instanceof Error ? error.message : 'No se pudo leer un frame de cámara.');
          })
          .finally(() => {
            this.inferenceBusy = false;
          });
      }
    }
    this.frameRequest = requestAnimationFrame(this.cameraLoop);
  };

  private readonly replayLoop = (timestamp: number): void => {
    if (!this.running || this.source !== 'replay' || !this.sequence) return;
    const elapsed = timestamp - this.replayStartedAt;
    const frame = this.replay.sample(elapsed, this.sequence);
    this.processRawFrame(frame);
    this.frameRequest = requestAnimationFrame(this.replayLoop);
  };

  private handleWorkerMessage(response: WorkerResponse): void {
    if (response.type === 'ready') {
      this.modelStatus = 'ready';
      this.callbacks.onStatus?.('ready', 'Pose Landmarker listo');
      return;
    }
    if (response.type === 'error') {
      this.modelStatus = 'error';
      this.callbacks.onStatus?.('error', response.message);
      return;
    }

    const frame: RawFootFrame = {
      timestamp: response.timestamp,
      source: 'camera',
      left: this.landmarkToFoot(response.landmarks, 'left'),
      right: this.landmarkToFoot(response.landmarks, 'right'),
      inferenceLatencyMs: response.inferenceLatencyMs,
      modelStatus: 'ready',
    };
    this.processRawFrame(frame);
  }

  private landmarkToFoot(
    landmarks: WorkerResultResponse['landmarks'],
    id: 'left' | 'right',
  ): RawFootPoint | null {
    if (!landmarks) return null;
    const offset = id === 'left' ? 0 : 3;
    const candidates = [landmarks[27 + offset], landmarks[29 + offset], landmarks[31 + offset]];
    const visible = candidates.filter((landmark): landmark is NonNullable<typeof landmark> => landmark !== undefined && landmark.confidence >= 0.25);
    if (visible.length === 0) return null;
    let x = 0;
    let y = 0;
    let confidence = 0;
    for (const landmark of visible) {
      x += landmark.x;
      y += landmark.y;
      confidence += landmark.confidence;
    }
    return {
      id,
      point: normalizePoint({ x: x / visible.length, y: y / visible.length }),
      confidence: confidence / visible.length,
    };
  }

  private processRawFrame(frame: RawFootFrame): void {
    const settings = this.settingsProvider();
    const left = this.toObservation(frame.left, frame.timestamp, settings);
    const right = this.toObservation(frame.right, frame.timestamp, settings);
    const visibleCount = Number(left?.visible ?? false) + Number(right?.visible ?? false);
    const confidenceValues = [frame.left?.confidence ?? 0, frame.right?.confidence ?? 0].filter((value) => value > 0);
    const confidence = confidenceValues.length > 0
      ? confidenceValues.reduce((sum, value) => sum + value, 0) / confidenceValues.length
      : 0;
    this.telemetry.frame(frame.timestamp);
    this.telemetry.updateInference(frame.inferenceLatencyMs);
    this.telemetry.updateConfidence(confidence);
    this.telemetry.updateSource(frame.source);
    const snapshotTelemetry = this.telemetry.snapshot();
    const snapshot: VisionSnapshot = {
      timestamp: frame.timestamp,
      source: frame.source,
      left,
      right,
      tracking: visibleCount === 0 ? 'lost' : visibleCount === 2 ? 'good' : 'degraded',
      confidence,
      inferenceLatencyMs: frame.inferenceLatencyMs,
      fps: snapshotTelemetry.fps,
      framesProcessed: snapshotTelemetry.framesProcessed,
      framesDropped: snapshotTelemetry.framesDropped,
      modelStatus: frame.modelStatus,
    };
    this.latest = snapshot;
    this.callbacks.onSnapshot(snapshot);
  }

  private toObservation(raw: RawFootPoint | null, timestamp: number, settings: Settings) {
    if (!raw) return null;
    const camera = this.smoother.update(raw.id, rotatePoint(mirrorPoint(raw.point, settings.mirror), settings.orientation), timestamp, settings.smoothing);
    const visible = raw.confidence >= settings.minConfidence;
    const floor = visible ? this.calibration.map(camera) : null;
    const insideDeadZone = floor !== null && floor.x >= settings.deadZone && floor.x <= 1 - settings.deadZone && floor.y >= settings.deadZone && floor.y <= 1 - settings.deadZone;
    return {
      id: raw.id,
      camera,
      floor,
      cell: visible && insideDeadZone ? cellFromFloorPoint(floor) : null,
      confidence: raw.confidence,
      visible: visible && floor !== null,
      timestamp,
    };
  }

  private readonly handleCameraEnded = (): void => {
    if (this.running && this.source === 'camera') {
      this.callbacks.onStatus?.('error', 'La cámara dejó de emitir frames. Revisa el permiso o el cableado.');
    }
  };
}
