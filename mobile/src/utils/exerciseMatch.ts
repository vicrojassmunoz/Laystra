import { Exercise } from "../types/exercise";
import { normalizeForSearch } from "./exercisePicker";

// "¿Querías decir…?": parecidos entre nombres de ejercicio tolerando erratas,
// palabras en otro orden y conectores. Solo sugiere: nunca une ejercicios,
// porque "agarre cerrado" o "inclinado" son variantes distintas.
const FILLER = new Set(["a", "al", "con", "de", "del", "el", "en", "la", "las", "los", "y"]);
const MIN_SCORE = 0.5;

function words(text: string): string[] {
  return normalizeForSearch(text)
    .split(/[^a-z0-9ñ]+/)
    .filter((w) => w !== "" && !FILLER.has(w))
    .map((w) => (w.length > 3 ? w.replace(/(es|s)$/, "") : w));
}

// Distancia de edición (Damerau): insertar, borrar, cambiar o trasponer letras.
function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

function sameWord(typed: string, known: string): boolean {
  if (typed === known) return true;
  // A medio escribir: "inclin" ya es "inclinado".
  if (typed.length >= 4 && known.startsWith(typed)) return true;
  const allowed = typed.length >= 8 ? 2 : typed.length >= 4 ? 1 : 0;
  return distance(typed, known) <= allowed;
}

// 0..1: proporción de palabras que coinciden entre los dos nombres.
export function similarity(typed: string, name: string): number {
  const a = words(typed);
  const b = words(name);
  if (a.length === 0 || b.length === 0) return 0;
  const free = [...b];
  let matches = 0;
  for (const word of a) {
    const index = free.findIndex((other) => sameWord(word, other));
    if (index !== -1) {
      free.splice(index, 1);
      matches++;
    }
  }
  return (2 * matches) / (a.length + b.length);
}

export function findSimilar(exercises: Exercise[], typed: string, limit = 3): Exercise[] {
  return exercises
    .map((exercise) => ({ exercise, score: similarity(typed, exercise.name) }))
    .filter((c) => c.score >= MIN_SCORE)
    .sort((x, y) => y.score - x.score)
    .slice(0, limit)
    .map((c) => c.exercise);
}
