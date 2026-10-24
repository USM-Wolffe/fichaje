## Why
El modo automático actual sólo espera 2000 ms entre disparos. Una ficha inmóvil puede
guardarse repetidamente sin que el usuario la haya reemplazado. Antes de conectar un
alimentador físico necesitamos una señal clara de retirada entre capturas.

## What Changes
- Una captura automática bloquea nuevos disparos hasta observar 350 ms continuos sin ficha.
- Se mantienen los 350 ms de detección estable y el intervalo mínimo de 2000 ms.
- Se informa al usuario que debe retirar la ficha; el modo manual sigue disponible.
- Se añade un estado puro testeable y regresiones sin cámara ni llamadas de IA.

## Impact
Hook de captura, su lógica temporal y controles de cámara. No se modifica extracción,
procesamiento, exportación, esquema de almacenamiento ni integración con hardware.
