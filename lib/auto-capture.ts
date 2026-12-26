// Estado temporal independiente de React, cámara, almacenamiento y providers de IA.
export const STABLE_MS_NEEDED = 350;
export const CLEAR_MS_NEEDED = 350;
export const COOLDOWN_MS = 2000;
// Cuánto pueden correrse las esquinas, como fracción del ancho de la imagen, sin
// que la ficha deje de contar como quieta. Tolera el pulso y el ruido de detección.
export const MAX_MOVE = 0.012;

interface Corner {
  x: number;
  y: number;
}

export interface AutoCaptureState {
  waitingForClear: boolean;
  detectionSince: number | null;
  // Posición de la ficha cuando empezó a contar la estabilidad.
  restingAt: readonly Corner[] | null;
  clearSince: number | null;
  cooldownUntil: number;
}

export interface AutoCaptureFrame {
  // null = no hay observación fiable (por ejemplo, falló el detector).
  detected: boolean | null;
  // Esquinas como fracción del ancho; sin ellas no se comprueba movimiento.
  corners?: readonly Corner[] | null;
  enabled: boolean;
  busy: boolean;
  now: number;
}

export function initialAutoCaptureState(): AutoCaptureState {
  return {
    waitingForClear: false,
    detectionSince: null,
    restingAt: null,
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
  }
  if (now - state.detectionSince < STABLE_MS_NEEDED) {
    return { state, fire: false };
  }

  // Bloquear antes de avisar al hook evita disparos duplicados antes del rerender.
  state.waitingForClear = true;
  state.detectionSince = null;
  state.clearSince = null;
  state.cooldownUntil = now + COOLDOWN_MS;
  return { state, fire: true };
}
