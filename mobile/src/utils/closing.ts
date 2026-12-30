import { ExerciseDraft } from "../session/SessionContext";
import { Exercise } from "../types/exercise";
import { Workout } from "../types/workout";
import { Figure } from "./figure";
import { formatDuration } from "./duration";
import { formatSetLine, num } from "./format";
import { parseDecimalInput } from "./number";
import { BestMark, NO_PR, computePrFlags, parseReps } from "./pr";
import { workoutStats } from "./workoutSummary";

// Lo que enseña la pantalla de cierre. Viaja en la navegación: solo datos planos.
export type Closing = {
  workoutId: number;
  routineId: number | null;
  title: string;
  // Marca de entreno libre (utils/workoutName.ts); null con rutina.
  free: string | null;
  figure: Figure;
  date: string;
  sets: number;
  volumeKg: number;
  durationSeconds: number | null;
  // Guardado en el móvil, aún sin subir.
  pending: boolean;
  records: ClosingRecord[];
};

export type ClosingRecord = { key: number; exercise: string; kind: string; line: string };

// Récords de lo que se acaba de guardar. `rows` son solo las series que se mandan.
export function closingRecords(
  rows: ExerciseDraft[],
  bestMarks: Map<number, BestMark>,
  bodyWeightKg: number | null,
  exerciseById: Map<number, Exercise> = new Map()
): ClosingRecord[] {
  // Sin reps no hay serie hecha, así que tampoco récord.
  const done = rows.map((row) => ({ ...row, sets: row.sets.filter((s) => (parseReps(s.reps) ?? 0) > 0) }));
  const flags = computePrFlags(
    done.map((row) => ({ exerciseId: row.exercise.exercise_id, unit: row.exercise.unit, sets: row.sets })),
    bestMarks,
    bodyWeightKg
  );
  // Con el mismo peso, el récord de peso es de la primera serie y el de volumen, de
  // la mejor: se cuentan juntos en esta para no repetir el ejercicio.
  const sets = done.flatMap((row) =>
    row.sets.map((set) => ({
      row,
      set,
      flag: flags.get(set.id) ?? NO_PR,
      weightKey: `${row.exercise.exercise_id}|${row.exercise.unit}|${row.exercise.unit === "bw" ? bodyWeightKg : parseDecimalInput(set.weight)}`,
    }))
  );
  const volumeAt = new Set(sets.filter((s) => s.flag.volume).map((s) => s.weightKey));
  const weightAt = new Set(sets.filter((s) => s.flag.weight).map((s) => s.weightKey));
  return sets.flatMap(({ row, set, flag, weightKey }) => {
    const isWeight = flag.volume ? weightAt.has(weightKey) : flag.weight && !volumeAt.has(weightKey);
    if (!isWeight && !flag.volume) {
      return [];
    }
    const { unit, exercise_name } = row.exercise;
    const weight = (unit === "bw" ? bodyWeightKg : parseDecimalInput(set.weight)) ?? 0;
    return [
      {
        key: set.id,
        exercise: exercise_name,
        kind: [isWeight && "peso", flag.volume && "volumen"].filter(Boolean).join(" y "),
        line: formatSetLine(weight, unit, parseReps(set.reps) ?? 0, exerciseById.get(row.exercise.exercise_id)?.equipment),
      },
    ];
  });
}

// "25 series en 52 min". Con solo calentamientos no hay series que contar.
export function closingDetail({ sets, durationSeconds }: Pick<Closing, "sets" | "durationSeconds">): string {
  const series = `${sets} ${sets === 1 ? "serie" : "series"}`;
  const time = durationSeconds !== null && durationSeconds >= 60 ? formatDuration(durationSeconds) : null;
  if (sets === 0) {
    return time ?? "Solo calentamiento";
  }
  return time ? `${series} en ${time}` : series;
}

// El entreno anterior de la misma rutina, para comparar. null si no hay o es libre.
export function previousOf(closing: Closing, workouts: Workout[]): Workout | null {
  if (closing.routineId === null) {
    return null;
  }
  const earlier = workouts
    .filter((w) => w.routine_id === closing.routineId && w.id !== closing.workoutId && w.date < closing.date)
    .sort((a, b) => b.date.localeCompare(a.date));
  return earlier[0] ?? null;
}

// Solo cuando se ha movido más: si no, el cierre no compara.
export function gainKg(closing: Closing, previous: Workout | null): number | null {
  if (previous === null) {
    return null;
  }
  const before = workoutStats(previous).volumeKg;
  const gain = Math.round(closing.volumeKg - before);
  return before > 0 && gain > 0 ? gain : null;
}

export function headline(closing: Closing): string | null {
  return closing.volumeKg > 0 ? `${num(closing.volumeKg, 0)} kg` : null;
}
