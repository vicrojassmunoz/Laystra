import { Exercise } from "../types/exercise";
import { Workout } from "../types/workout";
import { effortLabel } from "./effort";
import { dateLabel, formatSetLine } from "./format";
import { TrainingGoal, goalInfo } from "./trainingGoal";
import { toKg } from "./weightUnit";

// Qué peso y cuántas reps coger en la siguiente serie. Sin IA ni servidor: solo
// cuentas con lo apuntado, para que funcione sin conexión y siempre haya un porqué.
//
// 1. Cada serie da una fuerza estimada (peso máximo a una rep) con su peso, sus reps y
//    las que sobraban según el esfuerzo.
// 2. Se corrige por la fatiga con la que se llegó a ella: sale la fuerza "en fresco".
// 3. Se juntan los últimos días, con más peso los recientes, y lo de hoy.
// 4. Con la fatiga de ahora se calcula cuántas reps salen con cada peso conocido.
//
// Las constantes son un punto de partida razonado, no medido: se ajustarán con datos.

// Reps que sobraban según el esfuerzo (1-5). Sin anotar se supone una serie dura: si no
// lo era, la sugerencia se queda corta en vez de pasarse.
const RESERVE = [5, 3.5, 2, 1, 0];
const UNKNOWN_RESERVE = 1;
// Lo que cansa una serie según su esfuerzo, y cada bajada de un dropset.
const TIRING = [0.5, 0.7, 0.85, 1, 1.2];
const UNKNOWN_TIRING = 0.9;
const DROP_TIRING = 0.5;
// Cuánto afecta una serie previa: mismo músculo, uno de los dos lo usa de secundario, resto.
const SAME = 1;
const SHARED = 0.5;
const OTHER = 0.1;
// La fuerza que queda baja deprisa al principio y se frena: como mucho, un 35 % menos.
const MAX_LOSS = 0.35;
const LOSS_SETS = 12;
// Días anteriores que se miran y lo que pierde cada uno frente al siguiente.
const SESSIONS = 5;
const AGING = 0.6;
// Lo de hoy frente al historial, en cuanto hay una serie hecha.
const TODAY_SHARE = 0.7;
// Empujón para progresar: alrededor de una rep más que la última vez.
const PROGRESS = 1.025;
// Parón: desde dos semanas, medio punto por día, hasta un 15 %.
const BREAK_DAYS = 14;
const BREAK_LOSS = 0.005;
const MAX_BREAK_LOSS = 0.15;
// Antes de existir las bajadas se apuntaban como series sueltas: con menos peso y este
// descanso como mucho, aquí cuentan como bajada (los datos no se tocan).
const OLD_DROP_REST = 15;

type Muscles = Pick<Exercise, "id" | "muscle_group_primary" | "muscle_group_secondary">;

// Una serie efectiva hecha, con sus bajadas dentro.
export type DoneSet = {
  exerciseId: number;
  weight: number;
  unit: string;
  reps: number;
  effort: number | null;
  drops: number;
};
// fatigue: la que se llevaba al empezarla; fresh: su fuerza en fresco.
type PastSet = DoneSet & { fatigue: number; fresh: number };
type Session = { date: string; sets: PastSet[] };
export type SuggestHistory = Map<number, Session[]>;

export type Suggestion = { weight: number; unit: string; reps: number; why: string };

const reserveOf = (effort: number | null) => (effort === null ? UNKNOWN_RESERVE : (RESERVE[effort - 1] ?? UNKNOWN_RESERVE));

function strength(set: DoneSet): number {
  return toKg(set.weight, set.unit) * (1 + (set.reps + reserveOf(set.effort)) / 30);
}

function overlap(before: Muscles | undefined, now: Muscles): number {
  if (!before) return OTHER;
  if (before.id === now.id) return SAME;
  const [a, b] = [before.muscle_group_primary, now.muscle_group_primary];
  if (!a || !b) return OTHER;
  if (a === b) return SAME;
  const shared = before.muscle_group_secondary?.includes(b) || now.muscle_group_secondary?.includes(a);
  return shared ? SHARED : OTHER;
}

// Series equivalentes del mismo músculo que se llevan encima.
export function fatigueFor(now: Muscles, before: DoneSet[], exerciseById: Map<number, Exercise>): number {
  return before.reduce((sum, set) => {
    const tiring = (set.effort === null ? UNKNOWN_TIRING : (TIRING[set.effort - 1] ?? UNKNOWN_TIRING)) + set.drops * DROP_TIRING;
    return sum + tiring * overlap(exerciseById.get(set.exerciseId), now);
  }, 0);
}

// Parte de la fuerza que queda con esa fatiga.
export function remaining(fatigue: number): number {
  return 1 - MAX_LOSS * (1 - Math.exp(-fatigue / LOSS_SETS));
}

// Series efectivas de cada ejercicio, del día más reciente al más antiguo.
export function buildSuggestHistory(workouts: Workout[], exerciseById: Map<number, Exercise>): SuggestHistory {
  const history: SuggestHistory = new Map();
  const newestFirst = [...workouts].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  for (const workout of newestFirst) {
    const done: DoneSet[] = [];
    const byExercise = new Map<number, PastSet[]>();
    let lastWeight = 0;
    for (const raw of [...workout.sets].sort((a, b) => a.order - b.order)) {
      if (raw.is_warmup || raw.reps <= 0) continue;
      const last = done[done.length - 1];
      const oldDrop = raw.rest_seconds != null && raw.rest_seconds <= OLD_DROP_REST && raw.weight < lastWeight;
      lastWeight = raw.weight;
      if ((raw.is_drop || oldDrop) && last?.exerciseId === raw.exercise_id) {
        last.drops += 1;
        continue;
      }
      const exercise = exerciseById.get(raw.exercise_id);
      const set: PastSet = {
        exerciseId: raw.exercise_id,
        weight: raw.weight,
        unit: raw.unit ?? exercise?.unit ?? "kg",
        reps: raw.reps,
        effort: raw.effort ?? null,
        drops: 0,
        fatigue: 0,
        fresh: 0,
      };
      if (exercise && set.weight > 0) {
        set.fatigue = fatigueFor(exercise, done, exerciseById);
        set.fresh = strength(set) / remaining(set.fatigue);
        byExercise.set(exercise.id, [...(byExercise.get(exercise.id) ?? []), set]);
      }
      done.push(set);
    }
    for (const [id, sets] of byExercise) {
      history.set(id, [...(history.get(id) ?? []), { date: workout.date, sets }]);
    }
  }
  return history;
}

const best = (sets: PastSet[]) => Math.max(...sets.map((s) => s.fresh));

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

// El siguiente peso por encima: uno ya usado o, si es el más alto, otro salto como el último.
function nextUp(weight: number, known: number[]): number {
  const above = known.find((w) => w > weight);
  if (above !== undefined) return above;
  const below = [...known].reverse().find((w) => w < weight);
  const usual = weight < 10 ? 1 : weight < 20 ? 2 : weight % 5 === 0 ? 5 : 2.5;
  // Un hueco grande no es un salto de la máquina, es que faltan pesos por probar.
  const gap = below !== undefined && weight - below <= Math.max(usual, weight * 0.2) ? weight - below : usual;
  return Math.round((weight + gap) * 100) / 100;
}

type Input = {
  exercise: Exercise;
  unit: string;
  history: SuggestHistory;
  exerciseById: Map<number, Exercise>;
  // Series efectivas ya hechas hoy, de cualquier ejercicio.
  done: DoneSet[];
  goal: TrainingGoal;
  bodyKg: number | null;
  today: string;
  // Zonas con lesión activa que toca el ejercicio (utils/injuryMap.ts).
  injuredAreas: string[];
};

// null = no hay un día anterior con el que comparar.
export function suggest(input: Input): Suggestion | null {
  const { exercise, unit, history, exerciseById, done, bodyKg, today, injuredAreas } = input;
  const sessions = (history.get(exercise.id) ?? [])
    .map((s) => ({ ...s, sets: s.sets.filter((set) => set.unit === unit) }))
    .filter((s) => s.sets.length > 0);
  const last = sessions[0];
  if (!last) return null;

  const mine = done.filter((s) => s.exerciseId === exercise.id && s.unit === unit && s.weight > 0 && s.reps > 0);
  const position = mine.length;
  // La misma serie del último día: respeta a quien va subiendo o bajando de peso.
  const reference = last.sets[Math.min(position, last.sets.length - 1)];
  const previous = mine[position - 1];
  const previousThen = last.sets[Math.min(position - 1, last.sets.length - 1)];
  const offScript = previous !== undefined && previous.weight !== previousThen?.weight;
  const hurt = injuredAreas.length > 0;

  // Fuerza en fresco: historial y, si ya hay series, lo de hoy.
  const recent = sessions.slice(0, SESSIONS);
  const weights = recent.map((_, i) => AGING ** i);
  let fresh = recent.reduce((sum, s, i) => sum + best(s.sets) * weights[i], 0) / weights.reduce((a, b) => a + b, 0);
  const idle = daysBetween(last.date, today);
  const paused = idle > BREAK_DAYS;
  if (paused) {
    fresh *= 1 - Math.min(MAX_BREAK_LOSS, (idle - BREAK_DAYS) * BREAK_LOSS);
  } else if (!hurt && reference.effort !== 5) {
    fresh *= PROGRESS;
  }
  if (position > 0) {
    const today = mine.map((set) => strength(set) / remaining(fatigueFor(exercise, done.slice(0, done.indexOf(set)), exerciseById)));
    // Tras un parón, lo de antes ya no dice nada.
    const share = paused ? 1 : TODAY_SHARE;
    fresh = fresh * (1 - share) + (today.reduce((a, b) => a + b, 0) / today.length) * share;
  }
  const fatigue = fatigueFor(exercise, done, exerciseById);
  const available = fresh * remaining(fatigue);

  const { reps: range, reserve } = goalInfo(input.goal);
  const usualReps = last.sets.map((s) => s.reps);
  const min = range?.[0] ?? Math.max(3, Math.min(...usualReps));
  const max = range?.[1] ?? Math.max(min + 2, Math.min(20, Math.max(...usualReps)));
  // Lo que se permite subir de reps con el mismo peso: una, o más si sobró, y las que
  // se ganen por llegar hoy menos cansado que entonces.
  const allowed = (from: { reps: number; effort: number | null }, then: number) => {
    if (hurt) return from.reps;
    const spare = from.effort === null || from.effort >= 4 ? 1 : from.effort === 3 ? 2 : 4;
    return from.reps + spare + Math.max(0, Math.round(30 * (remaining(fatigue) / remaining(then) - 1)));
  };
  // De una serie a la siguiente con el mismo peso no se piden más de dos reps menos.
  const floor = (weight: number) => (previous && previous.weight === weight ? previous.reps - 2 : 1);
  const repsAt = (weight: number) =>
    Math.max(floor(weight), Math.round(30 * (available / toKg(weight, unit) - 1) - reserve));

  const result = (weight: number, reps: number): Suggestion => ({ weight, unit, reps: Math.max(1, reps), why: why(weight, reps) });
  function why(weight: number, reps: number): string {
    const then = formatSetLine(reference.weight, unit, reference.reps);
    if (hurt && weight >= reference.weight) return `Sin subir, por la lesión de ${injuredAreas.join(" y ")}.`;
    if (previous?.effort === 5 && (weight < previous.weight || reps < previous.reps)) return "La anterior fue al límite.";
    if (offScript || (position > 0 && (paused || weight < reference.weight))) return "Según la serie anterior de hoy.";
    if (paused) return `Hace ${Math.floor(idle / 7)} semanas que no lo haces.`;
    const felt = effortLabel(reference.effort)?.toLowerCase();
    return `El ${dateLabel(last.date)} hiciste ${then}${felt ? `, ${felt}` : ""}.`;
  }

  if (unit === "bw") {
    const weight = bodyKg ?? reference.weight;
    // Sin peso que cambiar, lo que sube son las reps.
    return result(weight, Math.min(repsAt(weight), allowed(reference, reference.fatigue)));
  }

  const anchor = offScript ? previous.weight : reference.weight;
  const known = [...new Set([...sessions.flatMap((s) => s.sets.map((x) => x.weight)), ...mine.map((s) => s.weight)])].sort((a, b) => a - b);

  const reps = Math.min(repsAt(anchor), offScript ? allowed(previous, fatigue) : allowed(reference, reference.fatigue));
  if (reps > max && !hurt) {
    const up = nextUp(anchor, known);
    // Solo se sube si con el peso nuevo salen las reps mínimas; si no, a llenar el rango.
    // Y nunca suben peso y reps a la vez.
    return repsAt(up) >= min ? result(up, Math.min(repsAt(up), max, (offScript ? previous : reference).reps)) : result(anchor, max);
  }
  if (reps < min && repsAt(anchor) < min) {
    const down = [...known].reverse().find((w) => w < anchor && repsAt(w) >= min);
    if (down !== undefined) return result(down, Math.min(repsAt(down), max));
  }
  return result(anchor, Math.min(reps, max));
}
