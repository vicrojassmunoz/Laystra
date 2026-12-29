import type { SetDraft } from "../components/SupersetBlock";
import { WorkoutSetCreate } from "../types/workout";
import { parseDecimalInput } from "./number";
import { planFields } from "./plan";
import { parseReps } from "./pr";

// Dropsets: bajar el peso y seguir sin descansar. En el formulario las bajadas van
// dentro de su serie; en el backend son filas `is_drop` justo detrás de ella. Suman
// volumen, pero no cuentan como serie ni dan récords.
export type DropDraft = { id: number; weight: string; reps: string; target?: number; suggested?: number };

const isDone = (draft: { reps: string }) => draft.reps.trim() !== "";

// Bajada nueva para la serie `index`: hereda el peso de la misma bajada de la serie
// anterior, si la hubo. planned: sigue el objetivo de la serie (en Historial, no).
export function newDrop(sets: SetDraft[], index: number, nextId: () => number, planned = true): DropDraft {
  const position = sets[index]?.drops?.length ?? 0;
  // Con objetivo, el peso sale de la sugerencia.
  const target = planned ? sets[index]?.target : undefined;
  if (target !== undefined) return { id: nextId(), weight: "", reps: "", target };
  for (let i = index - 1; i >= 0; i--) {
    const weight = sets[i].drops?.[position]?.weight;
    if (weight) return { id: nextId(), weight, reps: "" };
  }
  return { id: nextId(), weight: "", reps: "" };
}

// Bajadas de una serie añadida: las de la última efectiva, con su peso y sin reps.
export function inheritedDrops(sets: SetDraft[], nextId: () => number): Pick<SetDraft, "drops"> {
  const last = [...sets].reverse().find((s) => !s.warmup);
  return last?.drops?.length ? { drops: last.drops.map(({ suggested: _, ...d }) => ({ ...d, id: nextId(), reps: "" })) } : {};
}

// La última serie efectiva hecha: la única que ofrece "Añadir bajada" en Sesión. -1 si no hay.
export function lastDoneIndex(sets: SetDraft[]): number {
  for (let i = sets.length - 1; i >= 0; i--) {
    if (!sets[i].warmup && isDone(sets[i])) return i;
  }
  return -1;
}

export function hasDoneDrops(set: SetDraft): boolean {
  return set.drops?.some(isDone) ?? false;
}

// ¿Se acaban de apuntar las reps de una bajada? El descanso cuenta desde la última.
export function dropJustDone(before: DropDraft[] = [], after: DropDraft[] = []): boolean {
  return after.some((drop) => isDone(drop) && !before.some((d) => d.id === drop.id && isDone(d)));
}

// Las filas que se guardan detrás de `main`. Sin reps no hay bajada; null = alguna con
// peso o reps que no valen. `bodyKg` es el peso de las series de peso corporal.
export function dropSets(set: SetDraft, main: WorkoutSetCreate, bodyKg: number | null): WorkoutSetCreate[] | null {
  const rows: WorkoutSetCreate[] = [];
  for (const drop of set.drops ?? []) {
    if (!isDone(drop)) continue;
    const typed = parseDecimalInput(drop.weight);
    const weight = main.unit === "bw" ? (bodyKg ?? typed ?? 0) : typed;
    const reps = parseReps(drop.reps);
    if (weight === null || reps === null) return null;
    rows.push({ ...main, weight, reps, order: main.order + rows.length + 1, rest_seconds: null, effort: null, ...planFields(drop, main.unit), is_drop: true });
  }
  return rows;
}

// Cambia el peso escrito de una serie y de sus bajadas (cambio de unidad).
export function mapWeights(set: SetDraft, change: (weight: string) => string): SetDraft {
  const changed = <T extends { weight: string; suggested?: number }>({ suggested, ...draft }: T) => ({
    ...draft,
    weight: change(draft.weight),
    ...(suggested === undefined ? {} : { suggested: parseDecimalInput(change(String(suggested))) ?? undefined }),
  });
  const next: SetDraft = changed(set);
  return set.drops ? { ...next, drops: set.drops.map(changed) } : next;
}

// Guarda en cada bajada recién apuntada el peso que se le sugería.
export function withSuggested(before: DropDraft[] = [], after: DropDraft[], offered: (number | null)[] = []): DropDraft[] {
  return after.map((drop, i) => {
    const weight = offered[i];
    const wasDone = before.some((d) => d.id === drop.id && isDone(d));
    return weight != null && isDone(drop) && !wasDone ? { ...drop, suggested: weight } : drop;
  });
}
