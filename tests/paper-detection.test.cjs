const assert = require('node:assert/strict');
const { test, before } = require('node:test');
const { readFileSync } = require('node:fs');
const { gunzipSync } = require('node:zlib');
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

const { findPaper } = loadTs('lib/paper-detection.ts');
const { advanceAutoCapture, initialAutoCaptureState } = loadTs('lib/auto-capture.ts');

// jscanify trae una copia de OpenCV.js: sirve para probar sin red ni dependencias nuevas.
const cv = require(path.join(__dirname, '..', 'node_modules', 'jscanify', 'src', 'opencv.js'));
before(() => cv.Mat ? undefined : new Promise((resolve) => { cv.onRuntimeInitialized = resolve; }));

// Imágenes simuladas (no fotos) de la cámara del alimentador, en grises y a 640 px.
const DIR = path.join(__dirname, 'fixtures', 'alimentador');
const CASES = JSON.parse(readFileSync(path.join(DIR, 'casos.json'), 'utf8'));

function image(width, height, fill) {
  const pixels = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) pixels[y * width + x] = fill(x, y);
  return { width, height, pixels };
}

function loadCase(c) {
  return {
    width: c.ancho, height: c.alto,
    pixels: new Uint8Array(gunzipSync(readFileSync(path.join(DIR, `${c.nombre}.gray.gz`)))),
  };
}

function detect({ width, height, pixels }) {
  const mat = new cv.Mat(height, width, cv.CV_8UC4);
  const rgba = new Uint8Array(width * height * 4);
  pixels.forEach((v, i) => rgba.fill(v, i * 4, i * 4 + 3).fill(255, i * 4 + 3, i * 4 + 4));
  mat.data.set(rgba);
  try { return findPaper(cv, mat); } finally { mat.delete(); }
}

function assertCorners(found, expected, tolerance) {
  assert.ok(found, 'no detectó la ficha');
  found.forEach((p, i) => {
    const error = Math.hypot(p.x - expected[i][0], p.y - expected[i][1]);
    assert.ok(error <= tolerance, `esquina ${i} a ${error.toFixed(1)} px`);
  });
}

// La exposición automática del celular aclara la imagen hasta un gris medio.
function autoExposed(img) {
  const mean = img.pixels.reduce((a, b) => a + b, 0) / img.pixels.length;
  return { ...img, pixels: img.pixels.map((v) => Math.min(255, (v * 118) / mean)) };
}

for (const c of CASES) {
  test(`alimentador ${c.nombre}: ${c.esquinas ? 'encuentra la ficha' : 'no ve ficha'}`, () => {
    const original = loadCase(c);
    for (const img of [original, autoExposed(original)]) {
      if (c.esquinas) assertCorners(detect(img), c.esquinas, 4);
      else assert.equal(detect(img), null);
    }
  });
}

const insideCard = (x, y) => x >= 70 && x < 570 && y >= 70 && y < 403;
const CARD = [[70, 70], [570, 70], [570, 403], [70, 403]];

test('a mano: encuentra una ficha con tabla impresa sobre madera, mesa oscura y mesa gris', () => {
  for (const table of [150, 40, 200]) {
    const img = image(640, 480, (x, y) => {
      if (!insideCard(x, y)) return table;
      const line = x > 90 && x < 550 && y > 130 && y < 390 && (y % 32 < 2 || x === 91 || x === 549);
      return line ? 90 : 238;
    });
    assertCorners(detect(img), CARD, 5);
  }
});

test('una superficie oscura con forma de ficha no es papel', () => {
  assert.equal(detect(image(640, 480, (x, y) => insideCard(x, y) ? 70 : 225)), null);
});

test('papel cortado por dos bordes de la imagen no es una ficha completa', () => {
  assert.equal(detect(image(640, 480, (x, y) => x < 520 && y < 380 ? 238 : 60)), null);
});

const at = (y) => [{ x: 0.2, y }, { x: 0.8, y }, { x: 0.8, y: y + 0.4 }, { x: 0.2, y: y + 0.4 }];

function player() {
  let state = initialAutoCaptureState();
  const shots = [];
  return {
    shots,
    play(from, to, corners) {
      for (let now = from; now < to; now += 50) {
        const c = corners(now);
        const next = advanceAutoCapture(state, { now, detected: c !== null, corners: c, enabled: true, busy: false });
        state = next.state;
        if (next.fire) shots.push(now);
      }
    },
  };
}

test('no dispara mientras la ficha se mueve, y dispara 350 ms después de quedar quieta', () => {
  const p = player();
  p.play(0, 1000, (now) => at(-0.2 + now / 2500));
  assert.deepEqual(p.shots, []);
  p.play(1000, 3000, () => at(0.2));
  assert.equal(p.shots.length, 1);
  assert.ok(p.shots[0] >= 1300 && p.shots[0] <= 1400, String(p.shots[0]));
});

test('un deslizamiento lento tampoco cuenta como ficha quieta', () => {
  const p = player();
  p.play(0, 3000, (now) => at(now / 20000));
  assert.deepEqual(p.shots, []);
});

test('el pulso de la mano y el ruido de detección no impiden la foto', () => {
  const p = player();
  p.play(0, 1000, (now) => at(0.2 + 0.004 * Math.sin(now)));
  assert.deepEqual(p.shots, [350]);
});

test('recambio del alimentador: una foto por ficha', () => {
  const p = player();
  for (let n = 0; n < 5; n++) {
    const t = n * 3600;
    p.play(t, t + 1200, () => null);
    p.play(t + 1200, t + 1500, (now) => at(-0.1 + (now - t - 1200) / 1000));
    p.play(t + 1500, t + 3600, () => at(0.2));
  }
  assert.equal(p.shots.length, 5);
});
