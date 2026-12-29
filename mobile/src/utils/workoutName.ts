import { Exercise } from "../types/exercise";
import { Workout } from "../types/workout";
import { Figure, figureFor } from "./figure";

// Cómo se presenta un entreno guardado. `free` es la marca de entreno libre ("Libre:
// pecho y tríceps"); null si es de una rutina o el título ya lo dice.
export type WorkoutLabel = { title: string; free: string | null; figure: Figure };

type RoutineLike = { id: number; name: string; figure?: string | null };
type Trained = Pick<Workout, "routine_id" | "sets">;

const UNNAMED: WorkoutLabel = { title: "Entreno libre", free: null, figure: "castor" };

// Grupos musculares (utils/exercisePicker.ts) por tipo de entreno.
const FAMILIES: { title: string; figure: Figure; muscles: string[] }[] = [
  { title: "Empuje", figure: "atenea", muscles: ["Pecho", "Hombros", "Tríceps"] },
  { title: "Tirón", figure: "heracles", muscles: ["Espalda", "Bíceps"] },
  { title: "Pierna", figure: "corredor", muscles: ["Piernas"] },
  { title: "Core", figure: "castor", muscles: ["Core"] },
  { title: "Cardio", figure: "corredor", muscles: ["Cardio / Otros"] },
];
const [PUSH, PULL, LEGS] = FAMILIES;
// Parte de las series que hace falta para dar nombre: un ejercicio suelto de otro
// grupo no lo cambia.
const MAIN_SHARE = 0.7;

const spoken = (muscle: string) => (muscle === "Cardio / Otros" ? "cardio" : muscle.toLowerCase());

function list(items: string[]): string {
  return items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} y ${items[items.length - 1]}`;
}

// Nombre de un entreno sin rutina, según las series efectivas de cada músculo
// principal. Se calcula al enseñarlo: no se guarda, así que editarlo lo actualiza.
export function freeWorkoutLabel(sets: Workout["sets"], exerciseById: Map<number, Exercise>): WorkoutLabel {
  const working = sets.filter((s) => !s.is_warmup && !s.is_drop);
  // En el orden en que se entrenaron.
  const count = new Map<string, number>();
  for (const set of working.length > 0 ? working : sets) {
    const muscle = exerciseById.get(set.exercise_id)?.muscle_group_primary;
    if (muscle && FAMILIES.some((f) => f.muscles.includes(muscle))) {
      count.set(muscle, (count.get(muscle) ?? 0) + 1);
    }
  }
  if (count.size === 0) {
    return UNNAMED;
  }

  const setsOf = (family: (typeof FAMILIES)[number]) =>
    family.muscles.reduce((sum, muscle) => sum + (count.get(muscle) ?? 0), 0);
  const mainOf = (families: typeof FAMILIES) => {
    const total = families.reduce((sum, f) => sum + setsOf(f), 0);
    return families.find((f) => total > 0 && setsOf(f) / total >= MAIN_SHARE);
  };
  // Core y cardio solo dan nombre si son casi todo; si no, acompañan.
  const main = mainOf(FAMILIES) ?? mainOf([PUSH, PULL, LEGS]);
  const muscles = [...count.keys()];

  let title: string;
  if (main) {
    const own = muscles.filter((m) => main.muscles.includes(m));
    title = main.muscles.length > 1 && own.length === 1 ? own[0] : main.title;
    if (own.length === 1 && muscles.length === 1) {
      return { title, free: "Libre", figure: main.figure };
    }
  } else {
    const upper = setsOf(PUSH) + setsOf(PULL);
    if (upper + setsOf(LEGS) === 0) {
      return { ...UNNAMED, free: `Libre: ${list(muscles.map(spoken))}` };
    }
    title = upper / (upper + setsOf(LEGS)) >= MAIN_SHARE ? "Tren superior" : "Full body";
  }
  return { title, free: `Libre: ${list(muscles.map(spoken))}`, figure: main?.figure ?? "castor" };
}

export function workoutLabel(
  workout: Trained,
  routines: RoutineLike[],
  exerciseById: Map<number, Exercise>
): WorkoutLabel {
  if (workout.routine_id === null) {
    return freeWorkoutLabel(workout.sets, exerciseById);
  }
  const routine = routines.find((r) => r.id === workout.routine_id) ?? null;
  return {
    title: routine?.name ?? `Rutina #${workout.routine_id}`,
    free: null,
    figure: figureFor(routine),
  };
}
