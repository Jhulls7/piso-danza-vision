import { APP_CONFIG } from '../core/constants';
import type { CalibrationCorners, CalibrationData, Point } from '../core/types';
import { applyHomography, clampPoint, isFinitePoint, polygonArea, solveHomography, type HomographyMatrix } from '../utils/geometry';

const TARGET_CORNERS: readonly Point[] = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
];

const cornersToArray = (corners: CalibrationCorners): Point[] => [
  corners.topLeft,
  corners.topRight,
  corners.bottomRight,
  corners.bottomLeft,
];

export class HomographyCalibration {
  private corners: CalibrationCorners | null = null;
  private matrix: HomographyMatrix | null = null;

  public setCorners(corners: CalibrationCorners): void {
    const points = cornersToArray(corners);
    if (points.some((point) => !isFinitePoint(point)) || polygonArea(points) < APP_CONFIG.calibrationMinArea) {
      throw new Error('Las cuatro esquinas deben formar un área visible y no degenerada');
    }
    this.corners = {
      topLeft: { ...corners.topLeft },
      topRight: { ...corners.topRight },
      bottomRight: { ...corners.bottomRight },
      bottomLeft: { ...corners.bottomLeft },
    };
    this.matrix = solveHomography(points, TARGET_CORNERS);
  }

  public reset(): void {
    this.corners = null;
    this.matrix = null;
  }

  public isReady(): boolean {
    return this.matrix !== null && this.corners !== null;
  }

  public map(point: Point): Point | null {
    if (!this.matrix || !isFinitePoint(point)) return null;
    const mapped = applyHomography(this.matrix, point);
    return Number.isFinite(mapped.x) && Number.isFinite(mapped.y) ? clampPoint(mapped) : null;
  }

  public getCorners(): CalibrationCorners | null {
    if (!this.corners) return null;
    return {
      topLeft: { ...this.corners.topLeft },
      topRight: { ...this.corners.topRight },
      bottomRight: { ...this.corners.bottomRight },
      bottomLeft: { ...this.corners.bottomLeft },
    };
  }

  public serialize(): CalibrationData | null {
    if (!this.matrix || !this.corners) return null;
    return {
      corners: this.getCorners() as CalibrationCorners,
      matrix: [...this.matrix],
      updatedAt: new Date().toISOString(),
    };
  }

  public hydrate(data: unknown): boolean {
    if (!data || typeof data !== 'object') return false;
    const candidate = data as Partial<CalibrationData>;
    if (!candidate.corners || !Array.isArray(candidate.matrix) || candidate.matrix.length !== 9) return false;
    if (candidate.matrix.some((value) => typeof value !== 'number' || !Number.isFinite(value))) return false;
    try {
      this.setCorners(candidate.corners);
      return true;
    } catch {
      return false;
    }
  }
}
