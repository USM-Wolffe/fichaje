const assert = require('node:assert/strict');
const { test } = require('node:test');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

function loadTs(relative) {
  const source = readFileSync(path.join(__dirname, '..', relative), 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', compiled)(require, mod, mod.exports);
  return mod.exports;
}

const { measureSharpness } = loadTs('lib/sharpness.ts');
const { advanceAutoCapture, initialAutoCaptureState } = loadTs('lib/auto-capture.ts');

// Borde de papel en el centro del recorte, con una transición de `blur` píxeles.
function edge(blur, { paper = 230, table = 60, horizontalEdge = true, noise = 0 } = {}) {
  const size = 96;
  const data = new Uint8Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const pos = (horizontalEdge ? y : x) - size / 2;
    const t = Math.max(0, Math.min(1, pos / blur + 0.5));
    data[y * size + x] = table + (paper - table) * t + noise * Math.sin(x * 12.9 + y * 78.2);
  }
  return { data, width: size, height: size, horizontalEdge };
}

test('la nitidez baja al desenfocar, en bordes horizontales y verticales', () => {
  for (const horizontalEdge of [true, false]) {
    const [sharp, soft, blurry] = [1, 4, 12].map((b) => measureSharpness([edge(b, { horizontalEdge })]));
    assert.ok(sharp >= 0.5 && soft < 0.35 && blurry < 0.12, `${sharp} ${soft} ${blurry}`);
  }
});

test('la nitidez casi no depende de la luz ni del ruido', () => {
  const bright = measureSharpness([edge(3)]);
  const dark = measureSharpness([edge(3, { paper: 130, table: 35, noise: 4 })]);
  assert.ok(Math.abs(bright - dark) < 0.08, `${bright} ${dark}`);
});

test('sin contraste entre papel y mesa no se puede medir', () => {
  assert.equal(measureSharpness([edge(1, { paper: 235, table: 220 })]), null);
  assert.equal(measureSharpness([]), null);
});

const CORNERS = [{ x: 0.2, y: 0.2 }, { x: 0.8, y: 0.2 }, { x: 0.8, y: 0.6 }, { x: 0.2, y: 0.6 }];

function player() {
  let state = initialAutoCaptureState();
  const shots = [];
  return {
    shots,
    // sharpness(t) recibe el tiempo desde que llega la ficha.
    card(from, sharpness, until = 5000) {
      for (let t = 0; t < until; t += 50) {
        const next = advanceAutoCapture(state, {
          detected: true, corners: CORNERS, sharpness: sharpness(t), enabled: true, busy: false, now: from + t,
        });
        state = next.state;
        if (next.fire) shots.push(t);
      }
      for (let t = until; t < until + 500; t += 50) {
        state = advanceAutoCapture(state, { detected: false, enabled: true, busy: false, now: from + t }).state;
      }
    },
  };
}

test('espera a que el celular termine de enfocar', () => {
  const p = player();
  const focusing = (t) => t < 900 ? 0.1 : Math.min(0.5, 0.1 + (t - 900) / 1000);
  p.card(0, focusing);
  assert.equal(p.shots.length, 1);
  assert.ok(p.shots[0] >= 1300 + 300 && p.shots[0] <= 1800, String(p.shots[0]));
});

test('en las fichas siguientes no acepta una imagen más borrosa que las anteriores', () => {
  const p = player();
  p.card(0, () => 0.5);
  p.card(10000, (t) => t < 2000 ? 0.2 : 0.48);
  assert.ok(p.shots[1] >= 2400 && p.shots[1] <= 2500, String(p.shots[1]));
});

test('si la siguiente ficha ya llega enfocada no agrega una espera notoria', () => {
  const p = player();
  p.card(0, () => 0.5);
  p.card(10000, () => 0.5);
  assert.ok(p.shots[0] === 1200 && p.shots[1] <= 450, String(p.shots));
});

test('si el celular nunca enfoca, toma la foto igual dentro del plazo del alimentador', () => {
  const p = player();
  p.card(0, () => 0.05);
  assert.deepEqual(p.shots, [3500]);
});

test('si no se puede medir el enfoque, espera un tiempo fijo', () => {
  const p = player();
  p.card(0, () => null);
  assert.deepEqual(p.shots, [1200]);
});
