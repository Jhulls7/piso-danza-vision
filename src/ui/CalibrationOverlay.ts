import type { CalibrationCorners, Point } from '../core/types';

type CornerName = keyof CalibrationCorners;

const CORNERS: readonly { name: CornerName; label: string; detail: string }[] = [
  { name: 'topLeft', label: '01 / ARRIBA · IZQUIERDA', detail: 'Pisa la esquina superior izquierda de la pista.' },
  { name: 'topRight', label: '02 / ARRIBA · DERECHA', detail: 'Mueve un pie a la esquina superior derecha.' },
  { name: 'bottomRight', label: '03 / ABAJO · DERECHA', detail: 'Ahora registra la esquina inferior derecha.' },
  { name: 'bottomLeft', label: '04 / ABAJO · IZQUIERDA', detail: 'Cierra el área con la esquina inferior izquierda.' },
];

export class CalibrationOverlay {
  private readonly root: HTMLElement;
  private readonly title: HTMLElement;
  private readonly instruction: HTMLElement;
  private readonly progress: HTMLElement;
  private readonly marker: HTMLElement;
  private readonly captureButton: HTMLButtonElement;
  private readonly cancelButton: HTMLButtonElement;
  private readonly useReplayButton: HTMLButtonElement;
  private currentStep = 0;

  public onCapture: (() => void) | null = null;
  public onCancel: (() => void) | null = null;
  public onReplay: (() => void) | null = null;

  public constructor(root: HTMLElement) {
    this.root = root;
    root.innerHTML = `
      <div class="calibration-overlay" data-calibration-overlay hidden>
        <div class="calibration-backdrop"></div>
        <section class="calibration-dialog" role="dialog" aria-modal="true" aria-labelledby="calibration-title">
          <div class="calibration-dialog-top"><span class="card-kicker">FLOOR CALIBRATION / 4 POINTS</span><button class="icon-button" data-calibration-cancel aria-label="Cancelar calibración">×</button></div>
          <div class="calibration-layout">
            <div class="calibration-copy"><span class="calibration-icon">⌖</span><h2 id="calibration-title">Dibuja tu pista.</h2><p>Vamos a registrar cuatro esquinas para convertir la cámara en un piso preciso. Mantén un pie visible y pulsa capturar después de colocarte.</p><div class="calibration-step-label" data-calibration-label>01 / ARRIBA · IZQUIERDA</div><p class="calibration-instruction" data-calibration-instruction>Pisa la esquina superior izquierda de la pista.</p><button class="button button-primary button-wide" data-calibration-capture>Capturar esquina <span>↗</span></button><button class="text-button" data-calibration-replay>Usar calibración de replay</button></div>
            <div class="calibration-map"><div class="map-grid"></div><div class="map-floor"><i class="corner-marker marker-tl" data-corner="topLeft"></i><i class="corner-marker marker-tr" data-corner="topRight"></i><i class="corner-marker marker-br" data-corner="bottomRight"></i><i class="corner-marker marker-bl" data-corner="bottomLeft"></i><span class="map-foot">PIE</span></div><div class="calibration-progress"><span data-calibration-progress></span></div><div class="calibration-hint"><span>TIP</span><p>La cámara debe ver toda la superficie. Si pierdes el tracking, aléjate un poco y aumenta la luz.</p></div></div>
          </div>
          <div class="calibration-footer"><span data-calibration-marker>Esperando una posición estable…</span><span>ESC para cancelar</span></div>
        </section>
      </div>`;
    this.title = root.querySelector('[data-calibration-label]') as HTMLElement;
    this.instruction = root.querySelector('[data-calibration-instruction]') as HTMLElement;
    this.progress = root.querySelector('[data-calibration-progress]') as HTMLElement;
    this.marker = root.querySelector('[data-calibration-marker]') as HTMLElement;
    this.captureButton = root.querySelector('[data-calibration-capture]') as HTMLButtonElement;
    this.cancelButton = root.querySelector('[data-calibration-cancel]') as HTMLButtonElement;
    this.useReplayButton = root.querySelector('[data-calibration-replay]') as HTMLButtonElement;
    this.captureButton.addEventListener('click', () => this.onCapture?.());
    this.cancelButton.addEventListener('click', () => this.onCancel?.());
    this.useReplayButton.addEventListener('click', () => this.onReplay?.());
    root.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !this.root.querySelector('[data-calibration-overlay]')?.hasAttribute('hidden')) this.onCancel?.();
    });
  }

  public open(): void {
    this.currentStep = 0;
    this.root.querySelector<HTMLElement>('[data-calibration-overlay]')?.removeAttribute('hidden');
    this.updateStep();
    this.captureButton.focus();
  }

  public close(): void {
    this.root.querySelector<HTMLElement>('[data-calibration-overlay]')?.setAttribute('hidden', '');
  }

  public getStep(): number {
    return this.currentStep;
  }

  public setStep(step: number): void {
    this.currentStep = Math.max(0, Math.min(CORNERS.length - 1, step));
    this.updateStep();
  }

  public complete(): void {
    this.captureButton.textContent = 'Calibración lista ✓';
    this.captureButton.disabled = true;
    this.progress.style.width = '100%';
  }

  public setCaptureEnabled(enabled: boolean): void {
    this.captureButton.disabled = !enabled;
  }

  public setMarker(point: Point | null): void {
    this.marker.textContent = point ? `Punto detectado · ${(point.x * 100).toFixed(0)}% / ${(point.y * 100).toFixed(0)}%` : 'Esperando una posición estable…';
  }

  public setMessage(message: string): void {
    this.marker.textContent = message;
    this.captureButton.disabled = false;
  }

  private updateStep(): void {
    const corner = CORNERS[this.currentStep];
    if (!corner) return;
    this.title.textContent = corner.label;
    this.instruction.textContent = corner.detail;
    this.progress.style.width = `${(this.currentStep / CORNERS.length) * 100}%`;
    this.captureButton.textContent = `Capturar esquina ${this.currentStep + 1} / ${CORNERS.length} ↗`;
    this.captureButton.disabled = false;
    for (const marker of this.root.querySelectorAll<HTMLElement>('[data-corner]')) {
      marker.classList.toggle('is-current', marker.dataset.corner === corner.name);
      const index = CORNERS.findIndex((item) => item.name === marker.dataset.corner);
      marker.classList.toggle('is-done', index < this.currentStep);
    }
  }
}
