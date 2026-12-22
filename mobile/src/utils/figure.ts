// Qué figura representa cada entreno (ver DESIGN.md). Se deduce del nombre de la
// rutina para no tocar el esquema de datos.
export type Figure = "heracles" | "atenea" | "castor" | "corredor";

const RULES: [Figure, RegExp][] = [
  ["heracles", /pull|tir[oó]n|espalda|b[ií]ceps|dominad/],
  ["atenea", /push|empuj|pecho|hombro|tr[ií]ceps/],
  ["corredor", /leg|pierna|cardio|correr|carrera/],
];
const FALLBACK: Figure[] = ["heracles", "atenea", "corredor"];

// Sin rutina (entreno libre) = Cástor. Un nombre sin pistas recibe siempre la misma.
export function figureFor(routine: { id: number; name: string } | null): Figure {
  if (!routine) {
    return "castor";
  }
  const name = routine.name.toLowerCase();
  return RULES.find(([, rule]) => rule.test(name))?.[0] ?? FALLBACK[routine.id % FALLBACK.length];
}

// La de un entreno guardado. Si su rutina ya no existe, cuenta como libre.
export function workoutFigure(
  routineId: number | null,
  routines: { id: number; name: string }[]
): Figure {
  return figureFor(routines.find((r) => r.id === routineId) ?? null);
}
