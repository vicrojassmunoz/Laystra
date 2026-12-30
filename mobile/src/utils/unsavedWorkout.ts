import type { ExerciseDraft, FormTarget } from "../session/SessionContext";
import { WorkoutCreate, WorkoutSetCreate } from "../types/workout";
import { dropSets } from "./drops";
import { parseDecimalInput } from "./number";
import { planFields } from "./plan";
import { loadOf, setupFields } from "./setup";
import { validSupersetGroups } from "./superset";

export type UnsavedDraft = {
  day: string; // YYYY-MM-DD del entreno
  formTarget: FormTarget | null;
  formRows: ExerciseDraft[];
  notes: string;
  clientId: string | null;
  // Los borradores de antes de existir los espacios no lo traen.
  gymId?: number | null;
  segmentStart: number | null;
  lastSetAt: number | null;
};

// El entreno que se guardaría de un borrador olvidado: solo las series con reps.
// Sin series hechas devuelve null. Un peso vacío entra como 0 (se corrige en
// Historial) antes que perder la serie.
export function draftToWorkout(
  draft: UnsavedDraft,
  bodyKg: number | null,
  clientId: string
): (WorkoutCreate & { client_id: string }) | null {
  const done = draft.formRows.map((row) => ({
    row,
    sets: row.sets.filter((s) => /^\d+$/.test(s.reps.trim())),
  }));
  const validGroups = validSupersetGroups(
    done.map(({ row, sets }) => ({
      exerciseId: row.exercise.exercise_id,
      group: row.exercise.superset_group,
      hasSets: sets.length > 0,
    }))
  );
  const sets: WorkoutSetCreate[] = [];
  for (const { row, sets: rowSets } of done) {
    const { unit, equipment, superset_group: group, exercise_id } = row.exercise;
    for (const s of rowSets) {
      const main: WorkoutSetCreate = {
        exercise_id,
        weight: loadOf(s, unit, bodyKg) ?? 0,
        reps: Number(s.reps),
        order: sets.length,
        ...setupFields(s, { unit, equipment }),
        rest_seconds: s.restSeconds ?? null,
        effort: s.warmup ? null : (s.effort ?? null),
        ...planFields(s, unit),
        is_warmup: s.warmup ?? false,
        superset_group: group != null && validGroups.has(group) ? group : null,
      };
      // Como el peso vacío de la serie: a 0 antes que perder la bajada.
      const drops = s.drops
        ?.filter((d) => /^\d+$/.test(d.reps.trim()))
        .map((d) => ({ ...d, weight: parseDecimalInput(d.weight) === null ? "0" : d.weight }));
      sets.push(main, ...(dropSets({ ...s, drops }, main, bodyKg) ?? []));
    }
  }
  if (sets.length === 0) {
    return null;
  }
  const { segmentStart, lastSetAt } = draft;
  return {
    client_id: draft.clientId ?? clientId,
    date: draft.day,
    routine_id: draft.formTarget?.routineId ?? null,
    notes: draft.notes.trim() || null,
    gym_id: draft.gymId ?? null,
    duration_seconds:
      segmentStart !== null && lastSetAt !== null && lastSetAt > segmentStart
        ? Math.round((lastSetAt - segmentStart) / 1000)
        : null,
    sets,
  };
}
