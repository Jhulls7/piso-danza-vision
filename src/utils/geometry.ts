import type { Point } from '../core/types';
import { clamp } from './math';

export type HomographyMatrix = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

const solveLinearSystem = (input: readonly (readonly number[])[], values: readonly number[]): number[] => {
  const size = values.length;
  const matrix = input.map((row, rowIndex) => [...row, values[rowIndex] ?? 0]);

  for (let column = 0; column < size; column += 1) {
    let pivot = column;
    for (let row = column + 1; row < size; row += 1) {
      if (Math.abs(matrix[row][column] ?? 0) > Math.abs(matrix[pivot][column] ?? 0)) pivot = row;
    }

    const pivotValue = matrix[pivot][column] ?? 0;
    if (Math.abs(pivotValue) < 1e-9) throw new Error('Homography points are degenerate');

    [matrix[column], matrix[pivot]] = [matrix[pivot], matrix[column]];
    const row = matrix[column];
    for (let index = column; index <= size; index += 1) row[index] = (row[index] ?? 0) / pivotValue;

    for (let other = 0; other < size; other += 1) {
      if (other === column) continue;
      const factor = matrix[other][column] ?? 0;
      if (Math.abs(factor) < 1e-12) continue;
      for (let index = column; index <= size; index += 1) {
        matrix[other][index] = (matrix[other][index] ?? 0) - factor * (row[index] ?? 0);
      }
    }
  }

  return matrix.map((row) => row[size] ?? 0);
};

export const solveHomography = (
  source: readonly Point[],
  target: readonly Point[],
): HomographyMatrix => {
  if (source.length !== 4 || target.length !== 4) {
    throw new Error('A homography requires exactly four source and target points');
  }

  const matrix: number[][] = [];
  const values: number[] = [];
  for (let index = 0; index < 4; index += 1) {
    const from = source[index];
    const to = target[index];
    if (!from || !to) throw new Error('Missing homography point');
    matrix.push([from.x, from.y, 1, 0, 0, 0, -to.x * from.x, -to.x * from.y]);
    values.push(to.x);
    matrix.push([0, 0, 0, from.x, from.y, 1, -to.y * from.x, -to.y * from.y]);
    values.push(to.y);
  }

  const solved = solveLinearSystem(matrix, values);
  return [
    solved[0] ?? 0,
    solved[1] ?? 0,
    solved[2] ?? 0,
    solved[3] ?? 0,
    solved[4] ?? 0,
    solved[5] ?? 0,
    solved[6] ?? 0,
    solved[7] ?? 0,
    1,
  ];
};

export const applyHomography = (matrix: HomographyMatrix, point: Point): Point => {
  const denominator = matrix[6] * point.x + matrix[7] * point.y + matrix[8];
  if (Math.abs(denominator) < 1e-9) return { x: Number.NaN, y: Number.NaN };
  return {
    x: (matrix[0] * point.x + matrix[1] * point.y + matrix[2]) / denominator,
    y: (matrix[3] * point.x + matrix[4] * point.y + matrix[5]) / denominator,
  };
};

export const polygonArea = (points: readonly Point[]): number => {
  let area = 0;
  for (let index = 0; index < points.length; index += 1) {
    const current = points[index];
    const next = points[(index + 1) % points.length];
    if (!current || !next) continue;
    area += current.x * next.y - next.x * current.y;
  }
  return Math.abs(area) / 2;
};

export const isFinitePoint = (point: Point): boolean =>
  Number.isFinite(point.x) && Number.isFinite(point.y) && point.x >= -0.1 && point.x <= 1.1 && point.y >= -0.1 && point.y <= 1.1;

export const clampPoint = (point: Point): Point => ({
  x: clamp(point.x, 0, 1),
  y: clamp(point.y, 0, 1),
});
