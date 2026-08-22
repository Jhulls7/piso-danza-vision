import { describe, expect, it } from 'vitest';
import { LatencyOffset } from '../src/domain/LatencyOffset';

describe('LatencyOffset', () => {
  it('clamps user offsets and applies them consistently', () => {
    const offset = new LatencyOffset();
    offset.set(999);
    expect(offset.get()).toBe(400);
    expect(offset.adjust(1000)).toBe(1400);
    offset.set(-999);
    expect(offset.get()).toBe(-400);
  });
});
