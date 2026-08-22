export type FootId = 'left' | 'right';

export type AppState =
  | 'loading'
  | 'cameraPermission'
  | 'calibrating'
  | 'ready'
  | 'active'
  | 'paused'
  | 'degradedTracking'
  | 'error'
  | 'results';

export type SessionMode = 'training' | 'song' | 'free';
export type Difficulty = 'chill' | 'flow' | 'pulse';
export type TrackingSource = 'camera' | 'replay' | 'mock';
export type StepOutcome = 'hit' | 'early' | 'late' | 'miss';
export type FloorOrientation = 0 | 90 | 180 | 270;

export interface Point {
  x: number;
  y: number;
}

export interface FootCell {
  row: number;
  column: number;
  index: number;
}

export interface FootObservation {
  id: FootId;
  camera: Point;
  floor: Point | null;
  cell: FootCell | null;
  confidence: number;
  visible: boolean;
  timestamp: number;
}

export interface VisionSnapshot {
  timestamp: number;
  source: TrackingSource;
  left: FootObservation | null;
  right: FootObservation | null;
  tracking: 'good' | 'degraded' | 'lost';
  confidence: number;
  inferenceLatencyMs: number;
  fps: number;
  framesProcessed: number;
  framesDropped: number;
  modelStatus: 'idle' | 'loading' | 'ready' | 'error' | 'mock';
  error?: string;
}

export interface CalibrationCorners {
  topLeft: Point;
  topRight: Point;
  bottomRight: Point;
  bottomLeft: Point;
}

export interface CalibrationData {
  corners: CalibrationCorners;
  matrix: readonly number[];
  updatedAt: string;
}

export interface Settings {
  difficulty: Difficulty;
  sensitivity: number;
  mirror: boolean;
  orientation: FloorOrientation;
  deadZone: number;
  cameraResolution: '720p' | '480p';
  minConfidence: number;
  smoothing: number;
  volume: number;
  latencyOffsetMs: number;
  reducedMotion: boolean;
  showDiagnostics: boolean;
}

export interface StepNote {
  id: string;
  index: number;
  cell: FootCell;
  startMs: number;
  durationMs: number;
  accent: boolean;
}

export interface StepSequence {
  id: string;
  title: string;
  artist: string;
  bpm: number;
  notes: readonly StepNote[];
  durationMs: number;
}

export interface ScoreStats {
  score: number;
  hits: number;
  early: number;
  late: number;
  misses: number;
  judged: number;
  combo: number;
  maxCombo: number;
  multiplier: number;
  accuracy: number;
}

export interface StepFeedback {
  outcome: StepOutcome;
  label: string;
  cell: FootCell | null;
  deltaMs: number;
  scoreDelta: number;
  atMs: number;
}

export interface SessionFrame {
  elapsedMs: number;
  progress: number;
  currentNoteIndex: number;
  targetNoteIndex: number;
  targetCell: FootCell | null;
  nextCell: FootCell | null;
  bpm: number;
  stats: ScoreStats;
  feedback: StepFeedback | null;
  finished: boolean;
}

export interface RenderModel {
  timestamp: number;
  targetCell: FootCell | null;
  nextCell: FootCell | null;
  targetProgress: number;
  left: FootObservation | null;
  right: FootObservation | null;
  tracking: VisionSnapshot['tracking'];
  feedback: StepFeedback | null;
  stats: ScoreStats;
  reducedMotion: boolean;
  active: boolean;
}

export interface AppElements {
  root: HTMLElement;
  video: HTMLVideoElement;
  canvas: HTMLCanvasElement;
  stage: HTMLElement;
  stateLabel: HTMLElement;
  sourceLabel: HTMLElement;
  trackingLabel: HTMLElement;
  comboValue: HTMLElement;
  accuracyValue: HTMLElement;
  bpmValue: HTMLElement;
  progressValue: HTMLElement;
  progressBar: HTMLElement;
  targetValue: HTMLElement;
  feedbackValue: HTMLElement;
  cameraButton: HTMLButtonElement;
  replayButton: HTMLButtonElement;
  calibrateButton: HTMLButtonElement;
  startButton: HTMLButtonElement;
  pauseButton: HTMLButtonElement;
  resetButton: HTMLButtonElement;
  settingsButton: HTMLButtonElement;
  closeSettingsButton: HTMLButtonElement;
  settingsPanel: HTMLElement;
  difficultySelect: HTMLSelectElement;
  sensitivityInput: HTMLInputElement;
  mirrorInput: HTMLInputElement;
  latencyInput: HTMLInputElement;
  volumeInput: HTMLInputElement;
  confidenceInput: HTMLInputElement;
  smoothingInput: HTMLInputElement;
  orientationSelect: HTMLSelectElement;
  deadZoneInput: HTMLInputElement;
  reducedMotionInput: HTMLInputElement;
  diagnosticsPanel: HTMLElement;
  diagnosticsText: HTMLElement;
  permissionCard: HTMLElement;
  errorCard: HTMLElement;
  emptyCard: HTMLElement;
  resultsCard: HTMLElement;
  resultsScore: HTMLElement;
  resultsAccuracy: HTMLElement;
  resultsCombo: HTMLElement;
  resultsRestartButton: HTMLButtonElement;
  modeButtons: NodeListOf<HTMLButtonElement>;
  overlayRoot: HTMLElement;
}
