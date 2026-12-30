// Series de calentamiento: se guardan y se ven, pero no cuentan para volumen,
// récords, progreso ni número de series.
type Draft = { weight: string; warmup?: boolean; extra?: number };

// Etiquetas de las filas de un ejercicio: las efectivas se numeran desde 1.
export function setLabels(sets: { warmup?: boolean }[]): string[] {
  let n = 0;
  return sets.map((s) => (s.warmup ? "Calent." : `Serie ${++n}`));
}

// Lo mismo para el octógono: solo el número.
export function setMarks(sets: { warmup?: boolean }[]): string[] {
  let n = 0;
  return sets.map((s) => (s.warmup ? "" : String(++n)));
}

// Lastre o ayuda que hereda una serie nueva, igual que el peso.
export function lastWorkingExtra(sets: Draft[]): number | undefined {
  return [...sets].reverse().find((s) => !s.warmup)?.extra;
}

// Peso que hereda una serie nueva: el de la última efectiva (nunca el del
// calentamiento).
export function lastWorkingWeight(sets: Draft[]): string {
  for (let i = sets.length - 1; i >= 0; i--) {
    if (!sets[i].warmup) return sets[i].weight;
  }
  return "";
}
