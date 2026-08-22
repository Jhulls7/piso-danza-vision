import type { AppElements } from '../core/types';

const requireElement = <T extends Element>(root: ParentNode, selector: string): T => {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`Missing UI element: ${selector}`);
  return element;
};

export class AppShell {
  public readonly elements: AppElements;

  public constructor(root: HTMLElement) {
    root.innerHTML = `
      <div class="app-shell">
        <header class="topbar">
          <div class="brand-lockup">
            <div class="brand-mark" aria-hidden="true"><span></span><span></span><span></span><span></span></div>
            <div>
              <p class="eyebrow">CAMERA / MOTION / RHYTHM</p>
              <h1>NEON <em>STEP</em></h1>
            </div>
          </div>
          <div class="topbar-status">
            <span class="status-dot" data-status-dot></span>
            <span data-state-label>PREPARANDO</span>
            <span class="source-pill" data-source-label>REPLAY READY</span>
          </div>
          <button class="icon-button" data-settings-button aria-label="Abrir configuración" title="Configuración">☷</button>
        </header>

        <main class="workspace">
          <section class="stage-panel" aria-label="Piso de baile">
            <div class="stage-toolbar">
              <div>
                <p class="eyebrow">LIVE FLOOR / 04 × 04</p>
                <h2>Encuentra el pulso.</h2>
              </div>
              <div class="tracking-chip" data-tracking-label><span class="tracking-led"></span> TRACKING OFF</div>
            </div>
            <div class="stage" data-stage>
              <video data-camera-video autoplay muted playsinline aria-label="Vista previa de la cámara cenital"></video>
              <canvas data-floor-canvas aria-label="Cuadrícula interactiva del piso"></canvas>
              <div class="stage-vignette"></div>
              <div class="empty-card" data-empty-card>
                <span class="orb-icon">✦</span>
                <p class="eyebrow">NEON STEP / SESSION 02</p>
                <h3>Tu pista empieza aquí.</h3>
                <p>Activa la cámara cenital o prueba el replay para conocer el flujo.</p>
                <div class="empty-actions">
                  <button class="button button-primary" data-camera-button>Activar cámara</button>
                  <button class="button button-ghost" data-replay-button>Probar replay</button>
                </div>
              </div>
              <div class="permission-card floating-card" data-permission-card hidden>
                <span class="card-kicker">PASO 01 / PERMISOS</span>
                <h3>Necesitamos ver tus pies.</h3>
                <p>La cámara se procesa localmente. Colócala arriba de la pista y permite el acceso cuando el navegador lo solicite.</p>
                <button class="button button-primary" data-camera-button-secondary>Permitir cámara</button>
              </div>
              <div class="error-card floating-card" data-error-card hidden>
                <span class="card-kicker">SEÑAL INTERRUMPIDA</span>
                <h3 data-error-title>No pudimos iniciar la cámara.</h3>
                <p data-error-message>Prueba el replay mientras revisas permisos y conexión.</p>
                <div class="empty-actions"><button class="button button-primary" data-replay-button-secondary>Usar replay</button><button class="button button-ghost" data-reset-button-secondary>Reintentar</button></div>
              </div>
              <div class="results-card floating-card" data-results-card hidden>
                <span class="card-kicker">ROUND COMPLETE</span>
                <h3>La pista te reconoce.</h3>
                <div class="results-grid"><div><span>SCORE</span><strong data-results-score>0000</strong></div><div><span>ACCURACY</span><strong data-results-accuracy>0%</strong></div><div><span>MAX COMBO</span><strong data-results-combo>0</strong></div></div>
                <button class="button button-primary" data-results-restart>Repetir sesión</button>
              </div>
            </div>
            <div class="stage-footer">
              <div class="signal-readout"><span class="signal-bar"><i></i><i></i><i></i><i></i><i></i></span><span data-signal-copy>ESPERANDO SEÑAL</span></div>
              <div class="privacy-note"><span>⌁</span> Procesamiento local · sin subida de vídeo</div>
            </div>
          </section>

          <aside class="side-panel" aria-label="Controles y métricas">
            <section class="hud-card hero-metric">
              <div class="card-heading"><span class="card-kicker">CURRENT RUN</span><span class="mini-badge" data-mode-label>SONG</span></div>
              <div class="combo-line"><strong data-combo-value>0</strong><span>COMBO</span></div>
              <div class="combo-track"><span data-combo-track></span></div>
              <div class="metric-row"><div><span>PRECISIÓN</span><strong data-accuracy-value>—</strong></div><div><span>BPM</span><strong data-bpm-value>—</strong></div><div><span>PROGRESO</span><strong data-progress-value>0%</strong></div></div>
            </section>

            <section class="hud-card target-card">
              <div class="card-heading"><span class="card-kicker">UP NEXT</span><span class="target-count" data-target-value>—</span></div>
              <div class="target-preview"><div class="target-swatch" data-target-swatch></div><div><strong data-feedback-value>LISTO CUANDO TÚ</strong><span>Anticipación · 650 ms</span></div></div>
              <div class="progress-track"><span data-progress-bar></span></div>
            </section>

            <section class="hud-card controls-card">
              <div class="card-heading"><span class="card-kicker">SESSION CONTROL</span><span class="shortcut">SPACE</span></div>
              <div class="mode-switch" role="group" aria-label="Modo de sesión">
                <button class="mode-button is-active" data-mode="song">Canción</button><button class="mode-button" data-mode="training">Entreno</button><button class="mode-button" data-mode="free">Libre</button>
              </div>
              <div class="control-actions"><button class="button button-primary button-wide" data-start-button>Iniciar canción <span>↗</span></button><button class="button button-secondary button-wide" data-pause-button disabled>Pausar <span>Ⅱ</span></button><button class="button button-ghost button-wide" data-reset-button>Reiniciar sesión <span>↻</span></button></div>
              <div class="quick-row"><button class="quick-button" data-calibrate-button>⌖ <span>Calibrar</span></button><button class="quick-button" data-replay-button-inline>◌ <span>Replay</span></button></div>
            </section>

            <section class="hud-card diagnostics-card" data-diagnostics-panel hidden>
              <div class="card-heading"><span class="card-kicker">DIAGNOSTICS</span><span class="mini-badge">LOCAL</span></div>
              <pre data-diagnostics-text>FPS —\nINFERENCE —\nCONFIDENCE —\nFRAMES —</pre>
            </section>

            <section class="song-card"><div class="song-art"><span>NS</span></div><div><span class="card-kicker">PLAYING NEXT</span><strong>Neon Flow</strong><span>Open Floor Session · 32 steps</span></div><span class="bpm-pill">112 BPM</span></section>
          </aside>
        </main>

        <footer class="app-footer"><span>NEON STEP <b>•</b> PRIVATE MOTION LAB</span><span>HOLD SPACE TO PAUSE <b>•</b> V 0.1 / MVP</span></footer>

        <section class="settings-panel" data-settings-panel hidden aria-label="Configuración">
          <div class="settings-header"><div><span class="card-kicker">SYSTEM TUNING</span><h2>Configura tu piso.</h2></div><button class="icon-button" data-close-settings aria-label="Cerrar configuración">×</button></div>
          <p class="settings-copy">Ajusta la respuesta sin salir de la sesión. Los cambios quedan guardados solo en este dispositivo.</p>
          <label class="field"><span>Dificultad</span><select data-difficulty><option value="chill">Chill · 92 BPM</option><option value="flow">Flow · 112 BPM</option><option value="pulse">Pulse · 132 BPM</option></select></label>
          <label class="field"><span>Sensibilidad <output data-sensitivity-output>58%</output></span><input type="range" min="0.25" max="0.9" step="0.01" data-sensitivity /></label>
          <label class="field"><span>Confianza mínima <output data-confidence-output>45%</output></span><input type="range" min="0.25" max="0.8" step="0.01" data-confidence /></label>
          <label class="field"><span>Smoothing <output data-smoothing-output>24%</output></span><input type="range" min="0.08" max="0.7" step="0.01" data-smoothing /></label>
          <label class="field"><span>Orientación</span><select data-orientation><option value="0">0° · normal</option><option value="90">90° · gira derecha</option><option value="180">180° · invertido</option><option value="270">270° · gira izquierda</option></select></label>
          <label class="field"><span>Zona muerta <output data-dead-zone-output>3%</output></span><input type="range" min="0" max="0.12" step="0.005" data-dead-zone /></label>
          <label class="field"><span>Offset de latencia <output data-latency-output>0 ms</output></span><input type="range" min="-250" max="250" step="5" data-latency /></label>
          <label class="field"><span>Volumen <output data-volume-output>48%</output></span><input type="range" min="0" max="1" step="0.01" data-volume /></label>
          <label class="switch-field"><input type="checkbox" data-mirror /><span>Espejo horizontal</span><small>Útil si la preview se siente invertida.</small></label>
          <label class="switch-field"><input type="checkbox" data-reduced-motion /><span>Movimiento reducido</span><small>Desactiva partículas y pulsos intensos.</small></label>
          <label class="switch-field"><input type="checkbox" data-diagnostics /><span>Panel de diagnóstico</span><small>Muestra FPS, latencia y frames descartados.</small></label>
          <div class="settings-privacy"><span>◎</span><div><strong>Privacidad primero</strong><p>Los frames entran al Worker local y nunca se envían a un backend.</p></div></div>
        </section>
      </div>
      <div class="overlay-root" data-overlay-root></div>
    `;

    const elements: AppElements = {
      root,
      video: requireElement<HTMLVideoElement>(root, '[data-camera-video]'),
      canvas: requireElement<HTMLCanvasElement>(root, '[data-floor-canvas]'),
      stage: requireElement<HTMLElement>(root, '[data-stage]'),
      stateLabel: requireElement<HTMLElement>(root, '[data-state-label]'),
      sourceLabel: requireElement<HTMLElement>(root, '[data-source-label]'),
      trackingLabel: requireElement<HTMLElement>(root, '[data-tracking-label]'),
      comboValue: requireElement<HTMLElement>(root, '[data-combo-value]'),
      accuracyValue: requireElement<HTMLElement>(root, '[data-accuracy-value]'),
      bpmValue: requireElement<HTMLElement>(root, '[data-bpm-value]'),
      progressValue: requireElement<HTMLElement>(root, '[data-progress-value]'),
      progressBar: requireElement<HTMLElement>(root, '[data-progress-bar]'),
      targetValue: requireElement<HTMLElement>(root, '[data-target-value]'),
      feedbackValue: requireElement<HTMLElement>(root, '[data-feedback-value]'),
      cameraButton: requireElement<HTMLButtonElement>(root, '[data-camera-button]'),
      replayButton: requireElement<HTMLButtonElement>(root, '[data-replay-button]'),
      calibrateButton: requireElement<HTMLButtonElement>(root, '[data-calibrate-button]'),
      startButton: requireElement<HTMLButtonElement>(root, '[data-start-button]'),
      pauseButton: requireElement<HTMLButtonElement>(root, '[data-pause-button]'),
      resetButton: requireElement<HTMLButtonElement>(root, '[data-reset-button]'),
      settingsButton: requireElement<HTMLButtonElement>(root, '[data-settings-button]'),
      closeSettingsButton: requireElement<HTMLButtonElement>(root, '[data-close-settings]'),
      settingsPanel: requireElement<HTMLElement>(root, '[data-settings-panel]'),
      difficultySelect: requireElement<HTMLSelectElement>(root, '[data-difficulty]'),
      sensitivityInput: requireElement<HTMLInputElement>(root, '[data-sensitivity]'),
      mirrorInput: requireElement<HTMLInputElement>(root, '[data-mirror]'),
      latencyInput: requireElement<HTMLInputElement>(root, '[data-latency]'),
      volumeInput: requireElement<HTMLInputElement>(root, '[data-volume]'),
      confidenceInput: requireElement<HTMLInputElement>(root, '[data-confidence]'),
      smoothingInput: requireElement<HTMLInputElement>(root, '[data-smoothing]'),
      orientationSelect: requireElement<HTMLSelectElement>(root, '[data-orientation]'),
      deadZoneInput: requireElement<HTMLInputElement>(root, '[data-dead-zone]'),
      reducedMotionInput: requireElement<HTMLInputElement>(root, '[data-reduced-motion]'),
      diagnosticsPanel: requireElement<HTMLElement>(root, '[data-diagnostics-panel]'),
      diagnosticsText: requireElement<HTMLElement>(root, '[data-diagnostics-text]'),
      permissionCard: requireElement<HTMLElement>(root, '[data-permission-card]'),
      errorCard: requireElement<HTMLElement>(root, '[data-error-card]'),
      emptyCard: requireElement<HTMLElement>(root, '[data-empty-card]'),
      resultsCard: requireElement<HTMLElement>(root, '[data-results-card]'),
      resultsScore: requireElement<HTMLElement>(root, '[data-results-score]'),
      resultsAccuracy: requireElement<HTMLElement>(root, '[data-results-accuracy]'),
      resultsCombo: requireElement<HTMLElement>(root, '[data-results-combo]'),
      resultsRestartButton: requireElement<HTMLButtonElement>(root, '[data-results-restart]'),
      modeButtons: root.querySelectorAll<HTMLButtonElement>('[data-mode]'),
      overlayRoot: requireElement<HTMLElement>(root.parentElement ?? root, '[data-overlay-root]'),
    };
    this.elements = elements;
  }

  public showSettings(show: boolean): void {
    this.elements.settingsPanel.hidden = !show;
    this.elements.settingsPanel.classList.toggle('is-visible', show);
  }
}
