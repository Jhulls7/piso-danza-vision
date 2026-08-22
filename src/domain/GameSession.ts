import { APP_CONFIG, DIFFICULTY_CONFIG } from '../core/constants';
import type { Difficulty, FootObservation, ScoreStats, SessionFrame, SessionMode, StepFeedback, StepSequence } from '../core/types';
import { sameCell } from '../utils/math';
import { LatencyOffset } from './LatencyOffset';
import { ScoreEngine } from './Scoring';

export class GameSession {
  private readonly sequence: StepSequence;
  private readonly mode: SessionMode;
  private readonly difficulty: Difficulty;
  private readonly scoring = new ScoreEngine();
  private readonly latencyOffset: LatencyOffset;
  private readonly judged: boolean[];
  private lastCells: Record<'left' | 'right', number | null> = { left: null, right: null };
  private startedAt = -1;
  private pausedAt: number | null = null;
  private pausedDuration = 0;
  private lastFeedback: StepFeedback | null = null;
  private finished = false;

  public constructor(sequence: StepSequence, mode: SessionMode, difficulty: Difficulty, latencyOffsetMs: number) {
    this.sequence = sequence;
    this.mode = mode;
    this.difficulty = difficulty;
    this.latencyOffset = new LatencyOffset(latencyOffsetMs);
    this.judged = new Array<boolean>(sequence.notes.length).fill(false);
  }

  public start(timestamp: number): void {
    this.startedAt = timestamp;
    this.pausedAt = null;
    this.pausedDuration = 0;
    this.finished = false;
    this.lastFeedback = null;
    this.lastCells = { left: null, right: null };
    this.judged.fill(false);
    this.scoring.reset();
  }

  public pause(timestamp: number): void {
    if (this.pausedAt === null && !this.finished) this.pausedAt = timestamp;
  }

  public resume(timestamp: number): void {
    if (this.pausedAt !== null) {
      this.pausedDuration += timestamp - this.pausedAt;
      this.pausedAt = null;
    }
  }

  public isPaused(): boolean {
    return this.pausedAt !== null;
  }

  public tick(timestamp: number, feet: readonly (FootObservation | null)[]): SessionFrame {
    const elapsedMs = this.getElapsed(timestamp);
    if (this.mode !== 'free' && !this.isPaused() && !this.finished) {
      this.judgeExpiredNotes(elapsedMs);
      this.judgeNewSteps(elapsedMs, feet);
    }
    if (elapsedMs >= this.sequence.durationMs && !this.isPaused()) this.finished = true;
    return this.frame(elapsedMs);
  }

  public frameAt(timestamp: number): SessionFrame {
    return this.frame(this.getElapsed(timestamp));
  }

  public getStats(): ScoreStats {
    return this.scoring.getStats();
  }

  private getElapsed(timestamp: number): number {
    if (this.startedAt < 0) return 0;
    const pausedDuration = this.pausedAt === null ? this.pausedDuration : this.pausedDuration + (timestamp - this.pausedAt);
    return Math.max(0, timestamp - this.startedAt - pausedDuration);
  }

  private judgeExpiredNotes(elapsedMs: number): void {
    const config = DIFFICULTY_CONFIG[this.difficulty];
    for (let index = 0; index < this.sequence.notes.length; index += 1) {
      const note = this.sequence.notes[index];
      if (!note || this.judged[index]) continue;
      if (elapsedMs > note.startMs + config.lateWindowMs) {
        this.judged[index] = true;
        this.lastFeedback = this.scoring.registerTimeout(elapsedMs);
      } else {
        break;
      }
    }
  }

  private judgeNewSteps(elapsedMs: number, feet: readonly (FootObservation | null)[]): void {
    for (const foot of feet) {
      if (!foot || !foot.visible || !foot.cell) continue;
      const previousCell = this.lastCells[foot.id];
      this.lastCells[foot.id] = foot.cell.index;
      if (previousCell === null) continue;
      if (previousCell === foot.cell.index) continue;

      const nextIndex = this.findNextPendingNote(elapsedMs);
      if (nextIndex < 0) continue;
      const note = this.sequence.notes[nextIndex];
      if (!note) continue;
      if (!sameCell(note.cell, foot.cell)) continue;
      this.judged[nextIndex] = true;
      this.lastFeedback = this.scoring.evaluate(note, foot.cell, elapsedMs, {
        difficulty: this.difficulty,
        latencyOffsetMs: this.latencyOffset.get(),
      });
    }
  }

  private findNextPendingNote(elapsedMs: number): number {
    const config = DIFFICULTY_CONFIG[this.difficulty];
    for (let index = 0; index < this.sequence.notes.length; index += 1) {
      const note = this.sequence.notes[index];
      if (!note || this.judged[index]) continue;
      if (elapsedMs >= note.startMs - config.earlyWindowMs && elapsedMs <= note.startMs + config.lateWindowMs) return index;
      if (elapsedMs < note.startMs - config.earlyWindowMs) return -1;
    }
    return -1;
  }

  private frame(elapsedMs: number): SessionFrame {
    const leadTime = elapsedMs + APP_CONFIG.targetLeadMs;
    let currentNoteIndex = this.sequence.notes.findIndex((note) => note.startMs > elapsedMs);
    if (currentNoteIndex < 0) currentNoteIndex = this.sequence.notes.length - 1;
    const targetNoteIndex = this.sequence.notes.findIndex((note) => note.startMs >= leadTime);
    const targetIndex = targetNoteIndex < 0 ? this.sequence.notes.length - 1 : targetNoteIndex;
    const targetNote = this.sequence.notes[targetIndex] ?? null;
    const nextNote = this.sequence.notes[targetIndex + 1] ?? null;
    const feedback = this.lastFeedback && elapsedMs - this.lastFeedback.atMs < 900 ? this.lastFeedback : null;
    const progress = Math.min(1, elapsedMs / this.sequence.durationMs);
    return {
      elapsedMs,
      progress,
      currentNoteIndex,
      targetNoteIndex: targetIndex,
      targetCell: targetNote?.cell ?? null,
      nextCell: nextNote?.cell ?? null,
      bpm: this.sequence.bpm,
      stats: this.scoring.getStats(),
      feedback,
      finished: this.finished,
    };
  }
}
