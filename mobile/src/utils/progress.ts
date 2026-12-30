import { Exercise } from "../types/exercise";
import { ProgressPoint } from "../types/progress";
import { Workout } from "../types/workout";
import { findSimilar } from "./exerciseMatch";
import { ExerciseGroup, filterExercises, groupExercisesByMuscle } from "./exercisePicker";
import { equipmentLabel } from "./equipment";
import { formatWeight, num } from "./format";
import { kindKey, kindOf, markKg, setupOf } from "./setup";

// kg: lo que se compara (markKg); en peso corporal, el lastre o la ayuda.
type Mark = { kg: number; weight: number; unit: string; extra: number | null; date: string };

// Resumen por ejercicio y manera de hacerlo, calculado en el cliente a partir del historial ya
// cargado (una sola petición, sin pedir /progress de cada ejercicio).
export type Overview = {
  exercise: Exercise;
  key: string; // kindKey
  equipment: string | null;
  // "Máquina", si el ejercicio se ha hecho de varias maneras.
  how: string | null;
  sessions: number;
  lastDate: string;
  first: Mark; // lo más pesado del primer día
  best: Mark; // lo más pesado, la primera vez que se levantó
  leaves: SessionLeaf[]; // una por entreno, de más antiguo a más reciente
};

// Un entreno en la rama: si fue con tu mejor peso y si superó todo lo anterior.
export type SessionLeaf = { workoutId: number; best: boolean; beaten: boolean };

// Qué marcas superan a todas las anteriores (de más antigua a más reciente). Ni la primera
// cuenta.
export function beatsPrevious(marks: { kg: number }[]): boolean[] {
  let best = Infinity;
  return marks.map(({ kg }, index) => {
    const beats = index > 0 && kg > best;
    best = index === 0 ? kg : Math.max(best, kg);
    return beats;
  });
}

function toLeaves(sessions: Map<number, Mark>, best: Mark): SessionLeaf[] {
  const ordered = Array.from(sessions).sort(([idA, a], [idB, b]) => a.date.localeCompare(b.date) || idA - idB);
  const beats = beatsPrevious(ordered.map(([, mark]) => mark));
  return ordered.map(([workoutId, mark], index) => ({
    workoutId,
    best: mark.kg === best.kg,
    beaten: beats[index],
  }));
}

export function buildOverviews(exercises: Exercise[], workouts: Workout[]): Overview[] {
  const exerciseById = new Map(exercises.map((e) => [e.id, e]));
  const acc = new Map<string, { exercise: Exercise; equipment: string | null; sessions: Map<number, Mark>; lastDate: string; first: Mark; best: Mark }>();

  for (const workout of workouts) {
    for (const set of workout.sets) {
      const exercise = exerciseById.get(set.exercise_id);
      if (!exercise || set.is_warmup || set.is_drop) continue;
      const { unit, equipment } = setupOf(set, exercise);
      const extra = set.bw_extra ?? null;
      const mark = { kg: markKg(set.weight, unit, extra), weight: set.weight, unit, extra, date: workout.date };
      const key = kindKey(exercise.id, unit, equipment);
      const entry = acc.get(key);
      if (!entry) {
        acc.set(key, { exercise, equipment, sessions: new Map([[workout.id, mark]]), lastDate: mark.date, first: mark, best: mark });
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

  const ways = new Map<number, number>();
  for (const { exercise } of acc.values()) ways.set(exercise.id, (ways.get(exercise.id) ?? 0) + 1);

  return Array.from(acc, ([key, { sessions, ...rest }]) => ({
    key,
    how:
      ways.get(rest.exercise.id) === 1
        ? null
        : rest.best.unit === "bw"
          ? "Peso corporal"
          : (equipmentLabel(rest.equipment) ?? "Sin equipo"),
    sessions: sessions.size,
    leaves: toLeaves(sessions, rest.best),
    ...rest,
  })).sort((a, b) => b.lastDate.localeCompare(a.lastDate));
}

// "+5 kg" desde el primer día; null si no ha subido. En peso corporal, lo que sube es el
// lastre o lo que baja la ayuda. Con unidades distintas no se compara.
export function gainLabel({ equipment, first, best }: Overview): string | null {
  if (best.unit === "bw") return best.kg > first.kg ? `+${num(best.kg - first.kg)} kg` : null;
  if (best.unit !== first.unit || best.weight <= first.weight) return null;
  return `+${formatWeight(best.weight - first.weight, best.unit, equipment)}`;
}

// Lo que más ha subido en proporción: +5 kg en curl es más que +5 kg en prensa.
export function topGain(overviews: Overview[]): Overview | null {
  // Por lo que se mueve: el lastre o la ayuda solos no son una proporción.
  const ratio = (o: Overview) => (o.best.unit === "bw" ? o.best.weight / o.first.weight : o.best.kg / o.first.kg);
  return overviews
    .filter((o) => gainLabel(o) !== null && o.first.weight > 0)
    .reduce<Overview | null>((top, o) => (top && ratio(top) >= ratio(o) ? top : o), null);
}

// Los puntos de una manera de hacerlo.
export function pointsOfKind(points: ProgressPoint[], { exercise, equipment, best }: Overview): ProgressPoint[] {
  const kind = kindOf(best.unit, equipment);
  return points.filter((p) => {
    // Un backend anterior no manda el equipo de cada punto.
    const own = p.equipment === undefined ? exercise.equipment : p.equipment;
    return kindOf(p.unit ?? exercise.unit, own) === kind;
  });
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
// primero. El peso corporal solo es un escalón único: lo que varía es la báscula.
export function weightSteps(points: ProgressPoint[], unit: string): WeightStep[] {
  const steps: (WeightStep & { key: string })[] = [];
  for (const point of points) {
    const own = point.unit ?? unit;
    const key = own === "bw" ? `bw ${point.bw_extra ?? 0}` : `${point.best_weight} ${own}`;
    const last = steps[steps.length - 1];
    if (last?.key === key) last.points.push(point);
    else steps.push({ key, bodyweight: own === "bw" && !point.bw_extra, points: [point] });
  }
  return steps.reverse();
}
