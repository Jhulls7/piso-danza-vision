export type SoundKind = 'metronome' | 'countdown' | 'hit' | 'miss' | 'combo' | 'result';

export class BeatScheduler {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private timer: number | null = null;
  private beatIntervalMs = 500;
  private nextBeatAt = 0;
  private volume = 0.48;
  private running = false;

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.master && this.context) this.master.gain.setTargetAtTime(this.volume * 0.16, this.context.currentTime, 0.025);
  }

  public async unlock(): Promise<void> {
    if (!this.context) {
      const AudioContextConstructor = window.AudioContext;
      this.context = new AudioContextConstructor();
      this.master = this.context.createGain();
      this.master.gain.value = this.volume * 0.16;
      this.master.connect(this.context.destination);
    }
    if (this.context.state === 'suspended') await this.context.resume();
  }

  public start(bpm: number): void {
    this.stop();
    this.beatIntervalMs = 60000 / Math.max(40, bpm);
    this.nextBeatAt = performance.now() + 120;
    this.running = true;
    this.scheduleNextBeat();
  }

  public stop(): void {
    this.running = false;
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = null;
  }

  public play(kind: SoundKind): void {
    if (!this.context || !this.master || this.context.state !== 'running') return;
    const now = this.context.currentTime;
    const settings: Record<SoundKind, { frequency: number; duration: number; type: OscillatorType; gain: number }> = {
      metronome: { frequency: 880, duration: 0.045, type: 'square', gain: 0.7 },
      countdown: { frequency: 520, duration: 0.11, type: 'sine', gain: 0.9 },
      hit: { frequency: 740, duration: 0.13, type: 'triangle', gain: 0.95 },
      miss: { frequency: 145, duration: 0.18, type: 'sawtooth', gain: 0.65 },
      combo: { frequency: 1040, duration: 0.16, type: 'triangle', gain: 1 },
      result: { frequency: 660, duration: 0.28, type: 'sine', gain: 0.9 },
    };
    const sound = settings[kind];
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = sound.type;
    oscillator.frequency.setValueAtTime(sound.frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(60, sound.frequency * 0.72), now + sound.duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, sound.gain * this.volume * 0.18), now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + sound.duration);
    oscillator.connect(gain);
    gain.connect(this.master);
    oscillator.start(now);
    oscillator.stop(now + sound.duration + 0.02);
  }

  public dispose(): void {
    this.stop();
    if (this.context) void this.context.close();
    this.context = null;
    this.master = null;
  }

  private scheduleNextBeat(): void {
    if (!this.running) return;
    const delay = Math.max(0, this.nextBeatAt - performance.now());
    this.timer = window.setTimeout(() => {
      if (!this.running) return;
      this.play('metronome');
      this.nextBeatAt += this.beatIntervalMs;
      this.scheduleNextBeat();
    }, delay);
  }
}
