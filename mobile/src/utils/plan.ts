import type { SetDraft } from "../components/SupersetBlock";
import { WorkoutSetCreate } from "../types/workout";
import type { DropDraft } from "./drops";

// Objetivo de un ejercicio para hoy: las reps que se buscan en cada serie y cuántas
// bajadas lleva cada una. Vive en el borrador (`target` en series y bajadas) y se guarda con cada serie hecha.
export type Plan = { reps: number[]; drops: number };

// Lo que se buscaba en una serie o bajada, para guardarlo con ella y comparar. En peso
// corporal no hay peso que sugerir.
export function planFields(
  draft: { target?: number; suggested?: number; warmup?: boolean },
  unit: WorkoutSetCreate["unit"]
): Pick<WorkoutSetCreate, "target_reps" | "suggested_weight"> {
  return {
    target_reps: draft.warmup ? null : (draft.target ?? null),
    suggested_weight: draft.warmup || unit === "bw" ? null : (draft.suggested ?? null),
  };
}

export const MAX_PLAN_SETS = 6;
export const MAX_PLAN_DROPS = 3;

const isDone = (draft: { reps: string }) => draft.reps.trim() !== "";
const touched = (set: SetDraft) => isDone(set) || (set.drops?.some(isDone) ?? false);

function plannedDrops(current: DropDraft[] = [], count: number, target: number, nextId: () => number): DropDraft[] {
  return Array.from({ length: count }, (_, i) => ({ id: current[i]?.id ?? nextId(), weight: "", reps: "", target }));
}

// Lo hecho y el calentamiento no se tocan. Las series por hacer se quedan sin peso para
// que se vea el sugerido; sobran las que pasen del plan.
export function applyPlan(sets: SetDraft[], plan: Plan, nextId: () => number): SetDraft[] {
  let position = 0;
  const next = sets.flatMap((set): SetDraft[] => {
    if (set.warmup) return [set];
    const target = plan.reps[position++];
    if (touched(set)) return [set];
    if (target === undefined) return [];
    return [planned(set.id, target, set.drops)];
  });
  for (; position < plan.reps.length; position++) {
    next.push(planned(nextId(), plan.reps[position]));
  }
  return next;

  function planned(id: number, target: number, drops?: DropDraft[]): SetDraft {
    return {
      id,
      weight: "",
      reps: "",
      target,
      ...(plan.drops > 0 ? { drops: plannedDrops(drops, plan.drops, target, nextId) } : {}),
    };
  }
}

// Quita las reps que se buscaban; las series siguen.
export function clearPlan(sets: SetDraft[]): SetDraft[] {
  return sets.map(({ target, ...set }) => {
    if (target === undefined) return set;
    const { drops, ...rest } = set;
    const kept = drops?.filter((d) => isDone(d) || d.weight.trim() !== "" || d.extra).map(({ target: _, ...drop }) => drop);
    return kept?.length ? { ...rest, drops: kept } : rest;
  });
}

// Con qué se abre el formulario: una casilla por serie efectiva, con lo que se busca o ya
// se hizo. Un ejercicio recién añadido (una serie vacía) empieza en tres.
export function planDraft(sets: SetDraft[]): { reps: string[]; drops: number } {
  const working = sets.filter((s) => !s.warmup);
  const reps = working.map((s) => String(s.target ?? s.reps.trim()));
  return {
    reps: reps.length <= 1 && !reps[0] ? ["", "", ""] : reps,
    drops: Math.min(MAX_PLAN_DROPS, Math.max(0, ...working.map((s) => s.drops?.length ?? 0))),
  };
}

// El plan puesto. null = sin objetivo.
export function planOf(sets: SetDraft[]): Plan | null {
  if (!sets.some((s) => !s.warmup && s.target !== undefined)) return null;
  const { reps, drops } = planDraft(sets);
  return { reps: reps.map(Number).filter((n) => n > 0), drops };
}

// "15, 12, 10 y 8 reps, con 2 bajadas"; "4 × 8 reps" si son todas iguales.
export function planSummary({ reps, drops }: Plan): string {
  const same = reps.every((r) => r === reps[0]);
  const list = same
    ? `${reps.length} × ${reps[0]}`
    : `${reps.slice(0, -1).join(", ")} y ${reps[reps.length - 1]}`;
  return `${list} reps${drops > 0 ? `, con ${drops} ${drops === 1 ? "bajada" : "bajadas"}` : ""}`;
}

// Al escribir las reps de una serie, las siguientes que llevaban lo mismo la siguen:
// con "15" basta para todas, y luego se cambia desde la que toque.
export function fillReps(values: string[], index: number, text: string): string[] {
  const old = values[index];
  const next = [...values];
  next[index] = text;
  for (let i = index + 1; i < next.length && next[i] === old; i++) next[i] = text;
  return next;
}
