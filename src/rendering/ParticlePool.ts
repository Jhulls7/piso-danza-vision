import { clamp } from '../utils/math';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

export class ParticlePool {
  private readonly particles: Particle[];

  public constructor(size = 180) {
    this.particles = Array.from({ length: size }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 0,
      life: 0,
      maxLife: 0,
      color: '#ffffff',
    }));
  }

  public emit(x: number, y: number, color: string, count: number, energy = 0.18): void {
    let emitted = 0;
    for (const particle of this.particles) {
      if (particle.active) continue;
      const angle = (emitted / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.35;
      const speed = energy * (0.5 + Math.random() * 0.8);
      particle.active = true;
      particle.x = x;
      particle.y = y;
      particle.vx = Math.cos(angle) * speed;
      particle.vy = Math.sin(angle) * speed;
      particle.size = 1.5 + Math.random() * 3;
      particle.life = 0;
      particle.maxLife = 0.42 + Math.random() * 0.35;
      particle.color = color;
      emitted += 1;
      if (emitted >= count) break;
    }
  }

  public update(deltaSeconds: number, reducedMotion: boolean): void {
    for (const particle of this.particles) {
      if (!particle.active) continue;
      particle.life += deltaSeconds;
      if (particle.life >= particle.maxLife) {
        particle.active = false;
        continue;
      }
      if (!reducedMotion) {
        particle.x += particle.vx * deltaSeconds;
        particle.y += particle.vy * deltaSeconds;
        particle.vy += 0.12 * deltaSeconds;
      }
    }
  }

  public draw(context: CanvasRenderingContext2D, width: number, height: number): void {
    for (const particle of this.particles) {
      if (!particle.active) continue;
      const opacity = 1 - clamp(particle.life / particle.maxLife, 0, 1);
      context.globalAlpha = opacity;
      context.fillStyle = particle.color;
      context.shadowColor = particle.color;
      context.shadowBlur = 10;
      context.beginPath();
      context.arc(particle.x * width, particle.y * height, particle.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    context.shadowBlur = 0;
  }
}
