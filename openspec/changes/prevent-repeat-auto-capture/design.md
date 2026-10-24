## Context
useAutoCapture recibe un booleano por frame. Eso permite verificar retirada, pero no
reconocer identidad ni distinguir dos fichas distintas que se solapan continuamente.

## Goals / Non-Goals
Una captura por presencia continua; pequeñas pérdidas de detección no deben rearmar.
No se identifica contenido, no se controla un motor ni se mide precisión OCR.

## Decisions
Extraer una máquina de estados pura en lib/auto-capture.ts con reloj inyectado.
Estado inicial armado; al disparar pasa a esperar retirada. Sólo 350 ms continuos
de ausencia rearman. La ausencia puede observarse mientras se guarda la foto para
no perder una retirada rápida. Detección estable y cooldown se conservan. Desactivar
el modo auto reinicia temporizadores de estabilidad, pero conserva el bloqueo.
El hook usa performance.now y conserva el estado en una ref durante la sesión.
Mostrar una indicación de retirada mientras el modo auto esté bloqueado.

## Risks / Trade-offs
Una pérdida continua de detección de 350 ms sí puede confundirse con una retirada;
un umbral no demuestra movimiento físico. Dos fichas sin intervalo visible de ausencia
requieren modo manual. Reabrir la pantalla reinicia el estado local; no hay deduplicación
de imágenes ni confirmación de almacenamiento para accionar hardware.

## Validation
Pruebas con reloj virtual: estabilidad, ficha inmóvil, flicker, retirada real,
cooldown, busy, toggle, tiempo cero. Typecheck, lint y build del proyecto.
