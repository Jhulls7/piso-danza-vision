# NEON STEP

Piso de baile digital controlado por una cámara cenital. El sistema detecta ambos pies, transforma sus coordenadas mediante una homografía calibrada y evalúa cada paso contra una secuencia musical en una cuadrícula 4×4.

> Proyecto local de portafolio · MVP ejecutable · sin backend · procesamiento de vídeo en el dispositivo

## Demo local

```bash
npm install
npm run dev
```

Abre la URL que muestre Vite. Para una prueba inmediata, pulsa **Probar replay**: no requiere cámara ni permisos y usa landmarks sintéticos deterministas. La demo publicada todavía no está configurada; no se ha hecho ningún despliegue externo.

## Funcionalidad

- Onboarding de permisos, compatibilidad, colocación de cámara y calibración de cuatro esquinas.
- Pose Landmarker de MediaPipe dentro de `workers/vision.worker.ts` para la ruta de cámara.
- Replay/mock de landmarks, útil para QA, demos y pruebas reproducibles sin hardware.
- Homografía cámara → piso, espejo horizontal, confidence gating, smoothing temporal y asignación a celdas.
- Modos canción, entrenamiento y libre; cuenta regresiva, anticipación de 650 ms, hit, early, late, miss, combo, multiplicador, BPM, pausa, reinicio y resultados.
- Canvas 2D independiente del loop de inferencia con pulso de objetivo, onda de paso, partículas con object pooling y feedback de tracking.
- BeatScheduler desacoplado con metrónomo, cuenta regresiva, hit, miss, combo y resultado sintetizados con Web Audio API.
- Configuración persistente: dificultad, sensibilidad, confianza mínima, smoothing, orientación, espejo, zona muerta, latencia, volumen, reduced motion y diagnósticos.
- Panel diagnóstico ocultable con FPS, latencia de inferencia, confianza, frames procesados y frames descartados.

## Cámara cenital y calibración

1. Coloca la cámara encima de la superficie, apuntando perpendicularmente al piso.
2. Asegura luz uniforme y deja ambos pies dentro de cuadro.
3. Pulsa **Activar cámara** y concede el permiso cuando el navegador lo pida.
4. En la pantalla de calibración, coloca un pie en cada esquina física y pulsa **Capturar esquina** en orden: arriba-izquierda, arriba-derecha, abajo-derecha, abajo-izquierda.
5. Espera **READY TO MOVE** y comienza una sesión.

La calibración se guarda en `localStorage` del navegador. Si cambias la posición o la lente, vuelve a calibrar. `Espejo horizontal` corrige una preview invertida; `Offset de latencia` permite compensar una diferencia entre cámara, pantalla y audio.

## Privacidad y permisos

- La aplicación solicita únicamente permiso de vídeo; no solicita micrófono.
- Los frames de cámara se convierten en `ImageBitmap`, se procesan localmente dentro de un Web Worker y no se envían a un backend de este proyecto.
- El paquete de MediaPipe puede descargar el runtime/modelo desde CDN. Para un despliegue offline, coloca `pose_landmarker_lite.task` en `public/models/` y cambia `MODEL_URL` en `src/core/constants.ts`.
- La documentación de MediaPipe indica que sus APIs pueden enviar métricas de rendimiento y uso; esas métricas son distintas de los frames de cámara. Revisa la política aplicable antes de un despliegue público.

## Arquitectura

```text
src/
  app/          composición, ciclo de vida y coordinación
  audio/        BeatScheduler y feedback Web Audio
  core/         tipos, configuración, persistencia, estados y telemetría
  domain/       secuencias, sesión, latencia y scoring determinista
  rendering/    FloorRenderer y ParticlePool
  ui/           AppShell, HUD, settings y CalibrationOverlay
  utils/        matemáticas y homografía
  vision/       cámara/replay, Worker bridge, smoothing y calibración
  workers/      inferencia MediaPipe fuera del hilo principal
tests/          geometría, smoothing, scoring, estado y latencia
public/models/  modelos locales opcionales
docs/           decisiones y diagrama de flujo
```

Flujo completo: cámara/replay → `FootTracker` → landmarks interpretados → `FootSmoother` + confidence gate → `HomographyCalibration` → `GameSession`/`ScoreEngine` → Canvas, HUD y `BeatScheduler`. Consulta el [diagrama de arquitectura](docs/architecture.md).

## Comandos

```bash
npm install       # instalar dependencias
npm run dev       # servidor de desarrollo
npm run lint      # TypeScript estricto sin emitir
npm test          # Vitest en modo run
npm run build     # typecheck + build de producción
npm run preview   # servir dist localmente
```

## Verificación realizada

- `npm install`: 105 paquetes instalados, 0 vulnerabilidades reportadas por npm audit.
- `npm run lint`: correcto.
- `npm test`: 5 archivos, 10 pruebas correctas.
- `npm run build`: correcto; Vite genera el bundle de cliente y el bundle separado del Worker.
- Prueba manual en navegador: replay, tracking good, cuenta regresiva, scoring, pausa/reanudación, settings, calibración y resultados; consola sin warnings ni errores.
- Medición de replay observada con diagnósticos: aproximadamente 60.6 FPS visuales, 1.2 ms de latencia de fixture, 98% de confianza y 0 frames descartados.
- La solicitud de permiso de cámara no se aceptó durante esta verificación automatizada; el flujo está implementado, pero la comprobación final con una cámara física debe hacerse en el entorno de demostración.

## Limitaciones conocidas

- El MVP soporta una sola persona, una cuadrícula fija de 4×4 y una secuencia incluida.
- Pose Landmarker depende de que los pies permanezcan visibles; oclusiones fuertes, poca luz o una cámara demasiado inclinada degradan la señal.
- La calibración manual captura la posición detectada del pie y requiere que el usuario mantenga una postura estable.
- El modelo remoto necesita red durante la primera carga; el replay permanece disponible si el modelo no carga.
- El rendimiento real de inferencia depende del navegador, GPU, resolución y dispositivo. El objetivo de 30 FPS está cubierto por frame skipping y el render visual se mantiene separado.

## Roadmap

1. Añadir más canciones, editor de secuencias y export/import de fixtures.
2. Guardar sesiones y métricas de rendimiento por dispositivo.
3. Añadir detección de pisada con velocidad vertical/ocupación para distinguir desplazamiento de apoyo real.
4. Mejorar calibración con guía visual sobre la preview y validación de proporción del cuadrilátero.
5. Incorporar PWA/offline model bundle y prueba de cinco minutos con cámara física en dispositivos objetivo.
