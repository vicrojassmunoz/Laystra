import { Exercise } from "../types/exercise";
import { Workout, WorkoutSet } from "../types/workout";
import { formatSetLine, formatWeight, parseIso } from "./format";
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
  exerciseId: number;
  name: string;
  runs: SetRun[];
};

// Resumen por ejercicio de un workout: cada ejercicio aparece UNA vez, en el
// orden de su primera serie, con todas sus series -- también las de super-series
// (A, B, A, B), que agrupadas solo por tramos contiguos saldrían repetidas.
export function summarizeByExercise(
  sets: WorkoutSet[],
  exerciseById: Map<number, Exercise>
): ExerciseSummary[] {
  const byId = new Map<number, WorkoutSet[]>();
  for (const set of sets) {
    byId.set(set.exercise_id, [...(byId.get(set.exercise_id) ?? []), set]);
  }

  return Array.from(byId, ([exerciseId, own]) => {
    const exercise = exerciseById.get(exerciseId);
    const unitOf = (s: WorkoutSet) => s.unit ?? exercise?.unit ?? "kg";
    const working = own.filter((s) => !s.is_warmup);
    const topKg = Math.max(...working.map((s) => toKg(s.weight, unitOf(s))));
    const runs: SetRun[] = [];
    // El calentamiento va primero, separado de las series efectivas.
    for (const set of [...own.filter((s) => s.is_warmup), ...working]) {
      const previous = runs[runs.length - 1];
      if (set.is_drop && previous) {
        const line = formatSetLine(set.weight, unitOf(set), set.reps, exercise?.equipment);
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
      const weight = formatWeight(set.weight, unitOf(set), exercise?.equipment);
      const warmup = !!set.is_warmup;
      const last = runs[runs.length - 1];
      if (last && !last.drops && last.weight === weight && last.warmup === warmup) {
        last.reps.push(set.reps);
      } else {
        runs.push({ weight, reps: [set.reps], warmup, top: !warmup && toKg(set.weight, unitOf(set)) === topKg });
      }
    }
    return { exerciseId, name: exercise?.name ?? `Ejercicio #${exerciseId}`, runs };
  });
}

// Ejercicios en los que ese entreno batió el peso de todos los anteriores. La primera
// vez no bate nada, y el peso corporal no cuenta: lo que cambia es la báscula.
export function weightRecords(
  workout: Workout,
  workouts: Workout[],
  exerciseById: Map<number, Exercise>
): Set<number> {
  const bestOf = (sets: WorkoutSet[]) => {
    const best = new Map<number, number>();
    for (const set of sets) {
      const unit = set.unit ?? exerciseById.get(set.exercise_id)?.unit ?? "kg";
      if (set.is_warmup || set.is_drop || unit === "bw") continue;
      best.set(set.exercise_id, Math.max(best.get(set.exercise_id) ?? 0, toKg(set.weight, unit)));
    }
    return best;
  };
  const before = bestOf(
    workouts
      .filter((w) => w.date < workout.date || (w.date === workout.date && w.id < workout.id))
      .flatMap((w) => w.sets)
  );
  return new Set(
    [...bestOf(workout.sets)].filter(([id, kg]) => kg > (before.get(id) ?? Infinity)).map(([id]) => id)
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
