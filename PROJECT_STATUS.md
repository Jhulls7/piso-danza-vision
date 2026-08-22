# PROJECT STATUS — NEON STEP

Fecha de actualización: 2026-08-22

## Estado actual

MVP ejecutable y validado con replay. La ruta de cámara local y su Worker de MediaPipe están integrados; queda una verificación física con una cámara real en el entorno de demostración.

## Fases

| Fase | Estado | Resultado |
| --- | --- | --- |
| Inspección y arquitectura | Completada | Workspace revisado; se creó `piso-danza-vision` como carpeta exclusiva y se siguió `prompts-proyectos-camara.md`. |
| MVP | Completada | Vite + TypeScript estricto, shell responsive, máquina de estados, onboarding, modos y replay. |
| Visión artificial | Completada | `FootTracker`, Worker Pose Landmarker, `FootSmoother`, confidence gating y homografía persistente. |
| Interacción y dominio | Completada | Secuencia 4×4, cuenta regresiva, scoring determinista, combo, early/late/miss, pausa y resultados. |
| Diseño y animaciones | Completada | Identidad neon, Canvas 2D, target anticipado, ondas, partículas con pooling y estados de tracking. |
| Audio | Completada | `BeatScheduler` independiente con desbloqueo de contexto, metrónomo y feedback opcional. |
| Rendimiento | Completada | Inferencia limitada a 30 FPS, Worker, frame skipping y render visual desacoplado. |
| Pruebas y documentación | Completada | 10 pruebas unitarias, README, diagrama y este registro. Cámara física pendiente de ejecución manual. |

## Archivos principales creados

- `src/app/AppController.ts`
- `src/core/AppStateMachine.ts`, `src/core/SettingsStore.ts`, `src/core/Telemetry.ts`, `src/core/constants.ts`, `src/core/types.ts`
- `src/vision/FootTracker.ts`, `src/vision/HomographyCalibration.ts`, `src/vision/FootSmoother.ts`, `src/vision/ReplaySource.ts` (orientación, espejo y zona muerta incluidos)
- `src/workers/vision.worker.ts`
- `src/domain/StepSequence.ts`, `src/domain/GameSession.ts`, `src/domain/Scoring.ts`, `src/domain/LatencyOffset.ts`
- `src/rendering/FloorRenderer.ts`, `src/rendering/ParticlePool.ts`
- `src/audio/BeatScheduler.ts`
- `src/ui/AppShell.ts`, `src/ui/CalibrationOverlay.ts`, `src/ui/styles.css`
- `tests/geometry.test.ts`, `tests/smoothing.test.ts`, `tests/scoring.test.ts`, `tests/state-machine.test.ts`, `tests/latency.test.ts`
- `README.md`, `docs/architecture.md`, `public/models/README.md`

## Comandos ejecutados y resultados

```text
npm install  -> 105 packages added; 0 vulnerabilities
npm run lint -> passed
npm test     -> 5 files / 10 tests passed
npm run build -> passed; client bundle 61.37 kB, Worker bundle 144.24 kB
```

## Métricas observadas

- Replay visual: 60.6 FPS.
- Replay inference fixture: 1.2 ms.
- Replay confidence: 98%.
- Replay frames descartados: 0.
- Sesión replay completa: transición a `ROUND COMPLETE` y resultados deterministas.
- Consola del navegador durante la prueba manual: 0 warnings, 0 errors.

## Problemas y decisiones

- `localhost:5173` estaba ocupado por otra demo del workspace; la prueba manual se abrió contra la interfaz de red del servidor de este proyecto para no mezclar aplicaciones.
- El modelo no se copia al repositorio por su tamaño; el Worker usa la URL oficial y el replay cubre la ausencia de red/modelo.
- La aceptación automática de permisos de cámara requiere confirmación explícita del usuario en el navegador; no se ejecutó de forma automatizada.

## Siguiente fase recomendada

Conectar una cámara cenital real, calibrar las cuatro esquinas sobre una superficie física y ejecutar una sesión continua de cinco minutos con el panel de diagnóstico visible. Después, ajustar `minConfidence`, `smoothing` y `latencyOffsetMs` según el dispositivo objetivo.
