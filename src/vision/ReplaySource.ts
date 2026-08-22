import type { StepSequence } from '../core/types';
import { cellCenter } from '../utils/math';
import type { RawFootFrame, RawFootPoint } from './types';

const pointForCell = (cell: StepSequence['notes'][number]['cell'], phase: number) => {
  const center = cellCenter(cell);
  return {
    x: center.x + Math.sin(phase * Math.PI * 2) * 0.025,
    y: center.y + Math.cos(phase * Math.PI * 2) * 0.018,
  };
};

export class ReplaySource {
  public sample(elapsedMs: number, sequence: StepSequence): RawFootFrame {
    const beatMs = 60000 / sequence.bpm;
    const beatPosition = Math.max(0, elapsedMs) / beatMs;
    const beatIndex = Math.floor(beatPosition);
    const phase = beatPosition - beatIndex;
    const currentIndex = beatIndex % sequence.notes.length;
    const previousIndex = (currentIndex - 1 + sequence.notes.length) % sequence.notes.length;
    const currentNote = sequence.notes[currentIndex];
    const activeNote = currentNote ?? sequence.notes[previousIndex];
    const leftIsActive = beatIndex % 2 === 0;
    const leftPreviousIndex = leftIsActive ? (currentIndex - 2 + sequence.notes.length) % sequence.notes.length : previousIndex;
    const rightPreviousIndex = leftIsActive ? previousIndex : (currentIndex - 2 + sequence.notes.length) % sequence.notes.length;
    const leftIndex = leftIsActive && phase >= 0.34 ? currentIndex : leftPreviousIndex;
    const rightIndex = !leftIsActive && phase >= 0.34 ? currentIndex : rightPreviousIndex;
    const leftNote = sequence.notes[leftIndex] ?? activeNote;
    const rightNote = sequence.notes[rightIndex] ?? activeNote;
    const leftPoint: RawFootPoint = {
      id: 'left',
      point: pointForCell(leftNote.cell, phase),
      confidence: 0.98,
    };
    const rightPoint: RawFootPoint = {
      id: 'right',
      point: pointForCell(rightNote.cell, phase + 0.25),
      confidence: 0.97,
    };

    return {
      timestamp: elapsedMs,
      source: 'replay',
      left: leftPoint,
      right: rightPoint,
      inferenceLatencyMs: 1.2,
      modelStatus: 'mock',
    };
  }
}
