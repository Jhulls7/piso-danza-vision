import type { FloorOrientation, FootCell, Point } from '../core/types';
import { GRID_SIZE } from '../core/constants';

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

export const lerp = (from: number, to: number, amount: number): number =>
  from + (to - from) * clamp(amount, 0, 1);

export const lerpPoint = (from: Point, to: Point, amount: number): Point => ({
  x: lerp(from.x, to.x, amount),
  y: lerp(from.y, to.y, amount),
});

export const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

export const averagePoints = (points: readonly Point[]): Point | null => {
  if (points.length === 0) return null;
  let x = 0;
  let y = 0;
  for (const point of points) {
    x += point.x;
    y += point.y;
  }
  return { x: x / points.length, y: y / points.length };
};

export const normalizePoint = (point: Point): Point => ({
  x: clamp(point.x, 0, 1),
  y: clamp(point.y, 0, 1),
});

export const mirrorPoint = (point: Point, mirror: boolean): Point =>
  mirror ? { x: 1 - point.x, y: point.y } : { x: point.x, y: point.y };

export const rotatePoint = (point: Point, orientation: FloorOrientation): Point => {
  if (orientation === 90) return { x: 1 - point.y, y: point.x };
  if (orientation === 180) return { x: 1 - point.x, y: 1 - point.y };
  if (orientation === 270) return { x: point.y, y: 1 - point.x };
  return { x: point.x, y: point.y };
};

export const cellFromFloorPoint = (point: Point | null, gridSize = GRID_SIZE): FootCell | null => {
  if (!point || point.x < 0 || point.x > 1 || point.y < 0 || point.y > 1) return null;
  const column = clamp(Math.floor(point.x * gridSize), 0, gridSize - 1);
  const row = clamp(Math.floor(point.y * gridSize), 0, gridSize - 1);
  return { row, column, index: row * gridSize + column };
};

export const cellCenter = (cell: FootCell, gridSize = GRID_SIZE): Point => ({
  x: (cell.column + 0.5) / gridSize,
  y: (cell.row + 0.5) / gridSize,
});

export const sameCell = (a: FootCell | null, b: FootCell | null): boolean =>
  a?.index === b?.index;

export const easeOutCubic = (amount: number): number => {
  const t = clamp(amount, 0, 1) - 1;
  return t * t * t + 1;
};

export const easeInOutCubic = (amount: number): number => {
  const t = clamp(amount, 0, 1);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};

export const formatPercent = (value: number): string => `${Math.round(clamp(value, 0, 1) * 100)}%`;

export const formatTime = (milliseconds: number): string => {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
};

export const normalizeAngle = (angle: number): number => {
  let normalized = angle;
  while (normalized > Math.PI) normalized -= Math.PI * 2;
  while (normalized < -Math.PI) normalized += Math.PI * 2;
  return normalized;
};
