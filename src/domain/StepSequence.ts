import { DIFFICULTY_CONFIG, GRID_SIZE } from '../core/constants';
import type { Difficulty, FootCell, StepNote, StepSequence as StepSequenceData } from '../core/types';

const PATTERN: readonly [number, number][] = [
  [1, 1], [1, 2], [2, 2], [2, 1],
  [0, 1], [0, 2], [1, 3], [2, 3],
  [3, 2], [3, 1], [2, 0], [1, 0],
  [0, 0], [1, 1], [2, 2], [3, 3],
  [3, 2], [2, 1], [1, 2], [0, 3],
  [0, 2], [1, 1], [2, 0], [3, 1],
  [3, 3], [2, 2], [1, 3], [0, 1],
  [1, 0], [2, 1], [3, 2], [2, 3],
];

export const cell = (row: number, column: number): FootCell => ({
  row,
  column,
  index: row * GRID_SIZE + column,
});

export const DEFAULT_PATTERN = PATTERN.map(([row, column]) => cell(row, column));

export const createSequence = (difficulty: Difficulty = 'flow'): StepSequenceData => {
  const bpm = DIFFICULTY_CONFIG[difficulty].bpm;
  const beatMs = 60000 / bpm;
  const notes: StepNote[] = DEFAULT_PATTERN.map((target, index) => ({
    id: `neon-flow-${index + 1}`,
    index,
    cell: { ...target },
    startMs: index * beatMs,
    durationMs: beatMs,
    accent: index % 4 === 0,
  }));

  return {
    id: `neon-flow-${difficulty}`,
    title: 'Neon Flow',
    artist: 'Open Floor Session',
    bpm,
    notes,
    durationMs: notes.length * beatMs + beatMs * 0.8,
  };
};

export const getNoteAt = (sequence: StepSequenceData, index: number): StepNote | null =>
  sequence.notes[index] ?? null;
