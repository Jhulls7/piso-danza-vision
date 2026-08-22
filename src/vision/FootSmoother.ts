import type { FootId, Point } from '../core/types';
import { clamp, distance, lerpPoint } from '../utils/math';

interface SmootherState {
  point: Point;
  timestamp: number;
}

export class FootSmoother {
  private readonly states: Record<FootId, SmootherState | null> = { left: null, right: null };
  private readonly maxSpeed: number;

  public constructor(maxSpeed = 3.2) {
    this.maxSpeed = maxSpeed;
  }

  public update(id: FootId, point: Point, timestamp: number, smoothing: number): Point {
    const previous = this.states[id];
    if (!previous || timestamp <= previous.timestamp || timestamp - previous.timestamp > 650) {
      this.states[id] = { point: { ...point }, timestamp };
      return { ...point };
    }

    const deltaSeconds = clamp((timestamp - previous.timestamp) / 1000, 0.001, 0.2);
    const maxDistance = this.maxSpeed * deltaSeconds;
    const movement = distance(previous.point, point);
    let limited = point;
    if (movement > maxDistance) {
      const ratio = maxDistance / movement;
      limited = lerpPoint(previous.point, point, ratio);
    }

    const next = lerpPoint(previous.point, limited, 1 - clamp(smoothing, 0.02, 0.9));
    this.states[id] = { point: { ...next }, timestamp };
    return next;
  }

  public clear(id?: FootId): void {
    if (id) {
      this.states[id] = null;
      return;
    }
    this.states.left = null;
    this.states.right = null;
  }

  public get(id: FootId): Point | null {
    const state = this.states[id];
    return state ? { ...state.point } : null;
  }
}
