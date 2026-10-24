const assert = require('node:assert/strict');
const { test } = require('node:test');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

// Ejecuta la lógica TypeScript real sin añadir un framework de tests ni compilar la app.
function loadTs(relative, dependencies = {}) {
  const source = readFileSync(path.join(__dirname, '..', relative), 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const mod = { exports: {} };
  const resolve = (name) => dependencies[name] ?? require(name);
  new Function('require', 'module', 'exports', compiled)(resolve, mod, mod.exports);
  return mod.exports;
}

const core = loadTs('lib/auto-capture.ts');

function scanner() {
  let state = core.initialAutoCaptureState();
  let count = 0;
  return {
    frame(now, detected = true, options = {}) {
      const next = core.advanceAutoCapture(state, { now, detected, enabled: true, busy: false, ...options });
      state = next.state;
      if (next.fire) count++;
      return next.fire;
    },
    get state() { return state; },
    get count() { return count; },
  };
}

test('captura sólo después de 350 ms continuos, incluso si el reloj parte en cero', () => {
  const s = scanner();
  assert.equal(s.frame(0), false);
  assert.equal(s.frame(349), false);
  assert.equal(s.frame(350), true);
});

test('una ficha inmóvil por 30 segundos genera exactamente una captura', () => {
  const s = scanner();
  for (let t = 0; t <= 30000; t += 50) s.frame(t);
  assert.equal(s.count, 1);
  assert.equal(s.state.waitingForClear, true);
});

test('una pérdida de detección de 349 ms no rearma la captura', () => {
  const s = scanner();
  s.frame(0); s.frame(350);
  s.frame(3000, false); s.frame(3349, false);
  for (let t = 3350; t < 10000; t += 50) s.frame(t);
  assert.equal(s.count, 1);
});

test('una ausencia interrumpida debe empezar de nuevo desde cero', () => {
  const s = scanner();
  s.frame(0); s.frame(350);
  s.frame(3000, false); s.frame(3300, true); s.frame(3400, false);
  s.frame(3749, false);
  assert.equal(s.state.waitingForClear, true);
  s.frame(3750, false);
  assert.equal(s.state.waitingForClear, false);
});

test('la siguiente ficha dispara una vez tras retirada estable y nueva estabilidad', () => {
  const s = scanner();
  s.frame(0); s.frame(350);
  s.frame(2400, false); s.frame(2750, false);
  s.frame(2800); assert.equal(s.frame(3149), false);
  assert.equal(s.frame(3150), true);
  s.frame(7000);
  assert.equal(s.count, 2);
});

test('retirar una ficha no elimina el cooldown de 2000 ms', () => {
  const s = scanner();
  s.frame(0); s.frame(350);
  s.frame(400, false); s.frame(750, false);
  for (let t = 800; t < 2350; t += 50) assert.equal(s.frame(t), false);
  s.frame(2350); assert.equal(s.frame(2699), false);
  assert.equal(s.frame(2700), true);
});

test('busy no acumula estabilidad para disparar al terminar el guardado', () => {
  const s = scanner();
  s.frame(0); s.frame(350, true, { busy: true });
  s.frame(1000); assert.equal(s.frame(1349), false);
  assert.equal(s.frame(1350), true);
});

test('puede observar retirada mientras guarda, pero no dispara estando busy', () => {
  const s = scanner();
  s.frame(0); s.frame(350);
  s.frame(400, false, { busy: true }); s.frame(750, false, { busy: true });
  assert.equal(s.state.waitingForClear, false);
  s.frame(3000, true, { busy: true });
  s.frame(4000); assert.equal(s.frame(4350), true);
});

test('alternar auto/manual no permite recapturar la misma ficha', () => {
  const s = scanner();
  s.frame(0); s.frame(350);
  s.frame(4000, true, { enabled: false });
  s.frame(5000); s.frame(5350); s.frame(10000);
  assert.equal(s.count, 1);
  assert.equal(s.state.waitingForClear, true);
});

test('detección interrumpida antes del primer disparo exige estabilidad nueva', () => {
  const s = scanner();
  s.frame(0); s.frame(300, false); s.frame(400);
  assert.equal(s.frame(749), false);
  assert.equal(s.frame(750), true);
});

test('no muta el estado de entrada', () => {
  const input = Object.freeze(core.initialAutoCaptureState());
  core.advanceAutoCapture(input, { now: 0, detected: true, enabled: true, busy: false });
  assert.equal(input.detectionSince, null);
});

test('un error de detector no cuenta como ausencia ni prolonga una ausencia previa', () => {
  const s = scanner();
  s.frame(0); s.frame(350);
  s.frame(3000, false); s.frame(3300, null); s.frame(3400, false);
  assert.equal(s.state.waitingForClear, true);
  s.frame(3749, false);
  assert.equal(s.state.waitingForClear, true);
  s.frame(3750, false);
  assert.equal(s.state.waitingForClear, false);
});

test('un error del detector interrumpe la estabilidad antes del primer disparo', () => {
  const s = scanner();
  s.frame(0); s.frame(300, null); s.frame(400);
  assert.equal(s.frame(749), false);
  assert.equal(s.frame(750), true);
});

const Controls = loadTs('components/CaptureControls.tsx').default;
const { renderToStaticMarkup } = require('react-dom/server');
const React = require('react');
function controls(overrides = {}) {
  return renderToStaticMarkup(React.createElement(Controls, {
    prepWaiting: false, guardando: false, totalGuardadas: 0, capturadasSesion: 0,
    flash: false, fallbackNotice: '', autoEnabled: true, waitingForClear: true,
    captureError: false, onToggleAuto() {}, onCapturar() {}, ...overrides,
  }));
}

test('tras la captura informa que debe retirarse la ficha', () => {
  assert.match(controls(), /Retira la ficha para escanear la siguiente/);
  assert.match(controls(), /role="status"/);
});

test('si falla el guardado pide reintentar y no indica retirar una ficha sin guardar', () => {
  const html = controls({ captureError: true });
  assert.match(html, /No se guardó la ficha. Activa Manual para reintentar/);
  assert.doesNotMatch(html, /Retira la ficha/);
});

test('el aviso de retirada no se muestra en manual, ocupado o antes de capturar', () => {
  for (const opts of [{ autoEnabled: false }, { guardando: true }, { waitingForClear: false }]) {
    assert.doesNotMatch(controls(opts), /Retira la ficha/);
  }
});

test('el hook entrega una sola notificación y conserva la espera entre frames', () => {
  let clock = 0;
  let calls = 0;
  const waitingStates = [];
  const react = {
    useRef: (current) => ({ current }),
    useState: (value) => [value, (next) => waitingStates.push(next)],
    useCallback: (callback) => callback,
    useEffect: () => {},
  };
  const hook = loadTs('components/useAutoCapture.ts', { react, '@/lib/auto-capture': core });
  const originalNow = performance.now;
  Object.defineProperty(performance, 'now', { configurable: true, value: () => clock });
  try {
    const { registerFrame } = hook.useAutoCapture({ enabled: true, busy: false, onFire: () => calls++ });
    for (clock = 0; clock <= 10000; clock += 50) registerFrame(true);
    assert.equal(calls, 1);
    assert.deepEqual(waitingStates, [true]);
    clock = 10100; registerFrame(false);
    clock = 10450; registerFrame(false);
    assert.deepEqual(waitingStates, [true, false]);
  } finally {
    Object.defineProperty(performance, 'now', { configurable: true, value: originalNow });
  }
});
