import type { FootId, Point, TrackingSource } from '../core/types';

export interface RawFootPoint {
  id: FootId;
  point: Point;
  confidence: number;
}

export interface RawFootFrame {
  timestamp: number;
  source: TrackingSource;
  left: RawFootPoint | null;
  right: RawFootPoint | null;
  inferenceLatencyMs: number;
  modelStatus: 'ready' | 'mock' | 'error';
}
