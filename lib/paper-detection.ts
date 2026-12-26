// Detección de la ficha para el modo automático. A diferencia de tomar el
// contorno más grande, comprueba que lo encontrado parezca papel: una rampa o
// una mesa vacías también tienen bordes, pero no son claras respecto a su
// entorno. Función pura (recibe `cv` y la imagen) para poder probarla sin cámara.
//
// Las comparaciones son relativas, nunca con un brillo fijo: la exposición
// automática del celular aclara la imagen cuando la rampa negra queda vacía.

export interface Point {
  x: number;
  y: number;
}

/** Arriba izquierda, arriba derecha, abajo derecha, abajo izquierda. */
export type Quad = [Point, Point, Point, Point];

export interface PaperMat {
  readonly rows: number;
  readonly cols: number;
  readonly data: Uint8Array;
  readonly data32S: Int32Array;
  delete(): void;
}

interface PaperMatVector {
  size(): number;
  get(index: number): PaperMat;
  delete(): void;
}

/** Parte de OpenCV.js que se usa aquí. */
export interface PaperCv {
  Mat: new () => PaperMat;
  MatVector: new () => PaperMatVector;
  Size: new (width: number, height: number) => object;
  resize(src: PaperMat, dst: PaperMat, size: object, fx: number, fy: number, mode: number): void;
  cvtColor(src: PaperMat, dst: PaperMat, code: number): void;
  GaussianBlur(src: PaperMat, dst: PaperMat, size: object, sigma: number): void;
  Canny(src: PaperMat, dst: PaperMat, low: number, high: number): void;
  threshold(src: PaperMat, dst: PaperMat, value: number, max: number, mode: number): number;
  findContours(src: PaperMat, contours: PaperMatVector, hierarchy: PaperMat, mode: number, method: number): void;
  contourArea(contour: PaperMat): number;
  convexHull(contour: PaperMat, hull: PaperMat): void;
  COLOR_RGBA2GRAY: number;
  INTER_AREA: number;
  THRESH_BINARY: number;
  THRESH_OTSU: number;
  RETR_LIST: number;
  CHAIN_APPROX_SIMPLE: number;
}

// Copia de trabajo en grises. `data` se guarda aparte porque en OpenCV.js cada
// lectura de `mat.data` crea una vista nueva, y aquí se leen miles de píxeles.
interface GrayFrame {
  data: Uint8Array;
  cols: number;
  rows: number;
}

const WORK_SIZE = 960;
// Desde esta área se acepta una ficha cuyos cuatro bordes contrastan con el
// fondo. En el alimentador ocupa entre 25 % y 45 % de la imagen.
const MIN_AREA_CONTRAST = 0.15;
// Sin ese contraste (ficha blanca sobre mesa blanca) se exige más área, para no
// confundir una tabla impresa con la hoja.
const MIN_AREA_PLAIN = 0.3;
const EDGE_THRESHOLDS = [[50, 200], [20, 60]] as const;
const MIN_EDGE_CONTRAST = 1.35;
const MIN_WHITENESS = 0.75;
const MIN_FILL = 0.88;
// 21 × 14 cm es 1,5; el margen admite la perspectiva de una foto inclinada.
const MIN_ASPECT = 1.15;
const MAX_ASPECT = 2;

function dist(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function median(values: number[]): number {
  values.sort((a, b) => a - b);
  return values[values.length >> 1] ?? 0;
}

/** Los cuatro lados en orden: arriba, derecha, abajo, izquierda. */
function sidesOf([tl, tr, br, bl]: Quad): [Point, Point][] {
  return [[tl, tr], [tr, br], [br, bl], [bl, tl]];
}

function area(quad: Quad): number {
  let sum = 0;
  for (const [a, b] of sidesOf(quad)) sum += a.x * b.y - b.x * a.y;
  return Math.abs(sum) / 2;
}

// El punto más lejano del centro en cada cuadrante, igual que jscanify.
function cornersOf(coords: Int32Array): Quad | null {
  const points: Point[] = [];
  for (let i = 0; i + 1 < coords.length; i += 2) {
    points.push({ x: coords[i] ?? 0, y: coords[i + 1] ?? 0 });
  }
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const center = {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    y: (Math.min(...ys) + Math.max(...ys)) / 2,
  };
  const farthest = (left: boolean, top: boolean): Point | null => {
    let best: Point | null = null;
    for (const p of points) {
      if (p.x < center.x !== left || p.y < center.y !== top) continue;
      if (!best || dist(p, center) > dist(best, center)) best = p;
    }
    return best;
  };
  const tl = farthest(true, true);
  const tr = farthest(false, true);
  const br = farthest(false, false);
  const bl = farthest(true, false);
  return tl && tr && br && bl ? [tl, tr, br, bl] : null;
}

function hasCardShape(q: Quad): boolean {
  const width = (dist(q[0], q[1]) + dist(q[3], q[2])) / 2;
  const height = (dist(q[0], q[3]) + dist(q[1], q[2])) / 2;
  const aspect = width / height;
  return aspect >= MIN_ASPECT && aspect <= MAX_ASPECT;
}

// Lados pegados al borde de la imagen. Con dos o más cortados no hay una ficha
// completa que fotografiar, y puede ser el cuerpo de la máquina.
function cutSides(q: Quad, frame: GrayFrame): number {
  const m = 2;
  return [
    q[0].y <= m && q[1].y <= m,
    q[1].x >= frame.cols - 1 - m && q[2].x >= frame.cols - 1 - m,
    q[2].y >= frame.rows - 1 - m && q[3].y >= frame.rows - 1 - m,
    q[3].x <= m && q[0].x <= m,
  ].filter(Boolean).length;
}

// Cuánto más claro es el papel que lo que tiene justo afuera, lado por lado.
// `null` = ese lado queda fuera de la imagen.
function edgeContrast(gray: GrayFrame, q: Quad): (number | null)[] {
  const offset = Math.max(4, dist(q[0], q[1]) * 0.02);
  return sidesOf(q).map(([a, b]) => {
    const len = dist(a, b);
    // Normal hacia afuera (los vértices van en sentido horario en pantalla).
    const nx = (b.y - a.y) / len;
    const ny = -(b.x - a.x) / len;
    const inside: number[] = [];
    const outside: number[] = [];
    for (let s = 0; s <= 40; s++) {
      const t = 0.08 + (0.84 * s) / 40;
      const x = a.x + (b.x - a.x) * t;
      const y = a.y + (b.y - a.y) * t;
      for (const sign of [-1, 1]) {
        const px = Math.round(x + nx * offset * sign);
        const py = Math.round(y + ny * offset * sign);
        if (px < 0 || py < 0 || px >= gray.cols || py >= gray.rows) continue;
        (sign < 0 ? inside : outside).push(gray.data[py * gray.cols + px] ?? 0);
      }
    }
    if (outside.length < 21 || inside.length < 21) return null;
    return (median(inside) + 1) / (median(outside) + 1);
  });
}

function percentile(gray: GrayFrame, p: number): number {
  const sorted = gray.data.slice().sort();
  return sorted[Math.floor(sorted.length * p)] ?? 255;
}

function interiorBrightness(gray: GrayFrame, q: Quad): number {
  const values: number[] = [];
  for (let i = 1; i < 20; i++) {
    for (let j = 1; j < 20; j++) {
      const u = i / 20;
      const v = j / 20;
      const x = (q[0].x * (1 - u) + q[1].x * u) * (1 - v) + (q[3].x * (1 - u) + q[2].x * u) * v;
      const y = (q[0].y * (1 - u) + q[1].y * u) * (1 - v) + (q[3].y * (1 - u) + q[2].y * u) * v;
      values.push(gray.data[Math.round(y) * gray.cols + Math.round(x)] ?? 0);
    }
  }
  return median(values);
}

/**
 * Esquinas de la ficha en píxeles de `image` (RGBA), o `null` si no hay ninguna.
 */
export function findPaper(cv: PaperCv, image: PaperMat): Quad | null {
  const scale = Math.min(1, WORK_SIZE / Math.max(image.cols, image.rows));
  const small = new cv.Mat();
  const gray = new cv.Mat();
  const mask = new cv.Mat();
  const hierarchy = new cv.Mat();
  const hull = new cv.Mat();
  try {
    const size = new cv.Size(Math.round(image.cols * scale), Math.round(image.rows * scale));
    cv.resize(image, small, size, 0, 0, cv.INTER_AREA);
    cv.cvtColor(small, gray, cv.COLOR_RGBA2GRAY);
    cv.GaussianBlur(gray, gray, new cv.Size(3, 3), 0);
    const frameArea = gray.rows * gray.cols;
    const frame: GrayFrame = { data: gray.data.slice(), cols: gray.cols, rows: gray.rows };
    const white = percentile(frame, 0.95);

    let contrasted: Quad | null = null;
    let plain: Quad | null = null;

    const inspect = (allowPlain: boolean): void => {
      const contours = new cv.MatVector();
      try {
        cv.findContours(mask, contours, hierarchy, cv.RETR_LIST, cv.CHAIN_APPROX_SIMPLE);
        for (let i = 0; i < contours.size(); i++) {
          const contour = contours.get(i);
          try {
            if (contour.rows < 4) continue;
            cv.convexHull(contour, hull);
            const hullArea = cv.contourArea(hull);
            if (hullArea < frameArea * MIN_AREA_CONTRAST * MIN_FILL) continue;
            const quad = cornersOf(hull.data32S);
            if (!quad || !hasCardShape(quad)) continue;
            const quadArea = area(quad);
            const ratio = quadArea / frameArea;
            const fill = hullArea / quadArea;
            if (cutSides(quad, frame) > 1) continue;
            if (ratio < MIN_AREA_CONTRAST || fill < MIN_FILL || fill > 1 / MIN_FILL) continue;

            const sides = edgeContrast(frame, quad);
            const visible = sides.filter((s): s is number => s !== null);
            const allClear = visible.every((s) => s >= MIN_EDGE_CONTRAST);
            const isWhite = interiorBrightness(frame, quad) >= white * MIN_WHITENESS;
            // Con un lado cortado se exige además que sea grande y blanca.
            if (allClear && (visible.length === 4 || (ratio >= MIN_AREA_PLAIN && isWhite))) {
              if (!contrasted || quadArea > area(contrasted)) contrasted = quad;
            } else if (
              allowPlain &&
              ratio >= MIN_AREA_PLAIN &&
              cv.contourArea(contour) >= quadArea * MIN_FILL &&
              isWhite &&
              visible.filter((s) => s < 0.9).length <= 1
            ) {
              if (!plain || quadArea > area(plain)) plain = quad;
            }
          } finally {
            contour.delete();
          }
        }
      } finally {
        contours.delete();
      }
    };

    // Zonas claras: funciona aunque algo toque el borde de la ficha.
    cv.threshold(gray, mask, 0, 255, cv.THRESH_BINARY + cv.THRESH_OTSU);
    inspect(false);
    // Bordes en color: funciona cuando el fondo es casi tan claro como el papel.
    // Si no basta, se repite con más sensibilidad.
    for (const [low, high] of EDGE_THRESHOLDS) {
      if (contrasted || plain) break;
      cv.Canny(small, mask, low, high);
      cv.GaussianBlur(mask, mask, new cv.Size(3, 3), 0);
      cv.threshold(mask, mask, 0, 255, cv.THRESH_BINARY + cv.THRESH_OTSU);
      inspect(true);
    }

    const found = (contrasted ?? plain) as Quad | null;
    if (!found) return null;
    const sx = image.cols / gray.cols;
    const sy = image.rows / gray.rows;
    return found.map((p) => ({ x: p.x * sx, y: p.y * sy })) as Quad;
  } finally {
    for (const mat of [small, gray, mask, hierarchy, hull]) mat.delete();
  }
}
