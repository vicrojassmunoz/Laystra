import type { SetDraft } from "../components/SupersetBlock";
import type { DropDraft } from "./drops";
import type { ExerciseDraft } from "../session/SessionContext";
import { Exercise, WeightUnit } from "../types/exercise";
import { Workout, WorkoutSet } from "../types/workout";
import { Equipment, isPair } from "./equipment";
import { num } from "./format";
import { parseDecimalInput } from "./number";
import { convertWeight, toKg } from "./weightUnit";

// De qué manera se hace un ejercicio ese día. El peso corporal es una más, sin equipo.
export type Setup = { unit: WeightUnit; equipment: Equipment | null };

// Los pesos solo se comparan dentro de la misma manera (igual que set_kind en
// backend/app/units.py): 23 kg en máquina no son más que dos mancuernas de 10.
export const kindOf = (unit: string, equipment: string | null | undefined) => (unit === "bw" ? "bw" : (equipment ?? ""));
export const kindKey = (exerciseId: number, unit: string, equipment: string | null | undefined) =>
  `${exerciseId}|${kindOf(unit, equipment)}`;

export function setupOf(set: Pick<WorkoutSet, "unit" | "equipment">, exercise: Exercise | undefined): Setup {
  const unit = set.unit ?? exercise?.unit ?? "kg";
  // Ausente en copias sin conexión de una versión anterior.
  const equipment = set.equipment === undefined ? (exercise?.equipment ?? null) : set.equipment;
  return { unit, equipment: unit === "bw" ? null : equipment };
}

// Lo que compara un récord de peso (mark_kg en backend/app/units.py). En peso corporal, el
// lastre o la ayuda: pesar más en la báscula no es una marca.
export const markKg = (weight: number, unit: string, extra: number | null | undefined) =>
  unit === "bw" ? (extra ?? 0) : toKg(weight, unit);

const lastWith = (exercise: Exercise, workouts: Workout[]) =>
  workouts
    .filter((w) => w.sets.some((s) => s.exercise_id === exercise.id))
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);

// Cómo se suele hacer: como la última vez en este espacio. Si aquí no se ha hecho, lo que
// diga el ejercicio y, si no dice nada, como la última vez en cualquiera.
export function usualSetup(exercise: Exercise, workouts: Workout[], gymId: number | null): Setup {
  const own: Setup = { unit: exercise.unit, equipment: exercise.unit === "bw" ? null : (exercise.equipment ?? null) };
  const past = lastWith(exercise, workouts);
  const here = gymId === null ? past[0] : past.find((w) => w.gym_id === gymId);
  if (!here && (own.unit === "bw" || own.equipment !== null)) return own;
  const last = here ?? past[0];
  const sets = last?.sets.filter((s) => s.exercise_id === exercise.id) ?? [];
  const set = [...sets].reverse().find((s) => !s.is_warmup) ?? sets[0];
  if (!set) return own;
  const done = setupOf(set, exercise);
  if (done.unit === "bw") return done;
  // Apuntado sin equipo no dice nada: manda el ejercicio.
  if (done.equipment === null) return own;
  return { unit: exercise.unit === "bw" ? done.unit : exercise.unit, equipment: done.equipment };
}

const started = (row: ExerciseDraft) =>
  row.sets.some((s) => s.weight.trim() !== "" || s.reps.trim() !== "" || s.extra !== undefined);

// Pone la manera habitual en lo que aún no se ha empezado ni elegido a mano. Con algo
// escrito no se toca: cambiaría lo que significa. Sin cambios devuelve las mismas filas.
export function withUsualSetups(
  rows: ExerciseDraft[],
  exerciseById: Map<number, Exercise>,
  workouts: Workout[],
  gymId: number | null
): ExerciseDraft[] {
  let changed = false;
  const next = rows.map((row) => {
    const exercise = exerciseById.get(row.exercise.exercise_id);
    if (!exercise) return row;
    const fixed = row.exercise.chosen || started(row);
    // Un borrador de antes de esto no trae el equipo.
    if (fixed && row.exercise.equipment !== undefined) return row;
    const setup: Setup = fixed
      ? { unit: row.exercise.unit, equipment: row.exercise.unit === "bw" ? null : (exercise.equipment ?? null) }
      : usualSetup(exercise, workouts, gymId);
    if (row.exercise.unit === setup.unit && row.exercise.equipment === setup.equipment) return row;
    changed = true;
    return { ...row, exercise: { ...row.exercise, ...setup } };
  });
  return changed ? next : rows;
}

type Draft = { weight: string; extra?: number };

// Lo que se mueve en una serie: lo escrito o, en peso corporal, el cuerpo con su lastre o su
// ayuda. null = sin peso.
export function loadOf(draft: Draft, unit: string, bodyKg: number | null): number | null {
  if (unit !== "bw") return parseDecimalInput(draft.weight);
  return bodyKg === null ? null : Math.max(0, Math.round((bodyKg + (draft.extra ?? 0)) * 100) / 100);
}

// Los campos con los que se guarda.
export const setupFields = (draft: Draft, { unit, equipment }: { unit: WeightUnit; equipment?: Equipment | null }) =>
  unit === "bw"
    ? { unit, equipment: null, bw_extra: draft.extra || null }
    : { unit, equipment: equipment ?? null, bw_extra: null };

// Cambia el peso escrito de una serie y de sus bajadas.
export function mapDrafts(set: SetDraft, change: (draft: Draft, id: number) => Draft): SetDraft {
  const changed = <T extends Draft & { id: number; suggested?: number }>({ weight, extra, suggested, ...rest }: T) => ({
    ...rest,
    ...change(extra === undefined ? { weight } : { weight, extra }, rest.id),
    ...(suggested === undefined
      ? {}
      : { suggested: parseDecimalInput(change({ weight: String(suggested) }, rest.id).weight) ?? undefined }),
  });
  const next: SetDraft = changed(set);
  return set.drops ? { ...next, drops: set.drops.map((drop): DropDraft => changed(drop)) } : next;
}

// Cambiar de manera conserva la cifra que se ve: "9" en máquina pasa a ser "9" por mancuerna.
export function convertDraft(from: Setup, to: Setup) {
  const pair = (setup: Setup) => (isPair(setup.equipment, setup.unit) ? 2 : 1);
  const scale = pair(to) / pair(from);
  const [a, b] = [from, to].map((s) => (s.unit === "bw" ? "kg" : s.unit));
  return (draft: Draft): Draft => {
    const { extra: _, ...rest } = draft;
    const parsed = parseDecimalInput(draft.weight);
    const kept = to.unit === "bw" && from.unit === "bw" ? draft : rest;
    if (parsed === null || (scale === 1 && a === b)) return kept;
    return { ...kept, weight: String(Math.round(convertWeight(parsed, a, b) * scale * 100) / 100) };
  };
}

// Cambiar de manera a mitad: lo hecho se queda como estaba y lo que falta sigue aparte, sin
// el peso de antes. Si no falta nada, una serie vacía.
export function splitForSetup(row: ExerciseDraft, setup: Setup, nextId: () => number): [ExerciseDraft, ExerciseDraft] {
  const isDone = (set: SetDraft) => set.reps.trim() !== "";
  const pending = row.sets
    .filter((set) => !isDone(set))
    .map(({ extra: _, autoFrom: __, drops, ...set }): SetDraft => ({
      ...set,
      weight: "",
      ...(drops ? { drops: drops.map(({ extra: ___, ...drop }) => ({ ...drop, weight: "" })) } : {}),
    }));
  return [
    { ...row, sets: row.sets.filter(isDone) },
    {
      ...row,
      exercise: { ...row.exercise, ...setup, chosen: true },
      sets: pending.length > 0 ? pending : [{ id: nextId(), weight: "", reps: "" }],
    },
  ];
}

// "+ 10" de lastre, "− 20" de ayuda, como caben en el campo; null = el cuerpo solo.
export const extraLabel = (extra: number | null | undefined): string | null =>
  extra ? `${extra > 0 ? "+" : "−"} ${num(Math.abs(extra))}` : null;
