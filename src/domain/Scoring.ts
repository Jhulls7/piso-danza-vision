import { APP_CONFIG, DIFFICULTY_CONFIG } from '../core/constants';
import type { Difficulty, FootCell, ScoreStats, StepFeedback, StepNote, StepOutcome } from '../core/types';
import { sameCell } from '../utils/math';

export interface ScoringOptions {
  difficulty: Difficulty;
  latencyOffsetMs: number;
}

export const initialScoreStats = (): ScoreStats => ({
  score: 0,
  hits: 0,
  early: 0,
  late: 0,
  misses: 0,
  judged: 0,
  combo: 0,
  maxCombo: 0,
  multiplier: 1,
  accuracy: 0,
});

const outcomeLabel = (outcome: StepOutcome): string => {
  if (outcome === 'hit') return 'PERFECT STEP';
  if (outcome === 'early') return 'EARLY';
  if (outcome === 'late') return 'LATE';
  return 'MISS';
};

export class ScoreEngine {
  private stats = initialScoreStats();

  public getStats(): ScoreStats {
    return { ...this.stats };
  }

  public evaluate(note: StepNote, actualCell: FootCell | null, atMs: number, options: ScoringOptions): StepFeedback {
    const config = DIFFICULTY_CONFIG[options.difficulty];
    const deltaMs = atMs + options.latencyOffsetMs - note.startMs;
    let outcome: StepOutcome = 'miss';

    if (sameCell(note.cell, actualCell)) {
      if (Math.abs(deltaMs) <= config.hitWindowMs) outcome = 'hit';
      else if (deltaMs < 0 && Math.abs(deltaMs) <= config.earlyWindowMs) outcome = 'early';
      else if (deltaMs > 0 && deltaMs <= config.lateWindowMs) outcome = 'late';
    }

    const scoreDelta = this.applyOutcome(outcome, config.multiplier);
    return {
      outcome,
      label: outcomeLabel(outcome),
      cell: actualCell,
      deltaMs,
      scoreDelta,
      atMs,
    };
  }

  public registerTimeout(atMs: number): StepFeedback {
    const scoreDelta = this.applyOutcome('miss', 1);
    return {
      outcome: 'miss',
      label: outcomeLabel('miss'),
      cell: null,
      deltaMs: APP_CONFIG.lateWindowMs,
      scoreDelta,
      atMs,
    };
  }

  public reset(): void {
    this.stats = initialScoreStats();
  }

  private applyOutcome(outcome: StepOutcome, difficultyMultiplier: number): number {
    this.stats.judged += 1;
    if (outcome === 'miss') {
      this.stats.misses += 1;
      this.stats.combo = 0;
    } else {
      if (outcome === 'hit') this.stats.hits += 1;
      if (outcome === 'early') this.stats.early += 1;
      if (outcome === 'late') this.stats.late += 1;
      this.stats.combo += 1;
      this.stats.maxCombo = Math.max(this.stats.maxCombo, this.stats.combo);
      this.stats.multiplier = Math.min(4, 1 + Math.floor(this.stats.combo / 4) * 0.25);
    }
    const weightedHits = this.stats.hits + (this.stats.early + this.stats.late) * 0.7;
    this.stats.accuracy = this.stats.judged > 0 ? weightedHits / this.stats.judged : 0;
    const baseScore = outcome === 'hit' ? 100 : outcome === 'early' || outcome === 'late' ? 65 : 0;
    const comboBonus = outcome === 'miss' ? 1 : this.stats.multiplier;
    const score = Math.round(baseScore * comboBonus * difficultyMultiplier);
    this.stats.score += score;
    return score;
  }
}
