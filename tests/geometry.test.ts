import { describe, expect, it } from 'vitest';
import { applyHomography, solveHomography } from '../src/utils/geometry';
import { HomographyCalibration } from '../src/vision/HomographyCalibration';
import { rotatePoint } from '../src/utils/math';

describe('homography calibration', () => {
  it('maps a unit square to itself', () => {
    const matrix = solveHomography(
      [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }],
      [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }],
    );
    expect(applyHomography(matrix, { x: 0.3, y: 0.7 })).toEqual({ x: 0.3, y: 0.7 });
  });

  it('maps a skewed camera quadrilateral to floor coordinates', () => {
    const calibration = new HomographyCalibration();
    calibration.setCorners({
      topLeft: { x: 0.12, y: 0.15 },
      topRight: { x: 0.88, y: 0.08 },
      bottomRight: { x: 0.94, y: 0.9 },
      bottomLeft: { x: 0.08, y: 0.84 },
    });
    expect(calibration.map({ x: 0.12, y: 0.15 })).toEqual({ x: 0, y: 0 });
    expect(calibration.map({ x: 0.94, y: 0.9 })).toEqual({ x: 1, y: 1 });
    const center = calibration.map({ x: 0.505, y: 0.492 });
    expect(center).not.toBeNull();
    expect(center?.x).toBeGreaterThan(0.35);
    expect(center?.x).toBeLessThan(0.65);
    expect(center?.y).toBeGreaterThan(0.35);
    expect(center?.y).toBeLessThan(0.65);
  });

  it('rotates normalized camera points in all supported orientations', () => {
    expect(rotatePoint({ x: 0.2, y: 0.3 }, 90)).toEqual({ x: 0.7, y: 0.2 });
    expect(rotatePoint({ x: 0.2, y: 0.3 }, 180)).toEqual({ x: 0.8, y: 0.7 });
    expect(rotatePoint({ x: 0.2, y: 0.3 }, 270)).toEqual({ x: 0.3, y: 0.8 });
  });
});
