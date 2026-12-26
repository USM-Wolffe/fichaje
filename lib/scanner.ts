// Detección de contorno y corrección de perspectiva. Encapsula jscanify y
// OpenCV.js para que el resto de la app no sepa qué librería se usa: si
// mañana cambiamos a otra, sólo se toca este archivo.
//
// OpenCV.js (~8 MB) se carga desde CDN al primer `loadScanner()`. jscanify
// es una dependencia npm liviana (wrapper sobre `window.cv`).
//
// Hay dos detectores: "manual" conserva el contorno más grande de jscanify y
// "auto" usa `findPaper`, que además comprueba que lo encontrado sea papel.

import { measureSharpness, type GrayPatch } from "./sharpness";
import { findPaper, type PaperCv, type PaperMat, type Quad } from "./paper-detection";

const OPENCV_CDN = "https://docs.opencv.org/4.x/opencv.js";
const OPENCV_TIMEOUT_MS = 30_000;
const OPENCV_POLL_MS = 150;
const RESULT_WIDTH = 2400;
const RESULT_HEIGHT = 1600;
const JPEG_QUALITY = 0.92;
// El modo automático analiza el video en vivo reducido; la foto usa todos los píxeles.
const LIVE_SIZE = 960;
// Lado del recorte, en píxeles del video, para medir el enfoque en cada borde.
const FOCUS_PATCH = 96;
// Umbral mínimo de área del cuadrilátero detectado, relativo al frame del
// video. Evita que jscanify confunda un recuadro interno de la ficha (grupo
// de casillas, tabla) con la hoja completa: una casilla nunca supera ~10%
// del frame; la ficha bien encuadrada supera el 30% con holgura.
const MIN_AREA_RATIO = 0.3;

// Tipos mínimos de OpenCV.js y jscanify, sólo de los métodos que usamos.
// Sin `any`: si la API se mueve, fallará el compilador en este archivo.

interface CornerPoint {
  x: number;
  y: number;
}

interface PaperCorners {
  topLeftCorner?: CornerPoint;
  topRightCorner?: CornerPoint;
  bottomLeftCorner?: CornerPoint;
  bottomRightCorner?: CornerPoint;
}

type CvMat = PaperMat;

interface CvNamespace extends PaperCv {
  imread(source: HTMLCanvasElement | HTMLImageElement | HTMLVideoElement): CvMat;
}

interface JScanifyInstance {
  findPaperContour(img: CvMat): CvMat | null;
  getCornerPoints(contour: CvMat): PaperCorners;
  extractPaper(
    image: HTMLCanvasElement,
    resultWidth: number,
    resultHeight: number,
    cornerPoints?: PaperCorners,
  ): HTMLCanvasElement | null;
}

type JScanifyClass = new () => JScanifyInstance;

type WindowWithCv = Window & { cv?: CvNamespace };

export type DetectionMode = "auto" | "manual";

export interface Scanner {
  /** Dibuja el contorno y devuelve sus esquinas como fracción del ancho del video. */
  drawContour(
    video: HTMLVideoElement,
    overlay: HTMLCanvasElement,
    mode: DetectionMode,
  ): Quad | null;
  extractFicha(video: HTMLVideoElement, mode: DetectionMode): Promise<Blob | null>;
  /** Nitidez de los bordes de la ficha; `corners` como los entrega `drawContour`. */
  measureFocus(video: HTMLVideoElement, corners: Quad): number | null;
}

function isCvReady(): boolean {
  if (typeof window === "undefined") return false;
  const cv = (window as WindowWithCv).cv;
  return (
    !!cv &&
    typeof cv.imread === "function" &&
    typeof (cv as { Mat: unknown }).Mat === "function"
  );
}

let openCvPromise: Promise<void> | null = null;

function loadOpenCv(): Promise<void> {
  if (openCvPromise) return openCvPromise;
  openCvPromise = new Promise<void>((resolve, reject) => {
    if (typeof window === "undefined") {
      reject(new Error("OpenCV sólo se puede cargar en el navegador."));
      return;
    }
    if (isCvReady()) {
      resolve();
      return;
    }
    if (!document.querySelector('script[data-opencv="true"]')) {
      const script = document.createElement("script");
      script.src = OPENCV_CDN;
      script.async = true;
      script.dataset.opencv = "true";
      script.onerror = () =>
        reject(new Error("No se pudo descargar OpenCV.js."));
      document.head.appendChild(script);
    }
    const startedAt = Date.now();
    const poll = window.setInterval(() => {
      if (isCvReady()) {
        window.clearInterval(poll);
        resolve();
      } else if (Date.now() - startedAt > OPENCV_TIMEOUT_MS) {
        window.clearInterval(poll);
        reject(new Error("OpenCV.js tardó demasiado en iniciar."));
      }
    }, OPENCV_POLL_MS);
  });
  return openCvPromise;
}

function drawVideoTo(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
  maxSize = Infinity,
): boolean {
  if (video.videoWidth === 0 || video.videoHeight === 0) return false;
  const scale = Math.min(1, maxSize / Math.max(video.videoWidth, video.videoHeight));
  const w = Math.round(video.videoWidth * scale);
  const h = Math.round(video.videoHeight * scale);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;
  ctx.drawImage(video, 0, 0, w, h);
  return true;
}

// Fórmula shoelace sobre un cuadrilátero ordenado TL → TR → BR → BL.
function quadArea(c: Required<PaperCorners>): number {
  const pts = [
    c.topLeftCorner,
    c.topRightCorner,
    c.bottomRightCorner,
    c.bottomLeftCorner,
  ];
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    if (!a || !b) return 0;
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) / 2;
}

function allCorners(c: PaperCorners): c is Required<PaperCorners> {
  return !!(
    c.topLeftCorner &&
    c.topRightCorner &&
    c.bottomLeftCorner &&
    c.bottomRightCorner
  );
}

export async function loadScanner(): Promise<Scanner> {
  await loadOpenCv();
  const mod = (await import("jscanify/client")) as
    | { default: JScanifyClass }
    | JScanifyClass;
  const Cls: JScanifyClass =
    typeof mod === "function" ? mod : (mod as { default: JScanifyClass }).default;
  const jscanify = new Cls();

  // Canvas reutilizable (evita asignar memoria por frame).
  const frameCanvas = document.createElement("canvas");

  // Busca el contorno más grande y devuelve sus 4 corners SÓLO si superan el
  // umbral de área mínima. Devolver `null` aquí significa "no hay hoja
  // detectable que valga la pena" — drawContour deja el overlay limpio y
  // extractFicha cae al respaldo del frame completo.
  function findLargestContour(): Required<PaperCorners> | null {
    const cv = (window as WindowWithCv).cv;
    if (!cv) return null;
    const mat = cv.imread(frameCanvas);
    let contour: CvMat | null = null;
    try {
      contour = jscanify.findPaperContour(mat);
      if (!contour) return null;
      const corners = jscanify.getCornerPoints(contour);
      if (!allCorners(corners)) return null;
      const frameArea = frameCanvas.width * frameCanvas.height;
      if (frameArea === 0) return null;
      if (quadArea(corners) / frameArea < MIN_AREA_RATIO) return null;
      return corners;
    } finally {
      contour?.delete();
      mat.delete();
    }
  }

  function findPaperCorners(): Required<PaperCorners> | null {
    const cv = (window as WindowWithCv).cv;
    if (!cv) return null;
    const mat = cv.imread(frameCanvas);
    try {
      const quad = findPaper(cv, mat);
      if (!quad) return null;
      const [topLeftCorner, topRightCorner, bottomRightCorner, bottomLeftCorner] = quad;
      return { topLeftCorner, topRightCorner, bottomRightCorner, bottomLeftCorner };
    } finally {
      mat.delete();
    }
  }

  function findCorners(mode: DetectionMode): Required<PaperCorners> | null {
    return mode === "auto" ? findPaperCorners() : findLargestContour();
  }

  function drawContour(
    video: HTMLVideoElement,
    overlay: HTMLCanvasElement,
    mode: DetectionMode,
  ): Quad | null {
    if (!drawVideoTo(video, frameCanvas, mode === "auto" ? LIVE_SIZE : Infinity)) return null;
    const w = video.videoWidth;
    const h = video.videoHeight;
    if (overlay.width !== w) overlay.width = w;
    if (overlay.height !== h) overlay.height = h;
    const ctx = overlay.getContext("2d");
    if (!ctx) return null;
    ctx.clearRect(0, 0, w, h);

    const corners = findCorners(mode);
    if (!corners) return null;
    const scale = w / frameCanvas.width;
    const quad = [
      corners.topLeftCorner,
      corners.topRightCorner,
      corners.bottomRightCorner,
      corners.bottomLeftCorner,
    ].map((p) => ({ x: p.x * scale, y: p.y * scale })) as Quad;

    ctx.strokeStyle = "#22d3ee"; // cyan-400: visible sobre cámara y blanco
    ctx.lineWidth = Math.max(4, Math.round(w / 400));
    ctx.beginPath();
    ctx.moveTo(quad[0].x, quad[0].y);
    for (const p of quad.slice(1)) ctx.lineTo(p.x, p.y);
    ctx.closePath();
    ctx.stroke();
    return quad.map((p) => ({ x: p.x / w, y: p.y / w })) as Quad;
  }

  async function extractFicha(
    video: HTMLVideoElement,
    mode: DetectionMode,
  ): Promise<Blob | null> {
    if (!drawVideoTo(video, frameCanvas)) return null;
    const corners = findCorners(mode);
    if (!corners) return null;
    const result = jscanify.extractPaper(
      frameCanvas,
      RESULT_WIDTH,
      RESULT_HEIGHT,
      corners,
    );
    if (!result) return null;
    return new Promise<Blob | null>((resolve, reject) => {
      result.toBlob(
        (blob) =>
          blob
            ? resolve(blob)
            : reject(new Error("No se pudo crear la imagen enderezada.")),
        "image/jpeg",
        JPEG_QUALITY,
      );
    });
  }

  const focusCanvas = document.createElement("canvas");
  focusCanvas.width = FOCUS_PATCH;
  focusCanvas.height = FOCUS_PATCH;

  // Lee del video sin reducir: a 960 px un desenfoque leve no se nota, pero en la
  // foto completa ya emborrona la letra.
  function measureFocus(video: HTMLVideoElement, corners: Quad): number | null {
    const ctx = focusCanvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    const w = video.videoWidth;
    const [tl, tr, br, bl] = corners;
    const patches: GrayPatch[] = [];
    for (const [a, b] of [[tl, tr], [tr, br], [br, bl], [bl, tl]] as const) {
      const x = Math.round(((a.x + b.x) / 2) * w - FOCUS_PATCH / 2);
      const y = Math.round(((a.y + b.y) / 2) * w - FOCUS_PATCH / 2);
      if (x < 0 || y < 0 || x + FOCUS_PATCH > w || y + FOCUS_PATCH > video.videoHeight) continue;
      ctx.drawImage(video, x, y, FOCUS_PATCH, FOCUS_PATCH, 0, 0, FOCUS_PATCH, FOCUS_PATCH);
      const rgba = ctx.getImageData(0, 0, FOCUS_PATCH, FOCUS_PATCH).data;
      const data = new Uint8Array(FOCUS_PATCH * FOCUS_PATCH);
      for (let i = 0; i < data.length; i++) data[i] = rgba[i * 4 + 1] ?? 0;
      patches.push({
        data,
        width: FOCUS_PATCH,
        height: FOCUS_PATCH,
        horizontalEdge: Math.abs(b.x - a.x) > Math.abs(b.y - a.y),
      });
    }
    return measureSharpness(patches);
  }

  return { drawContour, extractFicha, measureFocus };
}
