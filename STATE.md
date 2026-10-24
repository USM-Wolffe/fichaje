# Factory state

Estado operativo durable. Requisitos y plan: `openspec/`.
El bloque JSON es canónico; la tabla es una vista generada. No guardar secretos.

Orchestrator actual: **codex**

| Tarea | Provider | Estado | Worktree |
|---|---|---|---|
| auto-capture-once | codex | ready-for-review | ../fichaje.factory-worktrees/auto-capture-once |

<!-- factory-state:v1 -->
```json
{
  "schema": 1,
  "orchestrator": "codex",
  "tasks": {
    "auto-capture-once": {
      "change": "prevent-repeat-auto-capture",
      "role": "implementer",
      "provider": "codex",
      "status": "ready-for-review",
      "mode": "manual",
      "worktree": "../fichaje.factory-worktrees/auto-capture-once",
      "branch": "factory/auto-capture-once",
      "base": "f362cca6f94b75f04bd1f9845c35ece71f2c3c1d",
      "spec_hash": "c94cf1c7568bb70c2b0c6dcd5f4c24568f46d66c12373e663ffde16bab4ce86a",
      "notes": [
        "Codex: baseline lint/typecheck/build aprobados. Implementada espera de retirada estable; pruebas con reloj virtual y hook real. No se han enviado fichas a proveedores. Próximo paso: validar y revisión Claude si disponible.",
        "Codex: 12 regresiones aprobadas. Se transfiere a Claude sólo para revisión de lectura; no publicar ni modificar archivos.",
        "Handoff: Revisión real independiente del cambio; mismo worktree, diff pendiente y memoria durable.",
        "Revisión Claude real completada; informe guardado para evaluación por Codex.",
        "Handoff: Revisión o intento de revisión terminado; Codex retoma validación e integración local.",
        "Revisión real Codex→Claude→Codex completada. Corregidos aviso tras fallo de guardado y excepciones contadas como ausencia. 17 tests + typecheck + lint + OpenSpec aprobados con evidencia en gates; build final aprobado. Navegador: login y navegación OK; cámara quedó esperando acceso, sin captura física ni extracción IA. Pendiente validación con teléfono y fichas ficticias según docs/pilot/PRUEBA-CELULAR.md."
      ],
      "gates": [
        {
          "name": "git-whitespace",
          "exit": 0,
          "output": ""
        },
        {
          "name": "regression-tests",
          "exit": 0,
          "output": "✔ captura sólo después de 350 ms continuos, incluso si el reloj parte en cero (0.9164ms)\n✔ una ficha inmóvil por 30 segundos genera exactamente una captura (0.2975ms)\n✔ una pérdida de detección de 349 ms no rearma la captura (1.4102ms)\n✔ una ausencia interrumpida debe empezar de nuevo desde cero (0.1504ms)\n✔ la siguiente ficha dispara una vez tras retirada estable y nueva estabilidad (0.1122ms)\n✔ retirar una ficha no elimina el cooldown de 2000 ms (0.0956ms)\n✔ busy no acumula estabilidad para disparar al terminar el guardado (0.127ms)\n✔ puede observar retirada mientras guarda, pero no dispara estando busy (0.0942ms)\n✔ alternar auto/manual no permite recapturar la misma ficha (0.0948ms)\n✔ detección interrumpida antes del primer disparo exige estabilidad nueva (0.1335ms)\n✔ no muta el estado de entrada (0.1057ms)\n✔ un error de detector no cuenta como ausencia ni prolonga una ausencia previa (0.1085ms)\n✔ un error del detector interrumpe la estabilidad antes del primer disparo (0.0525ms)\n✔ tras la captura informa que debe retirarse la ficha (3.5871ms)\n✔ si falla el guardado pide reintentar y no indica retirar una ficha sin guardar (0.2611ms)\n✔ el aviso de retirada no se muestra en manual, ocupado o antes de capturar (0.4688ms)\n✔ el hook entrega una sola notificación y conserva la espera entre frames (9.8916ms)\nℹ tests 17\nℹ suites 0\nℹ pass 17\nℹ fail 0\nℹ cancelled 0\nℹ skipped 0\nℹ todo 0\nℹ duration_ms 510.6384\n"
        },
        {
          "name": "typecheck",
          "exit": 0,
          "output": ""
        },
        {
          "name": "lint",
          "exit": 0,
          "output": "\n./app/debug/crops/page.tsx\n144:15  Warning: Using `<img>` could result in slower LCP and higher bandwidth. Consider using `<Image />` from `next/image` to automatically optimize images. This may incur additional usage or cost from your provider. See: https://nextjs.org/docs/messages/no-img-element  @next/next/no-img-element\n\ninfo  - Need to disable some ESLint rules? Learn more here: https://nextjs.org/docs/basic-features/eslint#disabling-rules\n"
        },
        {
          "name": "openspec",
          "exit": 0,
          "output": "✓ spec/factory-continuity\n✓ change/prevent-repeat-auto-capture\nTotals: 2 passed, 0 failed (2 items)\n"
        }
      ],
      "pre_passed": true
    }
  },
  "events": [
    {
      "at": "2026-10-24T19:54:24.735520+00:00",
      "action": "start",
      "task": "auto-capture-once",
      "provider": "codex"
    },
    {
      "at": "2026-10-24T19:54:24.967065+00:00",
      "action": "pre_task",
      "task": "auto-capture-once",
      "reports": [
        {
          "name": "pre-task",
          "exit": 0,
          "output": "pre task=auto-capture-once provider=codex\n"
        }
      ]
    },
    {
      "at": "2026-10-24T19:56:03.833993+00:00",
      "action": "note",
      "task": "auto-capture-once",
      "text": "Codex: baseline lint/typecheck/build aprobados. Implementada espera de retirada estable; pruebas con reloj virtual y hook real. No se han enviado fichas a proveedores. Próximo paso: validar y revisión Claude si disponible."
    },
    {
      "at": "2026-10-24T19:58:20.899814+00:00",
      "action": "note",
      "task": "auto-capture-once",
      "text": "Codex: 12 regresiones aprobadas. Se transfiere a Claude sólo para revisión de lectura; no publicar ni modificar archivos."
    },
    {
      "at": "2026-10-24T19:58:21.821284+00:00",
      "action": "handoff",
      "task": "auto-capture-once",
      "previous": "codex",
      "provider": "claude",
      "reason": "Revisión real independiente del cambio; mismo worktree, diff pendiente y memoria durable."
    },
    {
      "at": "2026-10-24T20:00:21.964809+00:00",
      "action": "note",
      "task": "auto-capture-once",
      "text": "Revisión Claude real completada; informe guardado para evaluación por Codex."
    },
    {
      "at": "2026-10-24T20:00:23.138707+00:00",
      "action": "handoff",
      "task": "auto-capture-once",
      "previous": "claude",
      "provider": "codex",
      "reason": "Revisión o intento de revisión terminado; Codex retoma validación e integración local."
    },
    {
      "at": "2026-10-24T20:03:12.682938+00:00",
      "action": "check",
      "task": "auto-capture-once",
      "reports": [
        {
          "name": "git-whitespace",
          "exit": 0,
          "output": ""
        },
        {
          "name": "regression-tests",
          "exit": 0,
          "output": "✔ captura sólo después de 350 ms continuos, incluso si el reloj parte en cero (0.838ms)\n✔ una ficha inmóvil por 30 segundos genera exactamente una captura (0.2795ms)\n✔ una pérdida de detección de 349 ms no rearma la captura (1.4953ms)\n✔ una ausencia interrumpida debe empezar de nuevo desde cero (0.1321ms)\n✔ la siguiente ficha dispara una vez tras retirada estable y nueva estabilidad (0.1118ms)\n✔ retirar una ficha no elimina el cooldown de 2000 ms (0.1092ms)\n✔ busy no acumula estabilidad para disparar al terminar el guardado (0.1014ms)\n✔ puede observar retirada mientras guarda, pero no dispara estando busy (0.0964ms)\n✔ alternar auto/manual no permite recapturar la misma ficha (0.1119ms)\n✔ detección interrumpida antes del primer disparo exige estabilidad nueva (0.1305ms)\n✔ no muta el estado de entrada (0.0965ms)\n✔ un error de detector no cuenta como ausencia ni prolonga una ausencia previa (0.1009ms)\n✔ un error del detector interrumpe la estabilidad antes del primer disparo (0.0525ms)\n✔ tras la captura informa que debe retirarse la ficha (4.2508ms)\n✔ si falla el guardado pide reintentar y no indica retirar una ficha sin guardar (0.2852ms)\n✔ el aviso de retirada no se muestra en manual, ocupado o antes de capturar (0.4564ms)\n✔ el hook entrega una sola notificación y conserva la espera entre frames (9.346ms)\nℹ tests 17\nℹ suites 0\nℹ pass 17\nℹ fail 0\nℹ cancelled 0\nℹ skipped 0\nℹ todo 0\nℹ duration_ms 468.9365\n"
        },
        {
          "name": "typecheck",
          "exit": 0,
          "output": ""
        },
        {
          "name": "lint",
          "exit": 0,
          "output": "\n./app/debug/crops/page.tsx\n144:15  Warning: Using `<img>` could result in slower LCP and higher bandwidth. Consider using `<Image />` from `next/image` to automatically optimize images. This may incur additional usage or cost from your provider. See: https://nextjs.org/docs/messages/no-img-element  @next/next/no-img-element\n\ninfo  - Need to disable some ESLint rules? Learn more here: https://nextjs.org/docs/basic-features/eslint#disabling-rules\n"
        },
        {
          "name": "openspec",
          "exit": 0,
          "output": "✓ spec/factory-continuity\n✓ change/prevent-repeat-auto-capture\nTotals: 2 passed, 0 failed (2 items)\n"
        }
      ]
    },
    {
      "at": "2026-10-24T20:05:29.401678+00:00",
      "action": "note",
      "task": "auto-capture-once",
      "text": "Revisión real Codex→Claude→Codex completada. Corregidos aviso tras fallo de guardado y excepciones contadas como ausencia. 17 tests + typecheck + lint + OpenSpec aprobados con evidencia en gates; build final aprobado. Navegador: login y navegación OK; cámara quedó esperando acceso, sin captura física ni extracción IA. Pendiente validación con teléfono y fichas ficticias según docs/pilot/PRUEBA-CELULAR.md."
    },
    {
      "at": "2026-10-24T20:06:11.229224+00:00",
      "action": "check",
      "task": "auto-capture-once",
      "reports": [
        {
          "name": "git-whitespace",
          "exit": 0,
          "output": ""
        },
        {
          "name": "regression-tests",
          "exit": 0,
          "output": "✔ captura sólo después de 350 ms continuos, incluso si el reloj parte en cero (0.7284ms)\n✔ una ficha inmóvil por 30 segundos genera exactamente una captura (0.2377ms)\n✔ una pérdida de detección de 349 ms no rearma la captura (0.2105ms)\n✔ una ausencia interrumpida debe empezar de nuevo desde cero (0.0859ms)\n✔ la siguiente ficha dispara una vez tras retirada estable y nueva estabilidad (0.0885ms)\n✔ retirar una ficha no elimina el cooldown de 2000 ms (0.0779ms)\n✔ busy no acumula estabilidad para disparar al terminar el guardado (0.0828ms)\n✔ puede observar retirada mientras guarda, pero no dispara estando busy (0.0718ms)\n✔ alternar auto/manual no permite recapturar la misma ficha (0.0814ms)\n✔ detección interrumpida antes del primer disparo exige estabilidad nueva (0.11ms)\n✔ no muta el estado de entrada (0.084ms)\n✔ un error de detector no cuenta como ausencia ni prolonga una ausencia previa (0.094ms)\n✔ un error del detector interrumpe la estabilidad antes del primer disparo (0.0448ms)\n✔ tras la captura informa que debe retirarse la ficha (2.9197ms)\n✔ si falla el guardado pide reintentar y no indica retirar una ficha sin guardar (0.2213ms)\n✔ el aviso de retirada no se muestra en manual, ocupado o antes de capturar (0.4031ms)\n✔ el hook entrega una sola notificación y conserva la espera entre frames (9.0102ms)\nℹ tests 17\nℹ suites 0\nℹ pass 17\nℹ fail 0\nℹ cancelled 0\nℹ skipped 0\nℹ todo 0\nℹ duration_ms 460.5013\n"
        },
        {
          "name": "typecheck",
          "exit": 0,
          "output": ""
        },
        {
          "name": "lint",
          "exit": 0,
          "output": "\n./app/debug/crops/page.tsx\n144:15  Warning: Using `<img>` could result in slower LCP and higher bandwidth. Consider using `<Image />` from `next/image` to automatically optimize images. This may incur additional usage or cost from your provider. See: https://nextjs.org/docs/messages/no-img-element  @next/next/no-img-element\n\ninfo  - Need to disable some ESLint rules? Learn more here: https://nextjs.org/docs/basic-features/eslint#disabling-rules\n"
        },
        {
          "name": "openspec",
          "exit": 0,
          "output": "✓ spec/factory-continuity\n✓ change/prevent-repeat-auto-capture\nTotals: 2 passed, 0 failed (2 items)\n"
        }
      ]
    },
    {
      "at": "2026-10-24T20:06:11.481780+00:00",
      "action": "post_task",
      "task": "auto-capture-once",
      "reports": [
        {
          "name": "post-task",
          "exit": 0,
          "output": "post task=auto-capture-once provider=codex\n"
        }
      ]
    },
    {
      "at": "2026-10-24T20:06:29.745263+00:00",
      "action": "check",
      "task": "auto-capture-once",
      "reports": [
        {
          "name": "git-whitespace",
          "exit": 0,
          "output": ""
        },
        {
          "name": "regression-tests",
          "exit": 0,
          "output": "✔ captura sólo después de 350 ms continuos, incluso si el reloj parte en cero (0.9164ms)\n✔ una ficha inmóvil por 30 segundos genera exactamente una captura (0.2975ms)\n✔ una pérdida de detección de 349 ms no rearma la captura (1.4102ms)\n✔ una ausencia interrumpida debe empezar de nuevo desde cero (0.1504ms)\n✔ la siguiente ficha dispara una vez tras retirada estable y nueva estabilidad (0.1122ms)\n✔ retirar una ficha no elimina el cooldown de 2000 ms (0.0956ms)\n✔ busy no acumula estabilidad para disparar al terminar el guardado (0.127ms)\n✔ puede observar retirada mientras guarda, pero no dispara estando busy (0.0942ms)\n✔ alternar auto/manual no permite recapturar la misma ficha (0.0948ms)\n✔ detección interrumpida antes del primer disparo exige estabilidad nueva (0.1335ms)\n✔ no muta el estado de entrada (0.1057ms)\n✔ un error de detector no cuenta como ausencia ni prolonga una ausencia previa (0.1085ms)\n✔ un error del detector interrumpe la estabilidad antes del primer disparo (0.0525ms)\n✔ tras la captura informa que debe retirarse la ficha (3.5871ms)\n✔ si falla el guardado pide reintentar y no indica retirar una ficha sin guardar (0.2611ms)\n✔ el aviso de retirada no se muestra en manual, ocupado o antes de capturar (0.4688ms)\n✔ el hook entrega una sola notificación y conserva la espera entre frames (9.8916ms)\nℹ tests 17\nℹ suites 0\nℹ pass 17\nℹ fail 0\nℹ cancelled 0\nℹ skipped 0\nℹ todo 0\nℹ duration_ms 510.6384\n"
        },
        {
          "name": "typecheck",
          "exit": 0,
          "output": ""
        },
        {
          "name": "lint",
          "exit": 0,
          "output": "\n./app/debug/crops/page.tsx\n144:15  Warning: Using `<img>` could result in slower LCP and higher bandwidth. Consider using `<Image />` from `next/image` to automatically optimize images. This may incur additional usage or cost from your provider. See: https://nextjs.org/docs/messages/no-img-element  @next/next/no-img-element\n\ninfo  - Need to disable some ESLint rules? Learn more here: https://nextjs.org/docs/basic-features/eslint#disabling-rules\n"
        },
        {
          "name": "openspec",
          "exit": 0,
          "output": "✓ spec/factory-continuity\n✓ change/prevent-repeat-auto-capture\nTotals: 2 passed, 0 failed (2 items)\n"
        }
      ]
    },
    {
      "at": "2026-10-24T20:06:29.750665+00:00",
      "action": "finish",
      "task": "auto-capture-once"
    }
  ]
}
```
<!-- /factory-state -->
