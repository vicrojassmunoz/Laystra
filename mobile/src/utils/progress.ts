import { Exercise } from "../types/exercise";
import { ProgressPoint } from "../types/progress";
import { Workout } from "../types/workout";
import { findSimilar } from "./exerciseMatch";
import { ExerciseGroup, filterExercises, groupExercisesByMuscle } from "./exercisePicker";
import { formatWeight } from "./format";
import { toKg } from "./weightUnit";

type Mark = { kg: number; weight: number; unit: string; date: string };

// Resumen por ejercicio calculado en el cliente a partir del historial ya
// cargado (una sola petición, sin pedir /progress de cada ejercicio).
export type Overview = {
  exercise: Exercise;
  sessions: number;
  lastDate: string;
  first: Mark; // lo más pesado del primer día
  best: Mark; // lo más pesado, la primera vez que se levantó
  leaves: SessionLeaf[]; // una por entreno, de más antiguo a más reciente
};

// Un entreno en la rama: si fue con tu mejor peso y si superó todo lo anterior.
export type SessionLeaf = { workoutId: number; best: boolean; beaten: boolean };

// Qué marcas superan a todas las anteriores (de más antigua a más reciente). Ni la primera
// ni el peso corporal cuentan.
export function beatsPrevious(marks: { kg: number; unit: string }[]): boolean[] {
  let best = Infinity;
  return marks.map(({ kg, unit }, index) => {
    const beats = index > 0 && unit !== "bw" && kg > best;
    best = index === 0 ? kg : Math.max(best, kg);
    return beats;
  });
}

function toLeaves(sessions: Map<number, Mark>, best: Mark): SessionLeaf[] {
  const ordered = Array.from(sessions).sort(([idA, a], [idB, b]) => a.date.localeCompare(b.date) || idA - idB);
  const beats = beatsPrevious(ordered.map(([, mark]) => mark));
  return ordered.map(([workoutId, mark], index) => ({
    workoutId,
    // El peso corporal es un solo peso: lo que varía es la báscula.
    best: mark.unit === "bw" || mark.kg === best.kg,
    beaten: beats[index],
  }));
}

export function buildOverviews(exercises: Exercise[], workouts: Workout[]): Overview[] {
  const exerciseById = new Map(exercises.map((e) => [e.id, e]));
  const acc = new Map<number, { sessions: Map<number, Mark>; lastDate: string; first: Mark; best: Mark }>();

  for (const workout of workouts) {
    for (const set of workout.sets) {
      const exercise = exerciseById.get(set.exercise_id);
      if (!exercise || set.is_warmup || set.is_drop) continue;
      const unit = set.unit ?? exercise.unit;
      const mark = { kg: toKg(set.weight, unit), weight: set.weight, unit, date: workout.date };
      const entry = acc.get(exercise.id);
      if (!entry) {
        acc.set(exercise.id, { sessions: new Map([[workout.id, mark]]), lastDate: mark.date, first: mark, best: mark });
        continue;
      }
      const heaviest = entry.sessions.get(workout.id);
      if (!heaviest || mark.kg > heaviest.kg) entry.sessions.set(workout.id, mark);
      if (mark.date > entry.lastDate) entry.lastDate = mark.date;
      const { first, best } = entry;
      if (mark.date < first.date || (mark.date === first.date && mark.kg > first.kg)) entry.first = mark;
      if (mark.kg > best.kg || (mark.kg === best.kg && mark.date < best.date)) entry.best = mark;
    }
  }

  return Array.from(acc, ([id, { sessions, ...rest }]) => ({
    exercise: exerciseById.get(id)!,
    sessions: sessions.size,
    leaves: toLeaves(sessions, rest.best),
    ...rest,
  })).sort((a, b) => b.lastDate.localeCompare(a.lastDate));
}

// "+5 kg" desde el primer día; null si no ha subido. Con peso corporal o unidades
// distintas no se compara: subiría tu peso o cambiaría la medida, no la marca.
export function gainLabel({ exercise, first, best }: Overview): string | null {
  if (best.unit === "bw" || best.unit !== first.unit || best.weight <= first.weight) return null;
  return `+${formatWeight(best.weight - first.weight, best.unit, exercise.equipment)}`;
}

// Lo que más ha subido en proporción: +5 kg en curl es más que +5 kg en prensa.
export function topGain(overviews: Overview[]): Overview | null {
  const ratio = (o: Overview) => o.best.kg / o.first.kg;
  return overviews
    .filter((o) => gainLabel(o) !== null && o.first.kg > 0)
    .reduce<Overview | null>((top, o) => (top && ratio(top) >= ratio(o) ? top : o), null);
}

export type ProgressFilter = { query: string; muscle: string | null };

// Lo que se ve en la lista: lo buscado (también por músculo, y perdonando erratas si no hay
// nada exacto) o el músculo elegido. Escribir manda sobre el músculo.
export function filterGroups(exercises: Exercise[], { query, muscle }: ProgressFilter): ExerciseGroup[] {
  if (query.trim()) {
    const exact = filterExercises(exercises, query);
    return groupExercisesByMuscle(exact.length > 0 ? exact : findSimilar(exercises, query));
  }
  const groups = groupExercisesByMuscle(exercises);
  // Un músculo que ya no tiene ejercicios no deja la lista vacía.
  return groups.some((g) => g.label === muscle) ? groups.filter((g) => g.label === muscle) : groups;
}

export type WeightStep = { bodyweight: boolean; points: ProgressPoint[] };

// Las sesiones (de más antigua a más reciente) en escalones de peso seguidos, el último
// primero. El peso corporal es un solo escalón: lo que varía es la báscula.
export function weightSteps(points: ProgressPoint[], unit: string): WeightStep[] {
  const steps: (WeightStep & { key: string })[] = [];
  for (const point of points) {
    const own = point.unit ?? unit;
    const key = own === "bw" ? own : `${point.best_weight} ${own}`;
    const last = steps[steps.length - 1];
    if (last?.key === key) last.points.push(point);
    else steps.push({ key, bodyweight: own === "bw", points: [point] });
  }
  return steps.reverse();
}
