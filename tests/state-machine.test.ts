import { describe, expect, it } from 'vitest';
import { AppStateMachine } from '../src/core/AppStateMachine';

describe('AppStateMachine', () => {
  it('allows the normal camera-to-results path', () => {
    const machine = new AppStateMachine();
    machine.transition('cameraPermission');
    machine.transition('calibrating');
    machine.transition('ready');
    machine.transition('active');
    machine.transition('paused');
    machine.transition('active');
    machine.transition('results');
    expect(machine.get()).toBe('results');
  });

  it('rejects contradictory transitions', () => {
    const machine = new AppStateMachine();
    expect(() => machine.transition('results')).toThrow('Invalid state transition');
  });
});
