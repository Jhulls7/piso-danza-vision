import { DEFAULT_SETTINGS, STORAGE_KEYS } from './constants';
import type { Settings } from './types';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const mergeSettings = (value: unknown): Settings => {
  if (!isRecord(value)) return { ...DEFAULT_SETTINGS };
  return {
    ...DEFAULT_SETTINGS,
    ...value,
    difficulty: value.difficulty === 'chill' || value.difficulty === 'flow' || value.difficulty === 'pulse'
      ? value.difficulty
      : DEFAULT_SETTINGS.difficulty,
    sensitivity: typeof value.sensitivity === 'number' ? value.sensitivity : DEFAULT_SETTINGS.sensitivity,
    mirror: typeof value.mirror === 'boolean' ? value.mirror : DEFAULT_SETTINGS.mirror,
    orientation: value.orientation === 90 || value.orientation === 180 || value.orientation === 270 ? value.orientation : 0,
    deadZone: typeof value.deadZone === 'number' ? value.deadZone : DEFAULT_SETTINGS.deadZone,
    cameraResolution: value.cameraResolution === '480p' ? '480p' : '720p',
    minConfidence: typeof value.minConfidence === 'number' ? value.minConfidence : DEFAULT_SETTINGS.minConfidence,
    smoothing: typeof value.smoothing === 'number' ? value.smoothing : DEFAULT_SETTINGS.smoothing,
    volume: typeof value.volume === 'number' ? value.volume : DEFAULT_SETTINGS.volume,
    latencyOffsetMs: typeof value.latencyOffsetMs === 'number' ? value.latencyOffsetMs : DEFAULT_SETTINGS.latencyOffsetMs,
    reducedMotion: typeof value.reducedMotion === 'boolean' ? value.reducedMotion : DEFAULT_SETTINGS.reducedMotion,
    showDiagnostics: typeof value.showDiagnostics === 'boolean' ? value.showDiagnostics : DEFAULT_SETTINGS.showDiagnostics,
  };
};

export class SettingsStore {
  private current: Settings;

  public constructor() {
    this.current = this.load();
  }

  public get(): Settings {
    return { ...this.current };
  }

  public update(patch: Partial<Settings>): Settings {
    this.current = mergeSettings({ ...this.current, ...patch });
    this.persist();
    return this.get();
  }

  public reset(): Settings {
    this.current = { ...DEFAULT_SETTINGS };
    this.persist();
    return this.get();
  }

  private load(): Settings {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.settings);
      return raw ? mergeSettings(JSON.parse(raw) as unknown) : { ...DEFAULT_SETTINGS };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  private persist(): void {
    try {
      window.localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(this.current));
    } catch {
      // Private browsing or blocked storage should not prevent the experience.
    }
  }
}
