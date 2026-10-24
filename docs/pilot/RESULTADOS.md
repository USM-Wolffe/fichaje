# Piloto real de AI Software Factory sobre Fichaje

Origen: https://github.com/USM-Wolffe/fichaje, commit inicial 93e9bf2.
Trabajo local; sin push, despliegue ni PR remoto.

## Qué se comprobó

- Dependencias instaladas desde el lockfile; scripts de instalación desactivados.
- Baseline: typecheck, lint y build aprobados antes de modificar captura.
- Problema reproducido ejecutando el hook original con reloj simulado: **5 disparos
  para una ficha detectada continuamente durante 10 segundos**.
- Regresión: la lógica nueva dispara **una vez en 30 segundos de detección continua**.
- 17 tests cubren estabilidad, retirada, flicker, cooldown, busy, toggles, errores de
  detector, integración del hook y mensajes de éxito/fallo de guardado.
- El build mantiene un warning previo sobre `<img>` en la pantalla debug/crops.
- Navegador: acceso con clave local, inicio vacío y navegación a /escanear verificados.
  La pantalla de cámara quedó en «Abriendo la cámara…»; no se verificó una imagen
  real ni se capturó una ficha. Se volvió al inicio para no dejar una sesión de cámara.

## Handoff real Codex → Claude → Codex

Codex implementó y registró contexto en disco. Se transfirió la tarea a Claude Code
con el mismo worktree y cambios pendientes. Claude inició una sesión nueva y leyó
packet, STATE.md, OpenSpec y código usando herramientas sólo de lectura. Reconstruyó
objetivo y estado, y entregó una revisión real; no fue una simulación.

Claude detectó que el aviso de retirada podía inducir a retirar una ficha no guardada,
y que excepciones del detector contaban como ausencia. Codex retomó la tarea y corrigió
ambos puntos, con regresiones adicionales. El diff tracked se conservó durante la
revisión. El JSON original de revisión se conserva en esta carpeta como evidencia
**anterior a esas correcciones**; no representa una segunda revisión del resultado final.

También señaló que las notas no equivalen a evidencia de gates. El cierre se realiza
mediante factory para almacenar los resultados de comandos, no sólo una declaración
del asistente. El coordinador general sigue siendo Codex; Claude actuó como reviewer.

## Límites de lo probado

No hubo llamadas a los proveedores de extracción Gemini/Bedrock, ni datos personales
de fichas, evaluación de escritura manuscrita, exportación de una ficha real, pruebas
de cámara física, control de motor o carga al sistema de destino. El acceso de Claude
Code sí estuvo disponible al ejecutar la revisión; eso no acredita acceso a Cowork.

Herdr y Firstmate no se instalaron: este piloto prueba continuidad con el coordinador
local, worktree y handoff explícito. El control automático de sesiones es otro ensayo.

## Dirección siguiente

Primero realizar la prueba de teléfono documentada. Después preparar fichas sintéticas
o anonimizadas con respuestas conocidas y medir errores por campo antes de ampliar OCR.
Sólo tras validar captura/guardado conviene diseñar el protocolo de avance del alimentador.

Anatomy puede ayudar a ilustrar y explicar el mecanismo; su repositorio se presenta
como una skill de visualizaciones interactivas, no como validación mecánica ni CAD de
fabricación: https://github.com/wheresryan22/anatomy. No se instaló en este piloto.
