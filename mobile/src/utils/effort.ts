// Cuánto ha costado una serie, de 1 a 5 (`workout_sets.effort`). Se pregunta así y no
// con reps en reserva: es más fácil acertar. Opcional: null = sin anotar.
export const EFFORTS = ["Muy fácil", "Fácil", "Bien", "Dura", "Al límite"] as const;

// null también si llega un valor que esta versión no conoce.
export function effortLabel(effort: number | null | undefined): string | null {
  return effort == null ? null : (EFFORTS[effort - 1] ?? null);
}
