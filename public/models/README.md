# Modelos locales opcionales

La aplicación usa por defecto el modelo `pose_landmarker_lite.task` desde la URL oficial de MediaPipe y procesa los frames localmente en el navegador.

Para un despliegue completamente offline, coloca una copia del modelo en esta carpeta y actualiza `MODEL_URL` en `src/core/constants.ts` a `/models/pose_landmarker_lite.task`.
