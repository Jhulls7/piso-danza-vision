import { APP_CONFIG, DIFFICULTY_CONFIG, STORAGE_KEYS } from '../core/constants';
import { AppStateMachine } from '../core/AppStateMachine';
import { SettingsStore } from '../core/SettingsStore';
import type { AppState, CalibrationCorners, FootObservation, Point, RenderModel, SessionFrame, SessionMode, Settings, VisionSnapshot } from '../core/types';
import { GameSession } from '../domain/GameSession';
import { createSequence } from '../domain/StepSequence';
import { BeatScheduler } from '../audio/BeatScheduler';
import { FloorRenderer } from '../rendering/FloorRenderer';
import { FootTracker } from '../vision/FootTracker';
import { HomographyCalibration } from '../vision/HomographyCalibration';
import { AppShell } from '../ui/AppShell';
import { CalibrationOverlay } from '../ui/CalibrationOverlay';

const percent = (value: number): string => `${Math.round(value * 100)}%`;

export class AppController {
  private readonly shell: AppShell;
  private readonly settingsStore = new SettingsStore();
  private readonly calibration = new HomographyCalibration();
  private readonly stateMachine = new AppStateMachine();
  private readonly audio = new BeatScheduler();
  private readonly renderer: FloorRenderer;
  private readonly tracker: FootTracker;
  private readonly calibrationOverlay: CalibrationOverlay;
  private readonly statusDot: HTMLElement;
  private readonly comboTrack: HTMLElement;
  private readonly signalBar: HTMLElement;
  private readonly signalCopy: HTMLElement;
  private readonly modeLabel: HTMLElement;
  private readonly targetSwatch: HTMLElement;
  private readonly errorTitle: HTMLElement;
  private readonly errorMessage: HTMLElement;
  private readonly sensitivityOutput: HTMLElement;
  private readonly confidenceOutput: HTMLElement;
  private readonly smoothingOutput: HTMLElement;
  private readonly latencyOutput: HTMLElement;
  private readonly volumeOutput: HTMLElement;
  private readonly deadZoneOutput: HTMLElement;
  private latestSnapshot: VisionSnapshot | null = null;
  private session: GameSession | null = null;
  private lastSessionFrame: SessionFrame | null = null;
  private selectedMode: SessionMode = 'song';
  private calibrationDraft: Partial<CalibrationCorners> = {};
  private countdownUntil = 0;
  private countdownValue = -1;
  private lastFeedbackAt = -1;
  private lastHudUpdate = 0;
  private lastRenderUpdate = 0;
  private animationFrame = 0;
  private sourceActive = false;

  public constructor(root: HTMLElement) {
    this.shell = new AppShell(root);
    this.renderer = new FloorRenderer(this.shell.elements.canvas);
    this.calibrationOverlay = new CalibrationOverlay(this.shell.elements.overlayRoot);
    this.statusDot = root.querySelector<HTMLElement>('[data-status-dot]') as HTMLElement;
    this.comboTrack = root.querySelector<HTMLElement>('[data-combo-track]') as HTMLElement;
    this.signalBar = root.querySelector<HTMLElement>('.signal-bar') as HTMLElement;
    this.signalCopy = root.querySelector<HTMLElement>('[data-signal-copy]') as HTMLElement;
    this.modeLabel = root.querySelector<HTMLElement>('[data-mode-label]') as HTMLElement;
    this.targetSwatch = root.querySelector<HTMLElement>('[data-target-swatch]') as HTMLElement;
    this.errorTitle = root.querySelector<HTMLElement>('[data-error-title]') as HTMLElement;
    this.errorMessage = root.querySelector<HTMLElement>('[data-error-message]') as HTMLElement;
    this.sensitivityOutput = root.querySelector<HTMLElement>('[data-sensitivity-output]') as HTMLElement;
    this.confidenceOutput = root.querySelector<HTMLElement>('[data-confidence-output]') as HTMLElement;
    this.smoothingOutput = root.querySelector<HTMLElement>('[data-smoothing-output]') as HTMLElement;
    this.latencyOutput = root.querySelector<HTMLElement>('[data-latency-output]') as HTMLElement;
    this.volumeOutput = root.querySelector<HTMLElement>('[data-volume-output]') as HTMLElement;
    this.deadZoneOutput = root.querySelector<HTMLElement>('[data-dead-zone-output]') as HTMLElement;

    this.loadCalibration();
    this.tracker = new FootTracker(this.calibration, () => this.settingsStore.get(), {
      onSnapshot: (snapshot) => this.handleVisionSnapshot(snapshot),
      onStatus: (status, message) => this.handleTrackerStatus(status, message),
    });
    this.wireControls();
    this.applySettingsToControls(this.settingsStore.get());
    this.stateMachine.subscribe((next) => this.updateStateUI(next));
    this.stateMachine.transition('cameraPermission');
    this.renderer.start();
    this.animationFrame = requestAnimationFrame(this.loop);
  }

  public destroy(): void {
    if (this.animationFrame) cancelAnimationFrame(this.animationFrame);
    this.renderer.stop();
    void this.tracker.stop();
    this.audio.dispose();
  }

  private wireControls(): void {
    const elements = this.shell.elements;
    elements.cameraButton.addEventListener('click', () => void this.activateCamera());
    elements.replayButton.addEventListener('click', () => this.activateReplay());
    elements.calibrateButton.addEventListener('click', () => void this.openCalibration());
    elements.startButton.addEventListener('click', () => void this.startSession());
    elements.pauseButton.addEventListener('click', () => this.togglePause());
    elements.resetButton.addEventListener('click', () => this.resetSession());
    elements.settingsButton.addEventListener('click', () => this.shell.showSettings(true));
    elements.closeSettingsButton.addEventListener('click', () => this.shell.showSettings(false));
    elements.resultsRestartButton.addEventListener('click', () => void this.startSession());
    elements.modeButtons.forEach((button) => button.addEventListener('click', () => {
      const mode = button.dataset.mode;
      if (mode === 'song' || mode === 'training' || mode === 'free') this.selectMode(mode);
    }));

    this.shell.elements.root.querySelector<HTMLButtonElement>('[data-camera-button-secondary]')?.addEventListener('click', () => void this.activateCamera());
    this.shell.elements.root.querySelector<HTMLButtonElement>('[data-replay-button-secondary]')?.addEventListener('click', () => this.activateReplay());
    this.shell.elements.root.querySelector<HTMLButtonElement>('[data-reset-button-secondary]')?.addEventListener('click', () => void this.activateCamera());
    this.shell.elements.root.querySelector<HTMLButtonElement>('[data-replay-button-inline]')?.addEventListener('click', () => this.activateReplay());

    elements.difficultySelect.addEventListener('change', () => this.updateSettings({ difficulty: elements.difficultySelect.value as Settings['difficulty'] }));
    elements.sensitivityInput.addEventListener('input', () => this.updateSettings({ sensitivity: Number(elements.sensitivityInput.value) }));
    elements.confidenceInput.addEventListener('input', () => this.updateSettings({ minConfidence: Number(elements.confidenceInput.value) }));
    elements.smoothingInput.addEventListener('input', () => this.updateSettings({ smoothing: Number(elements.smoothingInput.value) }));
    elements.orientationSelect.addEventListener('change', () => this.updateSettings({ orientation: Number(elements.orientationSelect.value) as Settings['orientation'] }));
    elements.deadZoneInput.addEventListener('input', () => this.updateSettings({ deadZone: Number(elements.deadZoneInput.value) }));
    elements.latencyInput.addEventListener('input', () => this.updateSettings({ latencyOffsetMs: Number(elements.latencyInput.value) }));
    elements.volumeInput.addEventListener('input', () => this.updateSettings({ volume: Number(elements.volumeInput.value) }));
    elements.mirrorInput.addEventListener('change', () => this.updateSettings({ mirror: elements.mirrorInput.checked }));
    elements.reducedMotionInput.addEventListener('change', () => this.updateSettings({ reducedMotion: elements.reducedMotionInput.checked }));
    this.shell.elements.root.querySelector<HTMLInputElement>('[data-diagnostics]')?.addEventListener('change', (event) => {
      this.updateSettings({ showDiagnostics: (event.currentTarget as HTMLInputElement).checked });
    });

    this.calibrationOverlay.onCapture = () => this.captureCalibrationCorner();
    this.calibrationOverlay.onCancel = () => this.closeCalibration();
    this.calibrationOverlay.onReplay = () => {
      this.closeCalibration();
      this.activateReplay();
    };

    window.addEventListener('keydown', (event) => {
      if (event.key === ' ' && !(event.target instanceof HTMLInputElement) && !(event.target instanceof HTMLSelectElement)) {
        event.preventDefault();
        this.togglePause();
      }
    });
  }

  private async activateCamera(): Promise<void> {
    this.audio.setVolume(this.settingsStore.get().volume);
    try {
      await this.audio.unlock();
    } catch {
      // Audio is optional; the visual experience must remain usable.
    }
    this.setError(null);
    this.latestSnapshot = null;
    this.shell.elements.root.querySelector<HTMLElement>('.stage')?.classList.add('has-camera');
    this.shell.elements.emptyCard.hidden = true;
    this.shell.elements.permissionCard.hidden = false;
    this.stateMachine.transition('cameraPermission');
    try {
      await this.tracker.startCamera(this.shell.elements.video);
      this.sourceActive = true;
      this.shell.elements.permissionCard.hidden = true;
      if (this.calibration.isReady()) {
        this.stateMachine.transition('ready');
      } else {
        await this.openCalibration();
      }
    } catch (error) {
      this.showError('No pudimos iniciar la cámara.', error instanceof Error ? error.message : 'Permiso denegado o dispositivo no disponible.');
      this.stateMachine.transition('error');
    }
  }

  private activateReplay(): void {
    void this.audio.unlock().catch(() => undefined);
    this.setError(null);
    this.shell.elements.root.querySelector<HTMLElement>('.stage')?.classList.remove('has-camera');
    this.shell.elements.emptyCard.hidden = true;
    this.shell.elements.permissionCard.hidden = true;
    const sequence = createSequence(this.settingsStore.get().difficulty);
    this.tracker.startReplay(sequence);
    this.sourceActive = true;
    this.stateMachine.transition('ready');
    this.updateSourceLabel('REPLAY / FIXTURE');
    this.signalCopy.textContent = 'REPLAY LOCKED';
  }

  private async openCalibration(): Promise<void> {
    if (!this.sourceActive) {
      await this.activateCamera();
      return;
    }
    const currentState = this.stateMachine.get();
    if ((currentState === 'active' || currentState === 'degradedTracking') && this.session) {
      this.session.pause(performance.now());
      this.audio.stop();
    }
    this.calibrationDraft = {};
    this.calibrationOverlay.open();
    this.stateMachine.transition('calibrating');
    this.updateCalibrationAvailability();
  }

  private closeCalibration(): void {
    this.calibrationOverlay.close();
    if (this.stateMachine.get() === 'calibrating') this.stateMachine.transition(this.calibration.isReady() ? 'ready' : 'cameraPermission');
  }

  private captureCalibrationCorner(): void {
    const snapshot = this.latestSnapshot;
    const candidates = [snapshot?.left, snapshot?.right].filter((foot): foot is FootObservation => foot != null && foot.visible);
    candidates.sort((a, b) => b.confidence - a.confidence);
    const point = candidates[0]?.camera ?? null;
    if (!point) {
      this.calibrationOverlay.setCaptureEnabled(false);
      this.calibrationOverlay.setMarker(null);
      return;
    }

    const names: readonly (keyof CalibrationCorners)[] = ['topLeft', 'topRight', 'bottomRight', 'bottomLeft'];
    const name = names[this.calibrationOverlay.getStep()];
    if (!name) return;
    this.calibrationDraft[name] = point;
    const nextStep = this.calibrationOverlay.getStep() + 1;
    if (nextStep < names.length) {
      this.calibrationOverlay.setStep(nextStep);
      this.calibrationOverlay.setMarker(point);
      return;
    }

    try {
      this.calibration.setCorners(this.calibrationDraft as CalibrationCorners);
      this.persistCalibration();
      this.calibrationOverlay.complete();
      window.setTimeout(() => {
        this.calibrationOverlay.close();
        this.stateMachine.transition('ready');
      }, 450);
    } catch (error) {
      this.calibrationOverlay.setMessage(error instanceof Error ? error.message : 'Las esquinas no forman una pista válida.');
      this.calibrationOverlay.setStep(0);
      this.calibrationDraft = {};
    }
  }

  private async startSession(): Promise<void> {
    if (!this.latestSnapshot) {
      this.activateReplay();
      return;
    }
    if (this.stateMachine.get() === 'active') return;
    if (this.stateMachine.get() === 'paused' && this.session) {
      this.togglePause();
      return;
    }
    try {
      await this.audio.unlock();
    } catch {
      // Sound stays optional when the browser blocks autoplay.
    }
    const settings = this.settingsStore.get();
    const sequence = createSequence(settings.difficulty);
    this.session = new GameSession(sequence, this.selectedMode, settings.difficulty, settings.latencyOffsetMs);
    this.lastSessionFrame = null;
    this.lastFeedbackAt = -1;
    this.countdownUntil = performance.now() + 3200;
    this.countdownValue = -1;
    this.shell.elements.resultsCard.hidden = true;
    this.stateMachine.transition('ready');
  }

  private togglePause(): void {
    if (!this.session) return;
    const state = this.stateMachine.get();
    const now = performance.now();
    if (state === 'active' || state === 'degradedTracking') {
      this.session.pause(now);
      this.audio.stop();
      this.stateMachine.transition('paused');
    } else if (state === 'paused') {
      this.session.resume(now);
      this.audio.start(this.lastSessionFrame?.bpm ?? DIFFICULTY_CONFIG[this.settingsStore.get().difficulty].bpm);
      this.stateMachine.transition('active');
    }
  }

  private resetSession(): void {
    this.session = null;
    this.lastSessionFrame = null;
    this.countdownUntil = 0;
    this.audio.stop();
    this.shell.elements.resultsCard.hidden = true;
    const next: AppState = this.latestSnapshot ? 'ready' : 'cameraPermission';
    if (this.stateMachine.get() !== next) this.stateMachine.transition(next);
  }

  private selectMode(mode: SessionMode): void {
    this.selectedMode = mode;
    this.modeLabel.textContent = mode === 'song' ? 'SONG' : mode === 'training' ? 'TRAINING' : 'FREE';
    this.shell.elements.modeButtons.forEach((button) => button.classList.toggle('is-active', button.dataset.mode === mode));
    this.shell.elements.startButton.innerHTML = mode === 'free' ? 'Explorar libre <span>↗</span>' : mode === 'training' ? 'Iniciar entreno <span>↗</span>' : 'Iniciar canción <span>↗</span>';
  }

  private handleVisionSnapshot(snapshot: VisionSnapshot): void {
    this.latestSnapshot = snapshot;
    if (snapshot.source === 'camera') this.updateSourceLabel('CAMERA / POSE');
    this.updateCalibrationAvailability();
    const state = this.stateMachine.get();
    if ((state === 'active' || state === 'degradedTracking') && snapshot.tracking !== 'good' && state === 'active') {
      this.stateMachine.transition('degradedTracking');
    } else if (state === 'degradedTracking' && snapshot.tracking === 'good') {
      this.stateMachine.transition('active');
    }
    this.updateStateUI(this.stateMachine.get());
  }

  private handleTrackerStatus(status: 'loading' | 'ready' | 'mock' | 'error' | 'stopped', message?: string): void {
    if (status === 'loading') this.updateSourceLabel('CAMERA / LOADING');
    if (status === 'ready') this.updateSourceLabel('CAMERA / POSE');
    if (status === 'mock') this.updateSourceLabel('REPLAY / FIXTURE');
    if (status === 'error') {
      this.showError('La visión necesita atención.', message ?? 'No se pudo cargar Pose Landmarker. Puedes continuar con replay.');
      if (this.stateMachine.get() !== 'calibrating') this.stateMachine.transition('error');
    }
  }

  private updateStateUI(state: AppState): void {
    const labels: Record<AppState, string> = {
      loading: 'PREPARANDO',
      cameraPermission: 'CAMERA READY',
      calibrating: 'CALIBRATING',
      ready: 'READY TO MOVE',
      active: 'LIVE SESSION',
      paused: 'PAUSED',
      degradedTracking: 'TRACKING DEGRADED',
      error: 'SIGNAL ERROR',
      results: 'ROUND COMPLETE',
    };
    this.shell.elements.stateLabel.textContent = labels[state];
    this.statusDot.classList.toggle('is-good', state === 'ready' || state === 'active');
    this.statusDot.classList.toggle('is-error', state === 'error' || state === 'degradedTracking');
    this.shell.elements.permissionCard.hidden = state !== 'cameraPermission' || Boolean(this.latestSnapshot);
    this.shell.elements.errorCard.hidden = state !== 'error';
    this.shell.elements.resultsCard.hidden = state !== 'results';
    this.shell.elements.emptyCard.hidden = Boolean(this.latestSnapshot) || state === 'error' || state === 'calibrating' || state === 'results';
    this.shell.elements.pauseButton.disabled = state !== 'active' && state !== 'degradedTracking' && state !== 'paused';
    this.shell.elements.pauseButton.innerHTML = state === 'paused' ? 'Continuar <span>▶</span>' : 'Pausar <span>Ⅱ</span>';
    if (state === 'active' || state === 'degradedTracking') this.shell.elements.stage.classList.add('is-live');
    else this.shell.elements.stage.classList.remove('is-live');
  }

  private updateSettings(patch: Partial<Settings>): void {
    const settings = this.settingsStore.update(patch);
    this.audio.setVolume(settings.volume);
    this.applySettingsToControls(settings);
    this.shell.elements.diagnosticsPanel.hidden = !settings.showDiagnostics;
  }

  private applySettingsToControls(settings: Settings): void {
    const elements = this.shell.elements;
    elements.difficultySelect.value = settings.difficulty;
    elements.sensitivityInput.value = String(settings.sensitivity);
    elements.confidenceInput.value = String(settings.minConfidence);
    elements.smoothingInput.value = String(settings.smoothing);
    elements.orientationSelect.value = String(settings.orientation);
    elements.deadZoneInput.value = String(settings.deadZone);
    elements.latencyInput.value = String(settings.latencyOffsetMs);
    elements.volumeInput.value = String(settings.volume);
    elements.mirrorInput.checked = settings.mirror;
    elements.reducedMotionInput.checked = settings.reducedMotion;
    const diagnostics = this.shell.elements.root.querySelector<HTMLInputElement>('[data-diagnostics]');
    if (diagnostics) diagnostics.checked = settings.showDiagnostics;
    this.sensitivityOutput.textContent = percent(settings.sensitivity);
    this.confidenceOutput.textContent = percent(settings.minConfidence);
    this.smoothingOutput.textContent = percent(settings.smoothing);
    this.deadZoneOutput.textContent = percent(settings.deadZone);
    this.latencyOutput.textContent = `${settings.latencyOffsetMs} ms`;
    this.volumeOutput.textContent = percent(settings.volume);
  }

  private readonly loop = (timestamp: number): void => {
    this.tickSession(timestamp);
    if (timestamp - this.lastHudUpdate > 70) {
      this.updateHud(timestamp);
      this.lastHudUpdate = timestamp;
    }
    if (timestamp - this.lastRenderUpdate > 32) {
      this.renderer.setModel(this.buildRenderModel(timestamp));
      this.lastRenderUpdate = timestamp;
    }
    this.animationFrame = requestAnimationFrame(this.loop);
  };

  private tickSession(timestamp: number): void {
    if (!this.session) return;
    if (this.countdownUntil > 0) {
      const remaining = Math.max(0, Math.ceil((this.countdownUntil - timestamp) / 1000));
      if (remaining !== this.countdownValue) {
        this.countdownValue = remaining;
        this.shell.elements.feedbackValue.textContent = remaining > 0 ? `GET READY · ${remaining}` : 'GO';
        this.audio.play('countdown');
      }
      if (timestamp >= this.countdownUntil) {
        this.countdownUntil = 0;
        this.tracker.syncReplayClock(timestamp);
        this.latestSnapshot = null;
        this.session.start(timestamp);
        this.audio.start(this.lastSessionFrame?.bpm ?? DIFFICULTY_CONFIG[this.settingsStore.get().difficulty].bpm);
        this.stateMachine.transition('active');
      }
      return;
    }
    const frame = this.session.tick(timestamp, [this.latestSnapshot?.left ?? null, this.latestSnapshot?.right ?? null]);
    this.lastSessionFrame = frame;
    if (frame.feedback && frame.feedback.atMs !== this.lastFeedbackAt) {
      this.lastFeedbackAt = frame.feedback.atMs;
      this.audio.play(frame.feedback.outcome === 'miss' ? 'miss' : frame.feedback.outcome === 'hit' ? 'hit' : 'combo');
    }
    if (frame.finished) {
      this.audio.stop();
      this.stateMachine.transition('results');
      this.shell.elements.resultsScore.textContent = String(frame.stats.score).padStart(4, '0');
      this.shell.elements.resultsAccuracy.textContent = percent(frame.stats.accuracy);
      this.shell.elements.resultsCombo.textContent = String(frame.stats.maxCombo);
    }
  }

  private updateHud(timestamp: number): void {
    const snapshot = this.latestSnapshot;
    const frame = this.lastSessionFrame;
    const state = this.stateMachine.get();
    if (snapshot) {
      const trackingText = snapshot.tracking === 'good' ? 'TRACKING GOOD' : snapshot.tracking === 'degraded' ? 'TRACKING PARTIAL' : 'TRACKING LOST';
      this.shell.elements.trackingLabel.innerHTML = `<span class="tracking-led"></span> ${trackingText}`;
      this.shell.elements.trackingLabel.classList.toggle('is-good', snapshot.tracking === 'good');
      this.shell.elements.trackingLabel.classList.toggle('is-lost', snapshot.tracking === 'lost');
      this.signalBar.classList.toggle('is-good', snapshot.tracking === 'good');
      this.signalCopy.textContent = snapshot.tracking === 'good' ? 'SIGNAL LOCKED' : snapshot.tracking === 'degraded' ? 'MOVE INTO FRAME' : 'SEARCHING FEET';
      if (this.settingsStore.get().showDiagnostics) {
        this.shell.elements.diagnosticsText.textContent = `FPS       ${snapshot.fps.toFixed(1)}\nINFERENCE ${snapshot.inferenceLatencyMs.toFixed(1)} ms\nCONFIDENCE ${percent(snapshot.confidence)}\nFRAMES    ${snapshot.framesProcessed} / ${snapshot.framesDropped} dropped`;
      }
    }
    if (frame) {
      const stats = frame.stats;
      this.shell.elements.comboValue.textContent = String(stats.combo);
      this.shell.elements.accuracyValue.textContent = percent(stats.accuracy);
      this.shell.elements.bpmValue.textContent = String(frame.bpm);
      this.shell.elements.progressValue.textContent = percent(frame.progress);
      this.shell.elements.progressBar.style.width = `${frame.progress * 100}%`;
      this.comboTrack.style.width = `${Math.min(100, (stats.combo % 4 || (stats.combo > 0 ? 4 : 0)) * 25)}%`;
      this.shell.elements.targetValue.textContent = frame.targetCell ? `${frame.targetCell.row + 1}.${frame.targetCell.column + 1}` : '—';
      if (!this.countdownUntil) this.shell.elements.feedbackValue.textContent = frame.feedback?.label ?? `STEP ${Math.min(frame.currentNoteIndex + 1, 32)} / 32`;
      this.targetSwatch.classList.toggle('is-hit', frame.feedback?.outcome === 'hit');
      this.targetSwatch.classList.toggle('is-miss', frame.feedback?.outcome === 'miss');
      this.targetSwatch.style.transform = `scale(${1 + (state === 'active' ? Math.sin(timestamp * 0.006) * 0.045 : 0)})`;
    } else {
      this.shell.elements.comboValue.textContent = '0';
      this.shell.elements.accuracyValue.textContent = '—';
      this.shell.elements.bpmValue.textContent = '—';
      this.shell.elements.progressValue.textContent = '0%';
      this.shell.elements.progressBar.style.width = '0%';
      this.comboTrack.style.width = '0%';
      this.shell.elements.targetValue.textContent = '—';
      this.targetSwatch.classList.remove('is-hit', 'is-miss');
      this.targetSwatch.style.transform = 'scale(1)';
      if (!this.countdownUntil) this.shell.elements.feedbackValue.textContent = state === 'ready' ? 'LISTO CUANDO TÚ' : '—';
    }
  }

  private buildRenderModel(timestamp: number): RenderModel {
    const frame = this.lastSessionFrame;
    const settings = this.settingsStore.get();
    const progress = frame ? (frame.elapsedMs % (60000 / Math.max(40, frame.bpm))) / (60000 / Math.max(40, frame.bpm)) : 0;
    return {
      timestamp,
      targetCell: frame?.targetCell ?? null,
      nextCell: frame?.nextCell ?? null,
      targetProgress: progress,
      left: this.latestSnapshot?.left ?? null,
      right: this.latestSnapshot?.right ?? null,
      tracking: this.latestSnapshot?.tracking ?? 'lost',
      feedback: frame?.feedback ?? null,
      stats: frame?.stats ?? { score: 0, hits: 0, early: 0, late: 0, misses: 0, judged: 0, combo: 0, maxCombo: 0, multiplier: 1, accuracy: 0 },
      reducedMotion: settings.reducedMotion,
      active: this.stateMachine.get() === 'active' || this.stateMachine.get() === 'degradedTracking',
    };
  }

  private updateCalibrationAvailability(): void {
    const snapshot = this.latestSnapshot;
    const point = snapshot?.left?.visible ? snapshot.left.camera : snapshot?.right?.visible ? snapshot.right.camera : null;
    this.calibrationOverlay.setCaptureEnabled(Boolean(point));
    this.calibrationOverlay.setMarker(point);
  }

  private updateSourceLabel(text: string): void {
    this.shell.elements.sourceLabel.textContent = text;
  }

  private showError(title: string, message: string): void {
    this.errorTitle.textContent = title;
    this.errorMessage.textContent = message;
    this.setError(message);
  }

  private setError(message: string | null): void {
    if (!message) {
      this.errorTitle.textContent = '';
      this.errorMessage.textContent = '';
    }
  }

  private loadCalibration(): void {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.calibration);
      if (raw) this.calibration.hydrate(JSON.parse(raw) as unknown);
    } catch {
      // A missing or blocked local storage entry simply requires calibration again.
    }
  }

  private persistCalibration(): void {
    const data = this.calibration.serialize();
    if (!data) return;
    try {
      window.localStorage.setItem(STORAGE_KEYS.calibration, JSON.stringify(data));
    } catch {
      // Persistence is an enhancement; calibration remains valid for this session.
    }
  }
}
