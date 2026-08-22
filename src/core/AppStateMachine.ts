import type { AppState } from './types';

const TRANSITIONS: Record<AppState, readonly AppState[]> = {
  loading: ['cameraPermission', 'error'],
  cameraPermission: ['calibrating', 'ready', 'error', 'loading'],
  calibrating: ['ready', 'cameraPermission', 'error'],
  ready: ['active', 'calibrating', 'cameraPermission', 'results', 'error'],
  active: ['paused', 'results', 'degradedTracking', 'ready', 'calibrating', 'error'],
  paused: ['active', 'ready', 'results', 'calibrating', 'error'],
  degradedTracking: ['active', 'paused', 'ready', 'calibrating', 'error'],
  error: ['cameraPermission', 'ready', 'calibrating', 'loading'],
  results: ['ready', 'active', 'calibrating'],
};

export type StateChangeListener = (next: AppState, previous: AppState) => void;

export class AppStateMachine {
  private state: AppState = 'loading';
  private readonly listeners = new Set<StateChangeListener>();

  public get(): AppState {
    return this.state;
  }

  public canTransitionTo(next: AppState): boolean {
    return next === this.state || TRANSITIONS[this.state].includes(next);
  }

  public transition(next: AppState): void {
    if (next === this.state) return;
    if (!this.canTransitionTo(next)) {
      throw new Error(`Invalid state transition: ${this.state} -> ${next}`);
    }
    const previous = this.state;
    this.state = next;
    for (const listener of this.listeners) listener(next, previous);
  }

  public subscribe(listener: StateChangeListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
