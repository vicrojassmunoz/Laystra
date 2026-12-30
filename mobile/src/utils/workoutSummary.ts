import { Exercise } from "../types/exercise";
import { Workout, WorkoutSet } from "../types/workout";
import { formatSetLine, formatWeight, parseIso } from "./format";
import { equipmentLabel } from "./equipment";
import { kindKey, markKg, setupOf } from "./setup";
import { toKg } from "./weightUnit";

// Series seguidas con el mismo peso.
type SetRun = {
  weight: string; // "60 kg", "PC 70 kg", "2 × 9 kg"
  reps: number[];
  warmup: boolean;
  // Es el peso más alto del ejercicio en ese entreno.
  top: boolean;
  // Bajadas de un dropset ("25 kg × 8"): la serie va sola en su tramo.
  drops?: string[];
};

export type ExerciseSummary = {
  // kindKey (utils/setup.ts): el mismo ejercicio de dos maneras sale dos veces.
  key: string;
  name: string;
  runs: SetRun[];
};

// Resumen por ejercicio de un workout: cada uno (y cada manera de hacerlo) sale UNA vez, en el
// orden de su primera serie, con todas sus series -- también las de super-series
// (A, B, A, B), que agrupadas solo por tramos contiguos saldrían repetidas.
export function summarizeByExercise(
  sets: WorkoutSet[],
  exerciseById: Map<number, Exercise>
): ExerciseSummary[] {
  const byKind = new Map<string, WorkoutSet[]>();
  for (const set of sets) {
    const { unit, equipment } = setupOf(set, exerciseById.get(set.exercise_id));
    const key = kindKey(set.exercise_id, unit, equipment);
    byKind.set(key, [...(byKind.get(key) ?? []), set]);
  }

  return Array.from(byKind, ([key, own]) => {
    const exerciseId = own[0].exercise_id;
    const exercise = exerciseById.get(exerciseId);
    const { equipment } = setupOf(own[0], exercise);
    const unitOf = (s: WorkoutSet) => s.unit ?? exercise?.unit ?? "kg";
    const markOf = (s: WorkoutSet) => markKg(s.weight, unitOf(s), s.bw_extra);
    // Con qué, solo si no es lo habitual. Las series de peso corporal ya lo dicen.
    const how = equipment === (exercise?.equipment ?? null) ? null : equipmentLabel(equipment)?.toLowerCase();
    const working = own.filter((s) => !s.is_warmup);
    const topKg = Math.max(...working.map(markOf));
    const runs: SetRun[] = [];
    // El calentamiento va primero, separado de las series efectivas.
    for (const set of [...own.filter((s) => s.is_warmup), ...working]) {
      const previous = runs[runs.length - 1];
      if (set.is_drop && previous) {
        const line = formatSetLine(set.weight, unitOf(set), set.reps, equipment, set.bw_extra);
        if (previous.drops) {
          previous.drops.push(line);
        } else if (previous.reps.length > 1) {
          // La serie con bajadas se separa de las iguales que llevaba delante.
          runs.push({ ...previous, reps: [previous.reps.pop()!], drops: [line] });
        } else {
          previous.drops = [line];
        }
        continue;
      }
      const weight = formatWeight(set.weight, unitOf(set), equipment, set.bw_extra);
      const warmup = !!set.is_warmup;
      const last = runs[runs.length - 1];
      if (last && !last.drops && last.weight === weight && last.warmup === warmup) {
        last.reps.push(set.reps);
      } else {
        runs.push({ weight, reps: [set.reps], warmup, top: !warmup && markOf(set) === topKg });
      }
    }
    const name = exercise?.name ?? `Ejercicio #${exerciseId}`;
    return { key, name: how ? `${name}, ${how}` : name, runs };
  });
}

// Ejercicios (kindKey) en los que ese entreno batió el peso de todos los anteriores. La
// primera vez no bate nada. En peso corporal cuenta el lastre o la ayuda, no la báscula.
export function weightRecords(
  workout: Workout,
  workouts: Workout[],
  exerciseById: Map<number, Exercise>
): Set<string> {
  const bestOf = (sets: WorkoutSet[]) => {
    const best = new Map<string, number>();
    for (const set of sets) {
      if (set.is_warmup || set.is_drop) continue;
      const { unit, equipment } = setupOf(set, exerciseById.get(set.exercise_id));
      const key = kindKey(set.exercise_id, unit, equipment);
      best.set(key, Math.max(best.get(key) ?? -Infinity, markKg(set.weight, unit, set.bw_extra)));
    }
    return best;
  };
  const before = bestOf(
    workouts
      .filter((w) => w.date < workout.date || (w.date === workout.date && w.id < workout.id))
      .flatMap((w) => w.sets)
  );
  return new Set(
    [...bestOf(workout.sets)].filter(([key, kg]) => kg > (before.get(key) ?? Infinity)).map(([key]) => key)
  );
}

export function workoutStats(workout: Workout): { exercises: number; sets: number; volumeKg: number } {
  const exercises = new Set(workout.sets.map((s) => s.exercise_id)).size;
  const working = workout.sets.filter((s) => !s.is_warmup);
  const volumeKg = working.reduce(
    (sum, s) => sum + toKg(s.weight, s.unit ?? "kg") * s.reps,
    0
  );
  return { exercises, sets: working.filter((s) => !s.is_drop).length, volumeKg };
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// "Septiembre 2026"
export function monthLabel(iso: string): string {
  return capitalize(parseIso(iso).toLocaleDateString("es-ES", { month: "long", year: "numeric" }));
}
