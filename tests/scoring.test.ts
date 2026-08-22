import { describe, expect, it } from 'vitest';
import type { FootObservation, StepNote } from '../src/core/types';
import { GameSession } from '../src/domain/GameSession';
import { ScoreEngine } from '../src/domain/Scoring';

const note: StepNote = {
  id: 'test-1',
  index: 0,
  cell: { row: 1, column: 2, index: 6 },
  startMs: 1000,
  durationMs: 1000,
  accent: false,
};

describe('scoring rules', () => {
  it('classifies hit, early, late and wrong-cell miss deterministically', () => {
    const engine = new ScoreEngine();
    expect(engine.evaluate(note, note.cell, 1000, { difficulty: 'flow', latencyOffsetMs: 0 }).outcome).toBe('hit');
    expect(engine.evaluate(note, note.cell, 700, { difficulty: 'flow', latencyOffsetMs: 0 }).outcome).toBe('early');
    expect(engine.evaluate(note, note.cell, 1300, { difficulty: 'flow', latencyOffsetMs: 0 }).outcome).toBe('late');
    expect(engine.evaluate(note, { row: 0, column: 0, index: 0 }, 1000, { difficulty: 'flow', latencyOffsetMs: 0 }).outcome).toBe('miss');
    expect(engine.getStats().judged).toBe(4);
    expect(engine.getStats().misses).toBe(1);
  });
});

const foot = (index: number, timestamp: number): FootObservation => ({
  id: 'left',
  camera: { x: 0.25, y: 0.25 },
  floor: { x: 0.25, y: 0.25 },
  cell: { row: Math.floor(index / 4), column: index % 4, index },
  confidence: 0.98,
  visible: true,
  timestamp,
});

describe('GameSession', () => {
  it('scores the same replay the same way on every run', () => {
    const sequence = {
      id: 'fixture',
      title: 'Fixture',
      artist: 'Test',
      bpm: 60,
      notes: [
        { ...note, startMs: 0, cell: { row: 0, column: 0, index: 0 } },
        { ...note, index: 1, startMs: 1000, cell: { row: 0, column: 1, index: 1 } },
      ],
      durationMs: 1800,
    } as const;
    const run = (): number => {
      const session = new GameSession(sequence, 'song', 'flow', 0);
      session.start(0);
      session.tick(0, [foot(0, 0)]);
      session.tick(1000, [foot(1, 1000)]);
      return session.tick(1801, [foot(1, 1801)]).stats.score;
    };
    expect(run()).toBe(run());
    expect(run()).toBeGreaterThan(0);
  });
});
