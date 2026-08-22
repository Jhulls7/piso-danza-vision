import { describe, expect, it } from 'vitest';
import { FootSmoother } from '../src/vision/FootSmoother';

describe('FootSmoother', () => {
  it('limits a sudden jump and converges toward a stable point', () => {
    const smoother = new FootSmoother(1);
    smoother.update('left', { x: 0.2, y: 0.2 }, 0, 0.2);
    const limited = smoother.update('left', { x: 0.9, y: 0.9 }, 100, 0.2);
    expect(limited.x).toBeLessThan(0.4);
    expect(limited.y).toBeLessThan(0.4);
    const settled = smoother.update('left', { x: 0.9, y: 0.9 }, 600, 0.2);
    expect(settled.x).toBeGreaterThan(limited.x);
    expect(settled.y).toBeGreaterThan(limited.y);
  });

  it('resets after a long tracking gap', () => {
    const smoother = new FootSmoother();
    smoother.update('right', { x: 0.2, y: 0.2 }, 0, 0.2);
    const point = smoother.update('right', { x: 0.8, y: 0.8 }, 1000, 0.2);
    expect(point).toEqual({ x: 0.8, y: 0.8 });
  });
});
