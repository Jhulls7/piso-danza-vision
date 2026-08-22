import { COLORS, GRID_SIZE } from '../core/constants';
import type { FootCell, RenderModel, ScoreStats } from '../core/types';
import { cellCenter, clamp, easeInOutCubic } from '../utils/math';
import { ParticlePool } from './ParticlePool';

interface Ripple {
  x: number;
  y: number;
  age: number;
  color: string;
}

const emptyStats = (): ScoreStats => ({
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

export class FloorRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D;
  private readonly particles = new ParticlePool();
  private readonly ripples: Ripple[] = [];
  private model: RenderModel = {
    timestamp: 0,
    targetCell: null,
    nextCell: null,
    targetProgress: 0,
    left: null,
    right: null,
    tracking: 'lost',
    feedback: null,
    stats: emptyStats(),
    reducedMotion: false,
    active: false,
  };
  private frameRequest = 0;
  private previousFrameAt = 0;
  private previousFeedbackAt = -1;
  private width = 960;
  private height = 720;
  private dpr = 1;

  public constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D no disponible');
    this.context = context;
    this.resize = this.resize.bind(this);
    window.addEventListener('resize', this.resize, { passive: true });
    this.resize();
  }

  public start(): void {
    if (this.frameRequest) return;
    this.frameRequest = requestAnimationFrame(this.renderFrame);
  }

  public stop(): void {
    if (this.frameRequest) cancelAnimationFrame(this.frameRequest);
    this.frameRequest = 0;
    window.removeEventListener('resize', this.resize);
  }

  public setModel(model: RenderModel): void {
    this.model = model;
    const feedback = model.feedback;
    if (feedback && feedback.atMs !== this.previousFeedbackAt) {
      this.previousFeedbackAt = feedback.atMs;
      const cell = feedback.cell ?? model.targetCell;
      if (cell) {
        const center = cellCenter(cell);
        const color = feedback.outcome === 'miss' ? COLORS.red : feedback.outcome === 'late' ? COLORS.amber : COLORS.cyan;
        this.ripples.push({ x: center.x, y: center.y, age: 0, color });
        if (feedback.outcome !== 'miss') this.particles.emit(center.x, center.y, color, model.reducedMotion ? 5 : 18, model.reducedMotion ? 0.06 : 0.2);
      }
    }
  }

  private readonly renderFrame = (timestamp: number): void => {
    const deltaSeconds = this.previousFrameAt > 0 ? clamp((timestamp - this.previousFrameAt) / 1000, 0, 0.05) : 0.016;
    this.previousFrameAt = timestamp;
    this.update(deltaSeconds);
    this.draw(timestamp);
    this.frameRequest = requestAnimationFrame(this.renderFrame);
  };

  private update(deltaSeconds: number): void {
    this.particles.update(deltaSeconds, this.model.reducedMotion);
    for (let index = this.ripples.length - 1; index >= 0; index -= 1) {
      const ripple = this.ripples[index];
      if (!ripple) continue;
      ripple.age += deltaSeconds;
      if (ripple.age > 0.9) this.ripples.splice(index, 1);
    }
  }

  private draw(timestamp: number): void {
    const context = this.context;
    context.clearRect(0, 0, this.width, this.height);
    this.drawAmbient(context, timestamp);
    this.drawGrid(context, timestamp);
    this.drawRipples(context);
    this.drawFeet(context);
    this.particles.draw(context, this.width, this.height);
    if (this.model.tracking !== 'good') this.drawTrackingNotice(context);
  }

  private drawAmbient(context: CanvasRenderingContext2D, timestamp: number): void {
    const gradient = context.createRadialGradient(this.width * 0.52, this.height * 0.42, 0, this.width * 0.52, this.height * 0.42, this.width * 0.8);
    gradient.addColorStop(0, 'rgba(40, 31, 96, 0.38)');
    gradient.addColorStop(0.48, 'rgba(9, 36, 58, 0.28)');
    gradient.addColorStop(1, 'rgba(4, 7, 19, 0.88)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, this.width, this.height);
    context.globalAlpha = 0.16;
    context.strokeStyle = COLORS.cyan;
    context.lineWidth = 1;
    for (let line = 0; line < 11; line += 1) {
      const offset = ((timestamp * 0.00002 + line / 11) % 1) * this.width;
      context.beginPath();
      context.moveTo(offset, 0);
      context.lineTo(offset - this.height * 0.26, this.height);
      context.stroke();
    }
    context.globalAlpha = 1;
  }

  private drawGrid(context: CanvasRenderingContext2D, timestamp: number): void {
    const padding = Math.min(this.width, this.height) * 0.09;
    const gridWidth = this.width - padding * 2;
    const gridHeight = this.height - padding * 2;
    const cellWidth = gridWidth / GRID_SIZE;
    const cellHeight = gridHeight / GRID_SIZE;
    const target = this.model.targetCell;
    const next = this.model.nextCell;
    const pulse = this.model.reducedMotion ? 0.62 : 0.52 + Math.sin(timestamp * 0.006) * 0.16;

    for (let row = 0; row < GRID_SIZE; row += 1) {
      for (let column = 0; column < GRID_SIZE; column += 1) {
        const cell: FootCell = { row, column, index: row * GRID_SIZE + column };
        const x = padding + column * cellWidth + 6;
        const y = padding + row * cellHeight + 6;
        const width = cellWidth - 12;
        const height = cellHeight - 12;
        const isTarget = target?.index === cell.index;
        const isNext = next?.index === cell.index;
        context.save();
        context.beginPath();
        context.roundRect(x, y, width, height, Math.min(20, width * 0.11));
        context.fillStyle = isTarget
          ? `rgba(78, 239, 255, ${0.12 + pulse * 0.1})`
          : isNext
            ? 'rgba(255, 79, 216, 0.055)'
            : 'rgba(16, 23, 46, 0.74)';
        context.fill();
        context.strokeStyle = isTarget ? `rgba(99, 245, 255, ${0.56 + pulse * 0.25})` : isNext ? 'rgba(255, 79, 216, 0.48)' : COLORS.grid;
        context.lineWidth = isTarget ? 2.5 : 1;
        if (isNext && !isTarget) context.setLineDash([7, 8]);
        context.stroke();
        context.setLineDash([]);
        if (isTarget) {
          context.shadowColor = COLORS.cyan;
          context.shadowBlur = 22 + pulse * 18;
          context.strokeStyle = `rgba(99, 245, 255, ${0.25 + pulse * 0.22})`;
          context.lineWidth = 7;
          context.stroke();
        }
        context.restore();
      }
    }

    context.strokeStyle = 'rgba(99, 245, 255, 0.32)';
    context.lineWidth = 1;
    context.setLineDash([3, 10]);
    context.strokeRect(padding - 3, padding - 3, gridWidth + 6, gridHeight + 6);
    context.setLineDash([]);
  }

  private drawRipples(context: CanvasRenderingContext2D): void {
    for (const ripple of this.ripples) {
      const progress = clamp(ripple.age / 0.9, 0, 1);
      const centerX = this.gridX(ripple.x);
      const centerY = this.gridY(ripple.y);
      context.save();
      context.globalAlpha = 1 - easeInOutCubic(progress);
      context.strokeStyle = ripple.color;
      context.shadowColor = ripple.color;
      context.shadowBlur = 12;
      context.lineWidth = 3 - progress * 1.5;
      context.beginPath();
      context.arc(centerX, centerY, 12 + progress * Math.min(this.width, this.height) * 0.12, 0, Math.PI * 2);
      context.stroke();
      context.restore();
    }
  }

  private drawFeet(context: CanvasRenderingContext2D): void {
    this.drawFoot(context, this.model.left, COLORS.cyan, 'L');
    this.drawFoot(context, this.model.right, COLORS.magenta, 'R');
  }

  private drawFoot(context: CanvasRenderingContext2D, foot: RenderModel['left'], color: string, label: string): void {
    if (!foot?.floor || !foot.visible) return;
    const x = this.gridX(foot.floor.x);
    const y = this.gridY(foot.floor.y);
    const radius = Math.min(this.width, this.height) * 0.032;
    context.save();
    context.globalAlpha = clamp(0.42 + foot.confidence * 0.58, 0, 1);
    context.fillStyle = color;
    context.shadowColor = color;
    context.shadowBlur = 18;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 0.95;
    context.fillStyle = COLORS.ink;
    context.font = `700 ${Math.max(11, radius * 0.8)}px ui-monospace, monospace`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(label, x, y + 1);
    context.restore();
  }

  private drawTrackingNotice(context: CanvasRenderingContext2D): void {
    const label = this.model.tracking === 'lost' ? 'BUSCANDO PIES' : 'TRACKING PARCIAL';
    context.save();
    context.fillStyle = this.model.tracking === 'lost' ? 'rgba(255, 100, 140, 0.14)' : 'rgba(255, 199, 107, 0.13)';
    context.strokeStyle = this.model.tracking === 'lost' ? 'rgba(255, 100, 140, 0.56)' : 'rgba(255, 199, 107, 0.54)';
    context.lineWidth = 1;
    context.roundRect(18, 18, 172, 34, 17);
    context.fill();
    context.stroke();
    context.fillStyle = COLORS.white;
    context.font = '700 11px ui-monospace, monospace';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(label, 104, 35);
    context.restore();
  }

  private gridX(value: number): number {
    const padding = Math.min(this.width, this.height) * 0.09;
    return padding + clamp(value, 0, 1) * (this.width - padding * 2);
  }

  private gridY(value: number): number {
    const padding = Math.min(this.width, this.height) * 0.09;
    return padding + clamp(value, 0, 1) * (this.height - padding * 2);
  }

  private resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(320, rect.width || 960);
    this.height = Math.max(320, rect.height || 720);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.context.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }
}
