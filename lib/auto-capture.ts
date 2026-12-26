// Estado temporal independiente de React, cámara, almacenamiento y providers de IA.
export const STABLE_MS_NEEDED = 350;
export const CLEAR_MS_NEEDED = 350;
export const COOLDOWN_MS = 2000;
// Cuánto pueden correrse las esquinas, como fracción del ancho de la imagen, sin
// que la ficha deje de contar como quieta. Tolera el pulso y el ruido de detección.
export const MAX_MOVE = 0.012;
// Enfoque: la nitidez debe variar poco durante este rato para darla por asentada.
export const FOCUS_SETTLE_MS = 400;
const FOCUS_VARIATION = 0.12;
// Sin una foto nítida previa con la que comparar, el celular puede no haber
// empezado aún a enfocar: se le da más tiempo.
export const FIRST_FOCUS_MS = 1200;
// Fracción de la mejor nitidez vista que debe alcanzar cada ficha.
const FOCUS_RATIO = 0.8;
const MIN_SHARPNESS = 0.12;
// Si el celular no logra enfocar, se toma la foto igual: el alimentador se pausa
// si pasan 8 s sin confirmación.
export const FOCUS_TIMEOUT_MS = 3500;

interface SharpnessSample {
  at: number;
  value: number;
}

interface Corner {
  x: number;
  y: number;
}

export interface AutoCaptureState {
  waitingForClear: boolean;
  detectionSince: number | null;
  // Posición de la ficha cuando empezó a contar la estabilidad.
  restingAt: readonly Corner[] | null;
  // Nitidez reciente de la ficha quieta, y la mejor ya asentada en la sesión.
  focusSamples: readonly SharpnessSample[];
  bestSharpness: number | null;
  clearSince: number | null;
  cooldownUntil: number;
}

export interface AutoCaptureFrame {
  // null = no hay observación fiable (por ejemplo, falló el detector).
  detected: boolean | null;
  // Esquinas como fracción del ancho; sin ellas no se comprueba movimiento.
  corners?: readonly Corner[] | null;
  // Nitidez de 0 a 1; null = no se puede medir. Sin el dato no se espera el enfoque.
  sharpness?: number | null;
  enabled: boolean;
  busy: boolean;
  now: number;
}

export function initialAutoCaptureState(): AutoCaptureState {
  return {
    waitingForClear: false,
    detectionSince: null,
    restingAt: null,
    focusSamples: [],
    bestSharpness: null,
    clearSince: null,
    cooldownUntil: 0,
  };
}

function hasMoved(from: readonly Corner[], to: readonly Corner[]): boolean {
  return to.some((p, i) => {
    const start = from[i];
    return !start || Math.hypot(p.x - start.x, p.y - start.y) > MAX_MOVE;
  });
}

// `null` = todavía no; un número = asentada con esa nitidez.
function settledSharpness(samples: readonly SharpnessSample[], now: number): number | null {
  const first = samples[0];
  if (!first || now - first.at < FOCUS_SETTLE_MS || samples.length < 3) return null;
  const values = samples.map((s) => s.value);
  const min = Math.min(...values);
  return Math.max(...values) - min <= Math.max(...values) * FOCUS_VARIATION ? min : null;
}

export function advanceAutoCapture(
  previous: AutoCaptureState,
  frame: AutoCaptureFrame,
): { state: AutoCaptureState; fire: boolean } {
  const state = { ...previous };
  const { detected, enabled, busy, now } = frame;

  if (!enabled || detected === null) {
    // Cambiar a manual no equivale a retirar físicamente una ficha.
    state.detectionSince = null;
    state.clearSince = null;
    return { state, fire: false };
  }

  if (state.waitingForClear) {
    state.detectionSince = null;
    if (detected) {
      state.clearSince = null;
    } else {
      state.clearSince ??= now;
      if (now - state.clearSince >= CLEAR_MS_NEEDED) {
        state.waitingForClear = false;
        state.clearSince = null;
      }
    }
    // Se observa la retirada incluso al guardar; nunca se dispara estando busy.
    return { state, fire: false };
  }

  if (busy || !detected || now < state.cooldownUntil) {
    state.detectionSince = null;
    return { state, fire: false };
  }

  const corners = frame.corners ?? null;
  if (
    state.detectionSince === null ||
    (corners && state.restingAt && hasMoved(state.restingAt, corners))
  ) {
    state.detectionSince = now;
    state.restingAt = corners;
    state.focusSamples = [];
  }
  const stillFor = now - state.detectionSince;
  let focused = true;
  if (frame.sharpness === null) {
    focused = stillFor >= FIRST_FOCUS_MS;
  } else if (frame.sharpness !== undefined) {
    const samples = [...state.focusSamples, { at: now, value: frame.sharpness }];
    // Se conserva una sola muestra anterior a la ventana, para saber que está completa.
    while (samples[1] && now - samples[1].at >= FOCUS_SETTLE_MS) samples.shift();
    state.focusSamples = samples;
    const settled = settledSharpness(samples, now);
    focused =
      settled !== null &&
      settled >= Math.max(MIN_SHARPNESS, (state.bestSharpness ?? 0) * FOCUS_RATIO) &&
      (state.bestSharpness !== null || stillFor >= FIRST_FOCUS_MS);
    if (focused && settled !== null) {
      state.bestSharpness = Math.max(state.bestSharpness ?? 0, settled);
    }
  }
  if (stillFor < STABLE_MS_NEEDED || (!focused && stillFor < FOCUS_TIMEOUT_MS)) {
    return { state, fire: false };
  }

  // Bloquear antes de avisar al hook evita disparos duplicados antes del rerender.
  state.waitingForClear = true;
  state.detectionSince = null;
  state.clearSince = null;
  state.cooldownUntil = now + COOLDOWN_MS;
  return { state, fire: true };
}
