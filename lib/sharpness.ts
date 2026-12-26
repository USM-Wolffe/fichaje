// Nitidez de la ficha, medida en sus propios bordes. Un borde de papel enfocado
// pasa de claro a oscuro en uno o dos píxeles; desenfocado, en muchos. Así el
// valor no depende de cuánto texto tenga cada ficha.

export interface GrayPatch {
  data: Uint8Array;
  width: number;
  height: number;
  /** `true` si el borde del papel es horizontal en el recorte. */
  horizontalEdge: boolean;
}

// Con menos diferencia entre papel y fondo, el ruido pesa más que el borde.
const MIN_CONTRAST = 30;

function percentile(sorted: number[], p: number): number {
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] ?? 0;
}

function patchSharpness({ data, width, height, horizontalEdge }: GrayPatch): number | null {
  const along = horizontalEdge ? width : height;
  const across = horizontalEdge ? height : width;
  const at = (line: number, pos: number): number =>
    data[horizontalEdge ? pos * width + line : line * width + pos] ?? 0;
  const steps: number[] = [];
  // Cada valor promedia 3 líneas vecinas para bajar el ruido.
  for (let line = 1; line + 1 < along; line += 3) {
    const profile: number[] = [];
    for (let pos = 0; pos < across; pos++) {
      profile.push((at(line - 1, pos) + at(line, pos) + at(line + 1, pos)) / 3);
    }
    let steepest = 0;
    for (let pos = 1; pos < across; pos++) {
      steepest = Math.max(steepest, Math.abs((profile[pos] ?? 0) - (profile[pos - 1] ?? 0)));
    }
    const sorted = profile.sort((a, b) => a - b);
    const contrast = percentile(sorted, 0.95) - percentile(sorted, 0.05);
    if (contrast >= MIN_CONTRAST) steps.push(Math.min(1, steepest / contrast));
  }
  if (steps.length < along / 6) return null;
  return percentile(steps.sort((a, b) => a - b), 0.5);
}

/**
 * De 0 (muy borrosa) a 1 (borde de un píxel). `null` si ningún borde contrasta
 * lo suficiente con el fondo para medirlo.
 */
export function measureSharpness(patches: GrayPatch[]): number | null {
  const values = patches
    .map(patchSharpness)
    .filter((v): v is number => v !== null)
    .sort((a, b) => a - b);
  return values.length > 0 ? percentile(values, 0.5) : null;
}
