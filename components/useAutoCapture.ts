"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Quad } from "@/lib/paper-detection";
import { advanceAutoCapture, initialAutoCaptureState } from "@/lib/auto-capture";

const PREF_KEY = "fichascan.autoCapture";

// Lee/escribe la preferencia auto/manual en localStorage. Si localStorage
// no está disponible (modo privado, cuotas), seguimos en memoria sin crashear.
function readAutoPref(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(PREF_KEY) !== "off";
  } catch {
    return true;
  }
}

function writeAutoPref(value: boolean): void {
  try {
    window.localStorage.setItem(PREF_KEY, value ? "on" : "off");
  } catch {
    // ignorar
  }
}

// Devuelve el estado actual del modo auto y un toggle persistido.
// La lectura ocurre en un useEffect (no en el primer render) para no romper
// la hidratación SSR.
export function useAutoCapturePref(): {
  enabled: boolean;
  toggle: () => void;
} {
  const [enabled, setEnabled] = useState(true);
  useEffect(() => {
    setEnabled(readAutoPref());
  }, []);
  const toggle = useCallback(() => {
    setEnabled((prev) => {
      const next = !prev;
      writeAutoPref(next);
      return next;
    });
  }, []);
  return { enabled, toggle };
}

interface Options {
  enabled: boolean;
  busy: boolean;
  onFire: () => void;
}

interface Result {
  registerFrame: (
    detected: boolean | null,
    corners?: Quad | null,
    sharpness?: number | null,
  ) => void;
  waitingForClear: boolean;
}

// Hook puro: recibe por frame si hay ficha y dónde están sus esquinas, y decide
// cuándo llamar `onFire`. Sin DOM, sin refs externos, sin lógica de cámara.
export function useAutoCapture(opts: Options): Result {
  const { enabled, busy, onFire } = opts;
  const stateRef = useRef(initialAutoCaptureState());
  const [waitingForClear, setWaitingForClear] = useState(false);
  const onFireRef = useRef(onFire);
  onFireRef.current = onFire;

  const registerFrame = useCallback(
    (detected: boolean | null, corners?: Quad | null, sharpness?: number | null) => {
      const previous = stateRef.current;
      const next = advanceAutoCapture(previous, {
        detected, corners, sharpness, enabled, busy, now: performance.now(),
      });
      stateRef.current = next.state;
      if (previous.waitingForClear !== next.state.waitingForClear) {
        setWaitingForClear(next.state.waitingForClear);
      }
      if (next.fire) onFireRef.current();
    },
    [enabled, busy],
  );

  return { registerFrame, waitingForClear };
}
