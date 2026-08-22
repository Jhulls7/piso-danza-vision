import type { Difficulty, FootCell, Settings } from './types';

export const GRID_SIZE = 4;

export const APP_CONFIG = {
  targetLeadMs: 650,
  hitWindowMs: 220,
  earlyWindowMs: 520,
  lateWindowMs: 420,
  trackingGraceMs: 360,
  calibrationMinArea: 0.035,
  inferenceFps: 30,
  defaultBpm: 112,
} as const;

export const DEFAULT_SETTINGS: Settings = {
  difficulty: 'flow',
  sensitivity: 0.58,
  mirror: false,
  orientation: 0,
  deadZone: 0.025,
  cameraResolution: '720p',
  minConfidence: 0.45,
  smoothing: 0.24,
  volume: 0.48,
  latencyOffsetMs: 0,
  reducedMotion: false,
  showDiagnostics: false,
};

export const DIFFICULTY_CONFIG: Record<
  Difficulty,
  { bpm: number; hitWindowMs: number; lateWindowMs: number; earlyWindowMs: number; multiplier: number }
> = {
  chill: { bpm: 92, hitWindowMs: 300, lateWindowMs: 520, earlyWindowMs: 640, multiplier: 0.8 },
  flow: { bpm: 112, hitWindowMs: 220, lateWindowMs: 420, earlyWindowMs: 520, multiplier: 1 },
  pulse: { bpm: 132, hitWindowMs: 170, lateWindowMs: 330, earlyWindowMs: 420, multiplier: 1.3 },
};

export const FLOOR_CORNERS: Record<'topLeft' | 'topRight' | 'bottomRight' | 'bottomLeft', FootCell> = {
  topLeft: { row: 0, column: 0, index: 0 },
  topRight: { row: 0, column: GRID_SIZE - 1, index: GRID_SIZE - 1 },
  bottomRight: { row: GRID_SIZE - 1, column: GRID_SIZE - 1, index: GRID_SIZE * GRID_SIZE - 1 },
  bottomLeft: { row: GRID_SIZE - 1, column: 0, index: GRID_SIZE * (GRID_SIZE - 1) },
};

export const COLORS = {
  ink: '#070914',
  panel: '#0f1324',
  panelRaised: '#151b32',
  cyan: '#63f5ff',
  cyanSoft: '#2dc5d9',
  magenta: '#ff4fd8',
  violet: '#9c73ff',
  lime: '#b8ff7b',
  amber: '#ffc76b',
  red: '#ff648c',
  white: '#f5f7ff',
  muted: '#8991b2',
  grid: 'rgba(132, 150, 216, 0.18)',
} as const;

export const STORAGE_KEYS = {
  settings: 'neon-step:settings:v1',
  calibration: 'neon-step:calibration:v1',
} as const;

export const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
export const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.0.1/wasm';
