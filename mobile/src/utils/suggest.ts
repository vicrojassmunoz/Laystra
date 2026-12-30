import { Exercise } from "../types/exercise";
import { Workout } from "../types/workout";
import { effortLabel } from "./effort";
import { dateLabel, formatSetLine } from "./format";
import { kindKey, setupOf } from "./setup";
import { inRounds } from "./superset";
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
// De dónde sale cada constante: docs/SUGERENCIAS.md.

// Reps que sobraban según el esfuerzo (1-5). Sin anotar se supone una serie dura: si no
// lo era, la sugerencia se queda corta en vez de pasarse.
const RESERVE = [5, 3.5, 2, 1, 0];
const UNKNOWN_RESERVE = 1;
// Lo que cansa una serie según su esfuerzo (al fallo, bastante más que dejando una rep), y
// cada bajada de un dropset.
const TIRING = [0.4, 0.5, 0.7, 1, 1.6];
const UNKNOWN_TIRING = 0.9;
const DROP_TIRING = 0.5;
// Cuánto afecta una serie previa: mismo músculo, uno de los dos lo usa de secundario, resto.
const SAME = 1;
const SHARED = 0.5;
const OTHER = 0.1;
// La fuerza que queda baja deprisa al principio y se frena: como mucho, un 22 % menos.
const MAX_LOSS = 0.22;
const LOSS_SETS = 7;
// Descanso corto tras trabajar el mismo músculo: lo que falta por recuperar (7 % al minuto,
// 4 % a los dos, 2 % a los tres). Sin medir se supone minuto y medio.
const REST_LOSS = 0.125;
const REST_RECOVERY = 100;
const UNKNOWN_REST = 90;
// Nadie descansa menos entre series sueltas: es que se apuntaron varias de golpe.
const REAL_REST = 20;
// Parte del cansancio que queda de otros entrenos: el mismo día, ayer, anteayer y hace tres.
const CARRY = [0.6, 0.3, 0.15, 0.05];
// Series equivalentes arrastradas desde las que se menciona en el porqué.
const CARRY_NOTICE = 1.5;
// Días anteriores que se miran y lo que pierde cada uno frente al siguiente.
const SESSIONS = 5;
const AGING = 0.6;
// Lo de hoy frente al historial, en cuanto hay una serie hecha.
const TODAY_SHARE = 0.7;
// De un día a otro, la fuerza en la misma máquina cambia un 15 % como mucho. Pasado esto es
// otra máquina (otro gimnasio, otra polea) y sus pesos no se pueden comparar.
const OTHER_MACHINE = 1.3;
// Con saltos grandes entre placas, cuánto se puede pasar del peso calculado la de arriba.
const ROUND_UP = 1.06;
// Hacer cinco veces las reps que se buscaban es una errata (101 por 10).
const TYPO = 5;
// Empujón para progresar: alrededor de una rep más que la última vez.
const PROGRESS = 1.025;
// Parón: desde tres semanas, medio punto por día, hasta un 15 %.
const BREAK_DAYS = 21;
const BREAK_LOSS = 0.005;
const MAX_BREAK_LOSS = 0.15;
// Antes de existir las bajadas (hasta ese día) se apuntaban como series sueltas: con bastante
// menos peso y este descanso como mucho, aquí cuentan como bajada (los datos no se tocan).
const OLD_DROP_UNTIL = "2026-12-29";
const OLD_DROP_REST = 15;
const OLD_DROP_WEIGHT = 0.75;
// Fuerza que queda al bajar el peso sin descansar, si no hay dropsets de los que aprenderla.
const DROP_KEEPS = 0.65;
// Lo que se pierde al enlazar en super-serie dos ejercicios del mismo músculo sin descansar:
// lo mismo que entre una serie y su bajada. Se recupera como el descanso corto.
const SUPERSET_LOSS = 1 - DROP_KEEPS;
// Lo que se tarda en pasar de un ejercicio al otro.
const SUPERSET_REST = 10;
// Fuerza a una rep según peso y reps. Cada rep de más vale más con poco peso (mancuernas,
// aislamiento) que con mucho, y las primeras más que las últimas. La forma sale de 303.494
// series reales; REP_LAB la suaviza hasta lo medido en laboratorio en press banca.
const REP_POWER = 0.85;
const REP_BASE = -2.55;
const REP_SLOPE = 4.58;
const REP_LAB = 1.25;
// Por debajo, la fórmula deja de valer: se usa la de este peso.
const REP_MIN_KG = 5;

const repScale = (kg: number) => REP_LAB * (REP_BASE + REP_SLOPE * Math.log(Math.max(REP_MIN_KG, kg)));

// Fuerza (kg a una rep) de hacer esas reps al límite con ese peso.
export const maxFrom = (kg: number, reps: number) => kg * (1 + Math.max(0, reps - 1) ** REP_POWER / repScale(kg));

// Al revés: las reps al límite que salen con ese peso, con decimales.
export const repsFrom = (max: number, kg: number) =>
  max <= kg ? max / kg : 1 + (repScale(kg) * (max / kg - 1)) ** (1 / REP_POWER);

// Y el peso con el que salen esas reps. El peso está a los dos lados de la cuenta: se busca
// partiendo el hueco por la mitad.
export function kgFrom(max: number, reps: number): number {
  let [low, high] = [0, max];
  for (let i = 0; i < 40; i++) {
    const middle = (low + high) / 2;
    if (maxFrom(middle, reps) < max) low = middle;
    else high = middle;
  }
  return high;
}

type Muscles = Pick<Exercise, "id" | "muscle_group_primary" | "muscle_group_secondary">;

type Load = { weight: number; reps: number };

// Una serie efectiva hecha, con sus bajadas dentro.
export type DoneSet = {
  exerciseId: number;
  weight: number;
  unit: string;
  equipment?: string | null;
  // Lastre o ayuda, en peso corporal; `weight` ya lo lleva.
  extra?: number;
  reps: number;
  effort: number | null;
  drops: number;
  // Peso y reps de cada bajada, para aprender cuánto se aguanta sin descansar.
  dropSets?: Load[];
  // Descanso antes de la serie, en segundos.
  rest?: number | null;
  // Reps que se buscaban, si había objetivo.
  target?: number;
  // Ejercicio hecho justo antes en la misma super-serie.
  partner?: number | null;
};
// capacity: parte de la fuerza con la que se llegó a ella; fresh: su fuerza en fresco.
type PastSet = DoneSet & { capacity: number; fresh: number };
type Session = { date: string; gymId: number | null; sets: PastSet[] };
type Day = { date: string; done: DoneSet[] };
// Del día más reciente al más antiguo: las series de cada ejercicio y manera de hacerlo
// (kindKey) y los entrenos enteros.
export type SuggestHistory = { sessions: Map<string, Session[]>; days: Day[] };

// drops: peso de cada bajada (null = la que ya está hecha). why vacío = sin explicación.
// extra: lastre o ayuda; ausente si en este ejercicio nunca se ha usado.
export type Suggestion = { weight: number; extra?: number; unit: string; reps: number; why: string; drops?: (number | null)[] };

const reserveOf = (effort: number | null) => (effort === null ? UNKNOWN_RESERVE : (RESERVE[effort - 1] ?? UNKNOWN_RESERVE));

const cleanReps = (reps: number, target?: number | null) => (target && reps >= target * TYPO ? target : reps);

const missed = (set: DoneSet) => set.target !== undefined && set.reps < set.target;
// Sin esfuerzo anotado, no llegar a las reps que se buscaban es ir al límite.
const effortOf = (set: DoneSet) => set.effort ?? (missed(set) ? 5 : null);

function strength(set: DoneSet): number {
  return maxFrom(toKg(set.weight, set.unit), cleanReps(set.reps, set.target) + reserveOf(effortOf(set)));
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
    const effort = effortOf(set);
    const tiring = (effort === null ? UNKNOWN_TIRING : (TIRING[effort - 1] ?? UNKNOWN_TIRING)) + set.drops * DROP_TIRING;
    return sum + tiring * overlap(exerciseById.get(set.exerciseId), now);
  }, 0);
}

// Parte de la fuerza que queda con esa fatiga.
export function remaining(fatigue: number): number {
  return 1 - MAX_LOSS * (1 - Math.exp(-fatigue / LOSS_SETS));
}

// Cansancio que se arrastra de otros entrenos recientes, en series equivalentes, y el más
// reciente que trabajó ese mismo músculo.
function carried(now: Muscles, date: string, days: Day[], exerciseById: Map<number, Exercise>) {
  let sets = 0;
  let from: string | null = null;
  for (const day of days) {
    const share = CARRY[daysBetween(day.date, date)];
    if (share === undefined) continue;
    // Lo de otros músculos ya no cuenta de un entreno a otro.
    const same = day.done.filter((s) => overlap(exerciseById.get(s.exerciseId), now) > OTHER);
    sets += fatigueFor(now, same, exerciseById) * share;
    if (from === null && same.some((s) => overlap(exerciseById.get(s.exerciseId), now) === SAME)) from = day.date;
  }
  return { sets, from };
}

// Parte de la fuerza que queda al empezar una serie: lo hecho antes hoy, lo arrastrado de
// otros días y lo que falte por recuperar desde la serie anterior.
export function capacityFor(
  now: Muscles,
  before: DoneSet[],
  exerciseById: Map<number, Exercise>,
  carry: number,
  rest: number | null | undefined,
  partner?: number | null
): number {
  const last = before[before.length - 1];
  let unrecovered = 0;
  if (partner != null) {
    unrecovered = SUPERSET_LOSS * Math.exp(-(rest ?? SUPERSET_REST) / REST_RECOVERY) * overlap(exerciseById.get(partner), now);
  } else if (last) {
    const real = rest == null || rest < REAL_REST ? UNKNOWN_REST : rest;
    unrecovered = REST_LOSS * Math.exp(-real / REST_RECOVERY) * overlap(exerciseById.get(last.exerciseId), now);
  }
  return remaining(carry + fatigueFor(now, before, exerciseById)) * (1 - unrecovered);
}

// Series efectivas de cada ejercicio, del día más reciente al más antiguo.
export function buildSuggestHistory(workouts: Workout[], exerciseById: Map<number, Exercise>): SuggestHistory {
  const sessions = new Map<string, Session[]>();
  const days: Day[] = [];
  // Del más antiguo al más reciente: cada día arrastra lo de los anteriores.
  const oldestFirst = [...workouts].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
  for (const workout of oldestFirst) {
    const done: DoneSet[] = [];
    const byKind = new Map<string, PastSet[]>();
    let lastWeight = 0;
    const inOrder = inRounds(
      [...workout.sets].sort((a, b) => a.order - b.order),
      (s) => s.superset_group,
      (s) => s.exercise_id,
      (s) => s.is_drop === true
    );
    for (const { set: raw, partner } of inOrder) {
      if (raw.is_warmup || raw.reps <= 0) continue;
      const last = done[done.length - 1];
      const oldDrop =
        workout.date < OLD_DROP_UNTIL &&
        raw.rest_seconds != null &&
        raw.rest_seconds <= OLD_DROP_REST &&
        raw.weight <= lastWeight * OLD_DROP_WEIGHT;
      lastWeight = raw.weight;
      if ((raw.is_drop || oldDrop) && last?.exerciseId === raw.exercise_id) {
        last.drops += 1;
        last.dropSets = [...(last.dropSets ?? []), { weight: raw.weight, reps: raw.reps }];
        continue;
      }
      const exercise = exerciseById.get(raw.exercise_id);
      const set: PastSet = {
        exerciseId: raw.exercise_id,
        weight: raw.weight,
        ...setupOf(raw, exercise),
        ...(raw.bw_extra ? { extra: raw.bw_extra } : {}),
        reps: cleanReps(raw.reps, raw.target_reps),
        effort: raw.effort ?? null,
        drops: 0,
        rest: raw.rest_seconds ?? null,
        partner,
        target: raw.target_reps ?? undefined,
        capacity: 1,
        fresh: 0,
      };
      if (exercise && set.weight > 0) {
        const carry = carried(exercise, workout.date, days, exerciseById).sets;
        set.capacity = capacityFor(exercise, done, exerciseById, carry, set.rest, partner);
        set.fresh = strength(set) / set.capacity;
        const key = kindKey(exercise.id, set.unit, set.equipment);
        byKind.set(key, [...(byKind.get(key) ?? []), set]);
      }
      done.push(set);
    }
    for (const [key, sets] of byKind) {
      sessions.set(key, [{ date: workout.date, gymId: workout.gym_id ?? null, sets }, ...(sessions.get(key) ?? [])]);
    }
    days.unshift({ date: workout.date, done });
  }
  return { sessions, days };
}

// Media de lo más reciente a lo más antiguo, que cuenta cada vez menos.
function faded(values: number[]): number {
  const weights = values.map((_, i) => AGING ** i);
  return values.reduce((sum, value, i) => sum + value * weights[i], 0) / weights.reduce((a, b) => a + b, 0);
}

const best = (sets: PastSet[]) => Math.max(...sets.map((s) => s.fresh));

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

// Saltos del peso libre en kg, que son los mismos en cualquier gimnasio: la barra, un disco de
// 1,25 por lado; las mancuernas, de 1 en 1 hasta 10 kg y luego de 2,5 en 2,5. Dos cuentan
// juntas. null = máquina, polea o sin equipo: mandan los pesos ya usados.
type Free = { step: (weight: number) => number; bar: boolean } | null;
function freeWeights(equipment: string | null | undefined, unit: string): Free {
  if (unit !== "kg") return null;
  if (equipment === "barbell") return { step: () => 2.5, bar: true };
  if (equipment === "dumbbells") return { step: (weight) => (weight < 20 ? 2 : 5), bar: false };
  if (equipment === "dumbbell") return { step: (weight) => (weight < 10 ? 1 : 2.5), bar: false };
  return null;
}

// El peso que existe por debajo (o igual). No todas las barras pesan 20: los saltos se cuentan
// desde lo ya usado (con una de 14,5, el siguiente es 17).
function rung(limit: number, known: number[], free: NonNullable<Free>): number {
  const step = free.step(limit);
  // Con dos barras distintas, la del peso usado más cercano por debajo.
  const from = [...known].reverse().find((w) => w <= limit) ?? known[0] ?? 0;
  const base = free.bar ? from % step : 0;
  return base + Math.floor((limit - base) / step + 1e-9) * step;
}

// El siguiente peso por encima: uno ya usado o, si es el más alto, otro salto como el último.
function nextUp(weight: number, known: number[], free: Free): number {
  const above = known.find((w) => w > weight);
  if (free) {
    const next = rung(weight, known, free) + free.step(weight);
    // Uno ya usado antes del siguiente salto dice qué hay de verdad (mancuernas de 2 en 2).
    return above !== undefined && above <= weight + free.step(weight) ? above : next;
  }
  if (above !== undefined) return above;
  const below = [...known].reverse().find((w) => w < weight);
  const usual = weight < 10 ? 1 : weight < 20 ? 2 : weight % 5 === 0 ? 5 : 2.5;
  // Un hueco grande no es un salto de la máquina, es que faltan pesos por probar.
  const gap = below !== undefined && weight - below <= Math.max(usual, weight * 0.2) ? weight - below : usual;
  return Math.round((weight + gap) * 100) / 100;
}

type Input = {
  // Con el equipo de hoy, que puede no ser el habitual.
  exercise: Exercise;
  unit: string;
  history: SuggestHistory;
  exerciseById: Map<number, Exercise>;
  // Series efectivas ya hechas hoy, de cualquier ejercicio.
  done: DoneSet[];
  goal: TrainingGoal;
  bodyKg: number | null;
  today: string;
  // Descanso habitual entre series, el que se supone para las que faltan.
  restSeconds?: number;
  // Zonas con lesión activa que toca el ejercicio (utils/injuryMap.ts).
  injuredAreas: string[];
  // El ejercicio que va justo antes en su super-serie.
  partner?: number | null;
  // Dónde se entrena hoy y cómo se llama cada espacio.
  gymId?: number | null;
  gymNames?: Map<number, string>;
};

const nextRest = ({ partner, restSeconds }: Input) => (partner != null ? SUPERSET_REST : restSeconds);

const FIXED = ["machine", "cable"];
const FREE = ["barbell", "dumbbells", "dumbbell"];
const keyOf = ({ exercise, unit }: Input) => kindKey(exercise.id, unit, exercise.equipment);
const isOneOf = (list: string[], { equipment }: Exercise) => equipment != null && list.includes(equipment);

// En máquina y polea, lo hecho en este espacio; si no hay, lo apuntado sin espacio y, si
// tampoco, lo de otros. El peso libre pesa igual en todas partes, y el cuerpo también: en
// peso corporal solo la ayuda, que es una máquina, va por espacio.
function sessionsOf(input: Input): Session[] {
  const { history, exercise, unit, gymId } = input;
  const all = (history.sessions.get(keyOf(input)) ?? [])
    .map((s) => ({ ...s, sets: s.sets.filter((set) => set.unit === unit) }))
    .filter((s) => s.sets.length > 0);
  if (gymId != null && unit === "bw") {
    const valid = all.filter((s) => s.gymId === gymId || !s.sets.some((set) => (set.extra ?? 0) < 0));
    return valid.length > 0 ? valid : all;
  }
  if (gymId == null || !isOneOf(FIXED, exercise)) return all;
  const here = all.filter((s) => s.gymId === gymId);
  const nowhere = all.filter((s) => s.gymId === null);
  return here.length > 0 ? here : nowhere.length > 0 ? nowhere : all;
}

// "El 26 dic" o, si el peso viene de la máquina de otro espacio, "El 26 dic, en Basic-Fit,".
function whenAndWhere({ exercise, gymId, gymNames }: Input, session: Session): string {
  const name = session.gymId !== null && gymId != null && session.gymId !== gymId && isOneOf(FIXED, exercise)
    ? gymNames?.get(session.gymId)
    : undefined;
  return `El ${dateLabel(session.date)}${name ? `, en ${name},` : ""}`;
}

function doneToday({ done, exercise, unit }: Input): DoneSet[] {
  const kind = kindKey(exercise.id, unit, exercise.equipment);
  return done.filter((s) => s.unit === unit && s.weight > 0 && s.reps > 0 && kindKey(s.exerciseId, s.unit, s.equipment) === kind);
}

// "Ayer entrenaste pecho.", si es lo que explica pedir menos. null = no lo explica.
function carryReason({ exercise, today }: Input, carry: { sets: number; from: string | null }, less: boolean): string | null {
  if (!less || carry.from === null || carry.sets < CARRY_NOTICE || !exercise.muscle_group_primary) return null;
  const ago = daysBetween(carry.from, today);
  const muscle = exercise.muscle_group_primary.toLowerCase();
  if (ago === 0) return `Hoy ya has entrenado ${muscle}.`;
  return `${ago === 1 ? "Ayer" : `El ${dateLabel(carry.from)}`} entrenaste ${muscle}.`;
}

const comparable = (a: number, b: number) => Math.max(a, b) <= Math.min(a, b) * OTHER_MACHINE;

// Fuerza en fresco de cada serie de hoy.
function freshToday(input: Input, mine: DoneSet[]): number[] {
  const { exercise, exerciseById, done } = input;
  const carry = carried(exercise, input.today, input.history.days, exerciseById).sets;
  return mine.map((set) => strength(set) / capacityFor(exercise, done.slice(0, done.indexOf(set)), exerciseById, carry, set.rest, set.partner));
}

// Los días hechos en la misma máquina: la del último día y, en cuanto hay series hoy, la que
// cuadre con ellas. Vacío = la de hoy es nueva.
function sameMachine(input: Input, sessions: Session[], mine: DoneSet[]): Session[] {
  if (sessions.length === 0) return sessions;
  // El peso libre pesa igual en todas partes: ningún día sobra por ser de otra máquina.
  const latest = isOneOf(FREE, input.exercise) ? sessions : sessions.filter((s) => comparable(best(s.sets), best(sessions[0].sets)));
  if (mine.length === 0) return latest;
  const today = Math.max(...freshToday(input, mine));
  // Quedarse muy por debajo sin haber apretado es una serie de tanteo, no otra máquina.
  const pushed = mine.some((s) => (effortOf(s) ?? 0) >= 4);
  const fits = (s: Session) => comparable(best(s.sets), today) || (today < best(s.sets) && !pushed);
  if (latest.some(fits)) return latest;
  return sessions.filter(fits);
}

// Fuerza en fresco (kg): el historial y, si ya hay series, lo de hoy. null = sin datos.
function estimate(input: Input, sessions: Session[], mine: DoneSet[], push: boolean) {
  const idle = sessions.length > 0 ? daysBetween(sessions[0].date, input.today) : 0;
  const paused = idle > BREAK_DAYS;
  const strengths = freshToday(input, mine);
  // La última serie dice más que la primera, que muchas veces es de tanteo.
  const today = strengths.length > 0 ? faded([...strengths].reverse()) : null;
  if (sessions.length === 0) {
    return today === null ? null : { fresh: today, idle, paused };
  }
  const recent = sessions.slice(0, SESSIONS);
  let fresh = faded(recent.map((s) => best(s.sets)));
  if (paused) {
    fresh *= 1 - Math.min(MAX_BREAK_LOSS, (idle - BREAK_DAYS) * BREAK_LOSS);
  } else if (push) {
    fresh *= PROGRESS;
  }
  if (today !== null) {
    // Tras un parón, lo de antes ya no dice nada.
    const share = paused ? 1 : TODAY_SHARE;
    fresh = fresh * (1 - share) + today * share;
  }
  return { fresh, idle, paused };
}

const shortfall = (set: DoneSet) => `Buscabas ${set.target} reps y salieron ${set.reps}.`;

// Lo que ya se ha movido hoy pone un suelo: pedir menos peso para las mismas reps o menos
// solo tiene sentido si se llegó al límite.
function provenToday(mine: DoneSet[], target: number): number {
  let floor = 0;
  for (const set of [...mine].reverse()) {
    const effort = effortOf(set);
    if (effort === 5) break;
    const reps = cleanReps(set.reps, set.target);
    if (effort !== null && effort <= 3 ? reps >= target : reps > target) floor = Math.max(floor, set.weight);
  }
  return floor;
}

const extraOf = (set: DoneSet) => set.extra ?? 0;
// Lastres y ayudas ya usados. Vacío = siempre el cuerpo solo, y no se propone otra cosa.
const usedExtras = (sets: DoneSet[]) => [...new Set(sets.map(extraOf).filter((e) => e !== 0))].sort((a, b) => a - b);
const HELP_STEP = 5;
const ADDED_STEP = 2.5;

// El siguiente más duro (menos ayuda, más lastre) o más fácil: uno ya usado que esté cerca o
// un salto normal. Solo hacia donde ya se ha ido alguna vez; si no, el mismo.
function extraStep(from: number, used: number[], harder: boolean): number {
  if (harder && from < 0) {
    const limit = Math.min(0, from + HELP_STEP);
    return used.find((e) => e > from && e <= limit) ?? limit;
  }
  if (harder) {
    if (!used.some((e) => e > 0)) return from;
    return used.find((e) => e > from && e <= from + HELP_STEP) ?? from + ADDED_STEP;
  }
  const below = [...used].reverse().find((e) => e < from);
  if (from > 0) return Math.max(0, below ?? 0, from - HELP_STEP);
  if (!used.some((e) => e < 0)) return from;
  return below !== undefined && below >= from - HELP_STEP ? below : from - HELP_STEP;
}

// El lastre o la ayuda con los que se mueve ese peso, sin pasarse.
function extraFor(ideal: number, body: number, used: number[]): number {
  // Lo que falta hasta el peso ideal, con el mismo margen que las placas.
  const extra = ideal * 1.03 - body;
  if (extra >= 0) {
    const added = used.filter((e) => e > 0);
    if (added.length === 0) return 0;
    return Math.max([...added].reverse().find((e) => e <= extra) ?? 0, Math.floor(extra / ADDED_STEP) * ADDED_STEP);
  }
  if (!used.some((e) => e < 0)) return 0;
  const grid = Math.floor(extra / HELP_STEP) * HELP_STEP;
  return [...used].reverse().find((e) => e <= extra && e >= grid - HELP_STEP) ?? grid;
}

// null = no hay un día anterior con el que comparar.
export function suggest(input: Input): Suggestion | null {
  const { exercise, unit, exerciseById, done, bodyKg, injuredAreas } = input;
  const all = sessionsOf(input);
  if (all.length === 0) return null;

  const mine = doneToday(input);
  const sessions = sameMachine(input, all, mine);
  const last = sessions[0] ?? all[0];
  const position = mine.length;
  // La misma serie del último día: respeta a quien va subiendo o bajando de peso.
  const reference = last.sets[Math.min(position, last.sets.length - 1)];
  const previous = mine[position - 1];
  const previousThen = last.sets[Math.min(position - 1, last.sets.length - 1)];
  const offScript =
    previous !== undefined &&
    // En peso corporal el total cambia con la báscula: cuenta el lastre o la ayuda.
    (unit === "bw" ? extraOf(previous) !== extraOf(previousThen) : previous.weight !== previousThen?.weight);
  const hurt = injuredAreas.length > 0;

  const { fresh, idle, paused } = estimate(input, sessions, mine, !hurt && reference.effort !== 5)!;
  const carry = carried(exercise, input.today, input.history.days, exerciseById);
  const capacity = capacityFor(exercise, done, exerciseById, carry.sets, nextRest(input), input.partner);
  const available = fresh * capacity;

  const { reps: range, reserve } = goalInfo(input.goal);
  const usualReps = last.sets.map((s) => s.reps);
  const min = range?.[0] ?? Math.max(3, Math.min(...usualReps));
  const max = range?.[1] ?? Math.max(min + 2, Math.min(20, Math.max(...usualReps)));
  // Lo que se permite subir de reps con el mismo peso: una, o más si sobró, y las que
  // se ganen por llegar hoy menos cansado que entonces.
  const allowed = (from: DoneSet, then: number) => {
    if (hurt) return from.reps;
    const spare = from.effort === null || from.effort >= 4 ? 1 : from.effort === 3 ? 2 : 4;
    const kg = toKg(from.weight, unit);
    const gained = repsFrom(maxFrom(kg, from.reps) * (capacity / then), kg) - from.reps;
    return from.reps + spare + Math.max(0, Math.round(gained));
  };
  // De una serie a la siguiente con el mismo peso no se piden más de dos reps menos.
  const floor = (weight: number) => (previous && previous.weight === weight ? previous.reps - 2 : 1);
  const repsAt = (weight: number) =>
    Math.max(floor(weight), Math.round(repsFrom(available, toKg(weight, unit)) - reserve));

  const result = (weight: number, reps: number): Suggestion => ({ weight, unit, reps: Math.max(1, reps), why: why(weight, reps) });
  function why(weight: number, reps: number): string {
    const then = formatSetLine(reference.weight, unit, reference.reps, exercise.equipment, reference.extra);
    if (hurt && weight >= reference.weight) return `Sin subir, por la lesión de ${injuredAreas.join(" y ")}.`;
    if (previous && missed(previous) && load(weight, reps, unit) < load(previous.weight, previous.target!, unit)) return shortfall(previous);
    if (previous?.effort === 5 && (weight < previous.weight || reps < previous.reps)) return "La anterior fue al límite.";
    if (offScript || (position > 0 && (paused || weight < reference.weight))) return "Según la serie anterior de hoy.";
    if (paused) return `Hace ${Math.floor(idle / 7)} semanas que no lo haces.`;
    const tired = position === 0 ? carryReason(input, carry, load(weight, reps, unit) < load(reference.weight, reference.reps, unit)) : null;
    if (tired) return tired;
    const felt = effortLabel(reference.effort)?.toLowerCase();
    return `${whenAndWhere(input, last)} hiciste ${then}${felt ? `, ${felt}` : ""}.`;
  }

  if (unit === "bw") {
    const body = bodyKg ?? reference.weight - extraOf(reference);
    const from = offScript ? previous : reference;
    const most = allowed(from, offScript ? capacity : reference.capacity);
    const used = usedExtras([...sessions.flatMap((s) => s.sets), ...mine]);
    // Sin peso que cambiar, lo que sube son las reps.
    if (used.length === 0) return result(body, Math.min(repsAt(body), most));

    const at = (extra: number) => Math.max(0, body + extra);
    const withExtra = (extra: number, reps: number) => ({ ...result(at(extra), reps), extra });
    const now = extraOf(from);
    const reps = Math.min(repsAt(at(now)), most);
    const harder = extraStep(now, used, true);
    if (reps > max && !hurt && harder !== now) {
      return repsAt(at(harder)) >= min ? withExtra(harder, Math.min(repsAt(at(harder)), max, from.reps)) : withExtra(now, max);
    }
    const easier = extraStep(now, used, false);
    if (reps < min && easier !== now && repsAt(at(easier)) >= min) return withExtra(easier, Math.min(repsAt(at(easier)), max));
    return withExtra(now, reps);
  }

  const anchor = offScript ? previous.weight : reference.weight;
  const known = [...new Set([...sessions.flatMap((s) => s.sets.map((x) => x.weight)), ...mine.map((s) => s.weight)])].sort((a, b) => a - b);

  const reps = Math.min(repsAt(anchor), offScript ? allowed(previous, capacity) : allowed(reference, reference.capacity));
  if (reps > max && !hurt) {
    const up = nextUp(anchor, known, freeWeights(exercise.equipment, unit));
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

// Una serie efectiva del ejercicio, hecha o no, con las reps que se buscan.
export type PlannedSet = {
  id: number;
  target?: number;
  weight: number | null;
  reps: number | null;
  drops: { target?: number; weight: number | null; reps: number | null }[];
};

const load = (weight: number, reps: number, unit: string) => maxFrom(toKg(weight, unit), reps);

// Parte de la fuerza que queda en cada bajada. Manda lo de hoy, luego los dropsets de este
// ejercicio y, si no hay, los de cualquier otro.
function dropKeeps(input: Input, mine: DoneSet[]): number {
  const { history } = input;
  const ratios = (sets: DoneSet[]) =>
    sets.flatMap((set) =>
      (set.dropSets ?? []).flatMap((drop, i, all) => {
        const before = i === 0 ? set : all[i - 1];
        const ratio = load(drop.weight, drop.reps, set.unit) / load(before.weight, before.reps, set.unit);
        return ratio >= 0.35 && ratio < 1 ? [ratio] : [];
      })
    );
  const mean = (list: number[]) => (list.length > 0 ? list.reduce((a, b) => a + b, 0) / list.length : null);
  const all = [...history.sessions.values()].flat();
  const past =
    mean(ratios((history.sessions.get(keyOf(input)) ?? []).flatMap((s) => s.sets))) ?? mean(ratios(all.flatMap((s) => s.sets))) ?? DROP_KEEPS;
  const today = mean(ratios(mine));
  return today === null ? past : past * (1 - TODAY_SHARE) + today * TODAY_SHARE;
}

// El peso más cercano sin pasarse que se puede poner: uno ya usado si los hay alrededor
// (las placas de la máquina), o el salto normal. Por arriba, un salto como mucho. Un peso ya
// usado vale hasta `most`: con saltos de 5 kg, bajar un disco deja la serie lejos del límite.
function loadable(ideal: number, known: number[], free: Free, most = ideal): number {
  const limit = ideal * 1.03;
  const below = [...known].reverse().find((w) => w <= Math.max(limit, most));
  if (below !== undefined && below >= limit) return below;
  const above = known.find((w) => w > limit);
  // Entre dos placas separadas (32 y 39), la de arriba si es la más cercana y se pasa poco.
  if (most > ideal && above !== undefined && above <= ideal * ROUND_UP && above - ideal < ideal - (below ?? 0)) return above;
  if (below !== undefined && above !== undefined && below >= above * 0.75) return below;
  // Fuera de lo ya usado, los saltos del peso libre se conocen.
  if (free) return Math.max(free.step(limit), rung(limit, known, free), below ?? 0);
  const fives = known.length >= 3 && known.every((w) => w % 5 === 0);
  const step = fives ? 5 : limit < 10 ? 1 : limit < 20 ? 2 : 2.5;
  const grid = Math.max(step, Math.floor(limit / step) * step);
  if (below === undefined) return grid;
  if (above !== undefined) return Math.max(below, grid);
  const up = nextUp(below, known, null);
  if (up <= limit) return up;
  // Placas con números raros (39, 45, 52): entre medias no hay nada.
  return known.some((w) => w >= 20 && w % 2.5 !== 0) ? below : Math.max(below, grid);
}

// Con las reps decididas (utils/plan.ts), el peso de cada serie por hacer y de sus bajadas.
// El mapa va por id de serie; sin historial, empieza a dar pesos tras la primera serie.
export function suggestPlan(input: Input, sets: PlannedSet[]): Map<number, Suggestion> {
  const { exercise, unit, exerciseById, bodyKg, injuredAreas } = input;
  const hints = new Map<number, Suggestion>();
  const mine = doneToday(input);
  const sessions = sameMachine(input, sessionsOf(input), mine);
  const last = sessions[0];
  const previous = mine[mine.length - 1];
  const hurt = injuredAreas.length > 0;
  const pending = (set: PlannedSet) => set.reps === null && set.target !== undefined;
  const first = sets.find(pending);
  // La serie del último día más parecida a lo que se busca.
  const reference = last?.sets.reduce((a, b) =>
    Math.abs(b.reps - (first?.target ?? 0)) < Math.abs(a.reps - (first?.target ?? 0)) ? b : a
  );
  const estimated = estimate(input, sessions, mine, !hurt && reference?.effort !== 5);
  const { reserve } = goalInfo(input.goal);
  const free = freeWeights(exercise.equipment, unit);
  // La fuerza en fresco es una estimación: no se pide más que un empujón sobre la mejor
  // serie hecha de verdad, aunque fuera con cansancio.
  const shown = [...sessions.slice(0, SESSIONS).flatMap((s) => s.sets), ...mine].map(strength);
  const ceiling = Math.max(0, ...shown) * (hurt ? 1 : PROGRESS);
  const keeps = dropKeeps(input, mine);
  const past = [...sessions.flatMap((s) => s.sets), ...mine];
  const used = (list: number[]) => [...new Set(list.filter((w) => w > 0))].sort((a, b) => a - b);
  const known = used(past.map((s) => s.weight));
  const knownDrops = used([...known, ...past.flatMap((s) => s.dropSets?.map((d) => d.weight) ?? [])]);
  // Lo que se llevará encima al llegar a cada serie: lo hecho y las que van delante.
  const before = [...input.done];
  const carry = carried(exercise, input.today, input.history.days, exerciseById);

  const why = (weight: number, reps: number): string => {
    if (hurt && last && weight >= Math.max(...last.sets.map((s) => s.weight))) {
      return `Sin subir, por la lesión de ${injuredAreas.join(" y ")}.`;
    }
    if (previous && missed(previous)) return shortfall(previous);
    if (previous) return previous.effort === 5 ? "La anterior fue al límite." : "Según la serie anterior de hoy.";
    if (estimated!.paused) return `Hace ${Math.floor(estimated!.idle / 7)} semanas que no lo haces.`;
    const tired = carryReason(input, carry, load(weight, reps, unit) < load(reference!.weight, reference!.reps, unit));
    if (tired) return tired;
    const felt = effortLabel(reference!.effort)?.toLowerCase();
    return `${whenAndWhere(input, last)} hiciste ${formatSetLine(reference!.weight, unit, reference!.reps, exercise.equipment, reference!.extra)}${felt ? `, ${felt}` : ""}.`;
  };

  for (const set of sets) {
    let weight = set.weight;
    let extra: number | undefined;
    if (pending(set) && estimated) {
      const target = set.target!;
      const some = reference ?? previous!;
      const body = bodyKg ?? some.weight - extraOf(some);
      const extras = unit === "bw" ? usedExtras(past) : [];
      if (unit === "bw" && extras.length === 0) {
        weight = body;
      } else {
        const available = Math.min(ceiling, estimated.fresh * capacityFor(exercise, before, exerciseById, carry.sets, nextRest(input), input.partner));
        const kgFor = (reps: number) => kgFrom(available, reps) / toKg(1, unit);
        if (unit === "bw") {
          extra = extraFor(Math.max(kgFor(target + reserve), provenToday(mine, target)), body, extras);
          if (hurt) extra = Math.min(extra, Math.max(...(last?.sets ?? mine).map(extraOf)));
          weight = Math.max(0, body + extra);
        } else {
          weight = loadable(kgFor(target + reserve), known, free, hurt ? undefined : kgFor(target));
          weight = Math.max(weight, provenToday(mine, target));
        }
        if (hurt && unit !== "bw") weight = Math.min(weight, Math.max(...(last?.sets ?? mine).map((s) => s.weight)));
      }
      hints.set(set.id, { weight, unit, reps: target, why: set === first ? why(weight, target) : "", ...(extra === undefined ? {} : { extra }) });
      before.push({ exerciseId: exercise.id, weight, unit, equipment: exercise.equipment, reps: target, effort: reserve >= 2 ? 3 : 4, drops: set.drops.length });
    }
    // Las bajadas salen del peso que lleve la serie: el escrito o, si no, el sugerido.
    let from = set.weight ?? weight;
    let reps = set.reps ?? set.target;
    if (unit === "bw" || from === null || reps === undefined || !set.drops.some((d) => d.target !== undefined && d.reps === null)) {
      continue;
    }
    const drops: (number | null)[] = [];
    for (const drop of set.drops) {
      if (drop.reps === null && drop.target !== undefined) {
        const ideal: number = kgFrom(load(from, reps, unit) * keeps, drop.target) / toKg(1, unit);
        const next: number = loadable(ideal, knownDrops.filter((w) => w < from!), free);
        drops.push(next);
        from = drop.weight ?? next;
        reps = drop.target;
      } else {
        drops.push(null);
        from = drop.weight ?? from;
        reps = drop.reps ?? reps;
      }
    }
    const hint = hints.get(set.id) ?? { weight: from, unit, reps, why: "" };
    hints.set(set.id, { ...hint, drops });
  }
  return hints;
}
