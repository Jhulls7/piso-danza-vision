# Arquitectura de NEON STEP

```mermaid
flowchart LR
  Camera[HTMLVideoElement / getUserMedia] --> Tracker[FootTracker]
  Replay[ReplaySource] --> Tracker
  Tracker --> Worker[vision.worker + Pose Landmarker]
  Worker --> Raw[Landmarks normalizados]
  Raw --> Smoother[FootSmoother + confidence gate]
  Smoother --> Calibration[HomographyCalibration]
  Calibration --> Domain[GameSession / Scoring]
  Domain --> Renderer[FloorRenderer + ParticlePool]
  Domain --> Audio[BeatScheduler]
  Renderer --> Canvas[Canvas 2D]
  Domain --> UI[Hud / CalibrationOverlay]
```

## Límites principales

- `vision/` conoce la cámara, el Worker, los landmarks y la geometría; no decide puntuación.
- `domain/` recibe observaciones ya suavizadas y transforma pasos en resultados deterministas.
- `rendering/` mantiene un loop visual independiente de la frecuencia de inferencia.
- `audio/` agenda sonidos con Web Audio sin bloquear la inferencia.
- `ui/` modifica controles y presenta estados; no lee landmarks crudos.
