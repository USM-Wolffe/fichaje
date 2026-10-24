// Estado temporal independiente de React, cámara, almacenamiento y providers de IA.
export const STABLE_MS_NEEDED = 350;
export const CLEAR_MS_NEEDED = 350;
export const COOLDOWN_MS = 2000;

export interface AutoCaptureState {
  waitingForClear: boolean;
  detectionSince: number | null;
  clearSince: number | null;
  cooldownUntil: number;
}

export interface AutoCaptureFrame {
  // null = no hay observación fiable (por ejemplo, falló el detector).
  detected: boolean | null;
  enabled: boolean;
  busy: boolean;
  now: number;
}

export function initialAutoCaptureState(): AutoCaptureState {
  return {
    waitingForClear: false,
    detectionSince: null,
    clearSince: null,
    cooldownUntil: 0,
  };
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

  state.detectionSince ??= now;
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
