import { Exercise } from "../types/exercise";
import { Workout, WorkoutSet } from "../types/workout";
import { formatSetLine, formatWeight, parseIso } from "./format";
import { toKg } from "./weightUnit";

export type ExerciseSummary = {
  exerciseId: number;
  name: string;
  // Una entrada por serie, ya formateada ("60 kg × 8").
  entries: string[];
  // Línea lista para mostrar: si todas las series pesan lo mismo, el peso una
  // sola vez y las reps en lista ("70 kg × 6, 5, 5"); si no, las series una a una.
  line: string;
};

type Raw = { weight: number; unit: string; reps: number };

function buildLine(raw: Raw[], entries: string[]): string {
  const first = raw[0];
  const same = raw.every((r) => r.weight === first.weight && r.unit === first.unit);
  if (same && raw.length > 1) {
    return `${formatWeight(first.weight, first.unit)} × ${raw.map((r) => r.reps).join(", ")}`;
  }
  return entries.join("   ");
}

// Resumen por ejercicio de un workout: cada ejercicio aparece UNA vez, en el
// orden de su primera serie, con todas sus series -- también las de super-series
// (A, B, A, B), que agrupadas solo por tramos contiguos saldrían repetidas.
export function summarizeByExercise(
  sets: WorkoutSet[],
  exerciseById: Map<number, Exercise>
): ExerciseSummary[] {
  const byId = new Map<number, { summary: ExerciseSummary; raw: Raw[]; warmups: string[] }>();

  for (const set of sets) {
    const exercise = exerciseById.get(set.exercise_id);
    const unit = set.unit ?? exercise?.unit ?? "kg";
    const entry = formatSetLine(set.weight, unit, set.reps);

    let item = byId.get(set.exercise_id);
    if (!item) {
      item = {
        summary: {
          exerciseId: set.exercise_id,
          name: exercise?.name ?? `Ejercicio #${set.exercise_id}`,
          entries: [],
          line: "",
        },
        raw: [],
        warmups: [],
      };
      byId.set(set.exercise_id, item);
    }
    if (set.is_warmup) {
      item.warmups.push(entry);
    } else {
      item.summary.entries.push(entry);
      item.raw.push({ weight: set.weight, unit, reps: set.reps });
    }
  }

  // El calentamiento va en su propia línea, encima de las series efectivas.
  return Array.from(byId.values()).map(({ summary, raw, warmups }) => ({
    ...summary,
    line: [
      warmups.length > 0 ? `Calent. ${warmups.join("   ")}` : "",
      raw.length > 0 ? buildLine(raw, summary.entries) : "",
    ]
      .filter(Boolean)
      .join("\n"),
  }));
}

export function workoutStats(workout: Workout): { exercises: number; sets: number; volumeKg: number } {
  const exercises = new Set(workout.sets.map((s) => s.exercise_id)).size;
  const working = workout.sets.filter((s) => !s.is_warmup);
  const volumeKg = working.reduce(
    (sum, s) => sum + toKg(s.weight, s.unit ?? "kg") * s.reps,
    0
  );
  return { exercises, sets: working.length, volumeKg };
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// "Septiembre 2026"
export function monthLabel(iso: string): string {
  return capitalize(parseIso(iso).toLocaleDateString("es-ES", { month: "long", year: "numeric" }));
}
