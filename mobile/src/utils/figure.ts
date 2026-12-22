// Qué figura representa cada entreno (ver DESIGN.md): la elegida en la rutina o, si
// no hay, la que se deduce de su nombre. Mismas claves que schemas/routine.py.
export type Figure = "heracles" | "atenea" | "castor" | "corredor";
const FIGURES: readonly string[] = ["heracles", "atenea", "castor", "corredor"];

type RoutineLike = { id: number; name: string; figure?: string | null };

const RULES: [Figure, RegExp][] = [
  ["heracles", /pull|tir[oó]n|espalda|b[ií]ceps|dominad/],
  ["atenea", /push|empuj|pecho|hombro|tr[ií]ceps/],
  ["corredor", /leg|pierna|cardio|correr|carrera/],
];
const FALLBACK: Figure[] = ["heracles", "atenea", "corredor"];

export function figureFromName(name: string): Figure | null {
  const text = name.toLowerCase();
  return RULES.find(([, rule]) => rule.test(text))?.[0] ?? null;
}

// La elegida a mano, o null. Un backend más nuevo podría mandar una que esta
// versión no tiene: cuenta como no elegida.
export function chosenFigure(routine: RoutineLike): Figure | null {
  const { figure } = routine;
  return figure && FIGURES.includes(figure) ? (figure as Figure) : null;
}

// Sin rutina (entreno libre) = Cástor. Un nombre sin pistas recibe siempre la misma.
export function figureFor(routine: RoutineLike | null): Figure {
  if (!routine) {
    return "castor";
  }
  return chosenFigure(routine) ?? figureFromName(routine.name) ?? FALLBACK[routine.id % FALLBACK.length];
}

// La de un entreno guardado. Si su rutina ya no existe, cuenta como libre.
export function workoutFigure(routineId: number | null, routines: RoutineLike[]): Figure {
  return figureFor(routines.find((r) => r.id === routineId) ?? null);
}
