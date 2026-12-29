import { Exercise } from "../src/types/exercise";
import { Workout, WorkoutSet } from "../src/types/workout";
import { DoneSet, buildSuggestHistory, fatigueFor, remaining, suggest } from "../src/utils/suggest";
import { TrainingGoal } from "../src/utils/trainingGoal";

const ex = (id: number, primary: string, secondary: string[] = [], unit: Exercise["unit"] = "kg"): Exercise => ({
  id, name: `E${id}`, unit, muscle_group_primary: primary, muscle_group_secondary: secondary,
});
const PRESS = ex(1, "Pecho", ["Tríceps", "Hombros"]);
const FLY = ex(2, "Pecho");
const SHOULDER = ex(3, "Hombros", ["Tríceps"]);
const CURL = ex(4, "Bíceps");
const PULLUP = ex(5, "Espalda", ["Bíceps"], "bw");
const byId = new Map([PRESS, FLY, SHOULDER, CURL, PULLUP].map((e) => [e.id, e]));

type Row = [exercise: Exercise, weight: number, reps: number, effort?: number | null, extra?: Partial<WorkoutSet>];
let nextId = 1;
const workout = (date: string, ...rows: Row[]): Workout => {
  const id = nextId++;
  return {
    id, date, routine_id: null,
    sets: rows.map(([e, weight, reps, effort = null, extra], order) => ({
      id: order, workout_id: id, exercise_id: e.id, weight, reps, order, unit: e.unit, superset_group: null, effort, ...extra,
    })),
  };
};
const did = (e: Exercise, weight: number, reps: number, effort: number | null = null, drops = 0): DoneSet => ({
  exerciseId: e.id, weight, unit: e.unit, reps, effort, drops,
});
const ask = (
  workouts: Workout[],
  { exercise = PRESS, done = [] as DoneSet[], goal = "hipertrofia" as TrainingGoal, injuredAreas = [] as string[], today = "2026-12-29", bodyKg = 70 as number | null } = {}
) =>
  suggest({
    exercise, unit: exercise.unit, history: buildSuggestHistory(workouts, byId), exerciseById: byId,
    done, goal, bodyKg, today, injuredAreas,
  });

test("sin un día anterior no sugiere nada", () => {
  expect(ask([])).toBeNull();
  expect(ask([workout("2026-12-22", [FLY, 20, 10])])).toBeNull();
  expect(ask([workout("2026-12-22", [PRESS, 20, 10, null, { is_warmup: true }])])).toBeNull();
});

test("primero suben las reps; al llenar el rango, el peso", () => {
  expect(ask([workout("2026-12-22", [PRESS, 40, 8, 4])])).toMatchObject({ weight: 40, reps: 9 });
  expect(ask([workout("2026-12-22", [PRESS, 40, 12, 3])])).toMatchObject({ weight: 45 });
  expect(ask([workout("2026-12-22", [PRESS, 36, 12, 3])])).toMatchObject({ weight: 38.5 });
  // Con pesos ya usados, el siguiente es uno de ellos.
  expect(ask([workout("2026-12-22", [PRESS, 39, 12, 3], [PRESS, 45, 7, 5])])).toMatchObject({ weight: 45 });
});

test("el esfuerzo cambia la sugerencia con el mismo peso y reps", () => {
  const reps = [2, 3, 4, 5].map((effort) => ask([workout("2026-12-22", [PRESS, 40, 8, effort])])!.reps);
  expect(reps).toEqual([...reps].sort((a, b) => b - a));
  expect(reps[0]).toBeGreaterThan(reps[3]);
  expect(ask([workout("2026-12-22", [PRESS, 40, 8, 5])])!.reps).toBeLessThanOrEqual(8);
});

test("llegar cansado del mismo músculo baja; de otro, casi nada", () => {
  const past = [workout("2026-12-22", [PRESS, 40, 10, 4], [PRESS, 30, 12, 4])];
  const load = (s: ReturnType<typeof ask>) => s!.weight * (1 + s!.reps / 30);
  const freshLoad = load(ask(past));
  const chest = load(ask(past, { done: Array.from({ length: 6 }, () => did(FLY, 20, 10, 4)) }));
  const biceps = load(ask(past, { done: Array.from({ length: 6 }, () => did(CURL, 10, 10, 4)) }));
  expect(chest).toBeLessThan(biceps);
  expect(biceps).toBeLessThanOrEqual(freshLoad);
});

test("hacerlo antes o después el otro día no se confunde con perder fuerza", () => {
  const flies: Row[] = Array.from({ length: 6 }, () => [FLY, 20, 10, 4]);
  const tired = ask([workout("2026-12-22", ...flies, [PRESS, 40, 8, 4])])!;
  const rested = ask([workout("2026-12-22", [PRESS, 40, 8, 4])])!;
  // 40 x 8 con seis series encima vale más que 40 x 8 en fresco.
  expect(tired.weight * (1 + tired.reps / 30)).toBeGreaterThan(rested.weight * (1 + rested.reps / 30));
});

test("se corrige con lo que pasa hoy", () => {
  const past = [workout("2026-12-22", [PRESS, 40, 10, 4], [PRESS, 40, 9, 4], [PRESS, 35, 10, 4])];
  const after = (reps: number, effort: number) => ask(past, { done: [did(PRESS, 40, reps, effort)] })!;
  const bad = after(6, 5);
  expect(bad.weight).toBeLessThan(40);
  expect(bad.why).toBe("La anterior fue al límite.");
  expect(after(10, 3).weight).toBe(40);
});

test("las bajadas cansan, pero no son la marca", () => {
  const withDrops = [workout("2026-12-22", [PRESS, 40, 8, 4], [PRESS, 25, 20, null, { is_drop: true }])];
  expect(ask(withDrops)).toMatchObject({ weight: 40, reps: 9 });
  expect(fatigueFor(PRESS, [did(PRESS, 40, 8, 4, 2)], byId)).toBe(2);
});

test("cada objetivo lleva a su rango", () => {
  const past = [workout("2026-12-22", [PRESS, 30, 15, 4], [PRESS, 40, 9, 4], [PRESS, 45, 6, 4], [PRESS, 50, 3, 5])];
  const reps = (goal: TrainingGoal) => ask(past, { goal, done: [did(PRESS, 40, 9, 4)] })!.reps;
  expect(reps("fuerza")).toBeLessThanOrEqual(6);
  expect(reps("hipertrofia")).toBeGreaterThanOrEqual(8);
  expect(reps("acondicionamiento")).toBeGreaterThanOrEqual(12);
});

test("con lesión en la zona no sube ni peso ni reps", () => {
  const easy = [workout("2026-12-22", [PRESS, 40, 12, 1])];
  expect(ask(easy, { injuredAreas: ["hombro"] })).toEqual({
    weight: 40, unit: "kg", reps: 12, why: "Sin subir, por la lesión de hombro.",
  });
});

test("tras un parón baja y lo dice", () => {
  const past = [workout("2026-11-10", [PRESS, 40, 10, 4])];
  const back = ask(past)!;
  expect(back.reps).toBeLessThan(10);
  expect(back.why).toBe("Hace 7 semanas que no lo haces.");
});

test("los dropsets apuntados antes como series sueltas cuentan como bajadas", () => {
  const quick = { rest_seconds: 5 };
  const past = [workout("2026-12-22", [PRESS, 40, 8], [PRESS, 25, 8, null, quick], [PRESS, 14, 8, null, quick], [PRESS, 40, 7, null, { rest_seconds: 300 }])];
  expect(buildSuggestHistory(past, byId).get(1)![0].sets.map((s) => [s.weight, s.drops])).toEqual([[40, 2], [40, 0]]);
  expect(ask(past, { done: [did(PRESS, 40, 8, 4, 2)] })!.weight).toBe(40);
});

test("si hoy se coge otro peso, manda lo de hoy", () => {
  const past = [workout("2026-12-22", [PRESS, 40, 10, 4], [PRESS, 40, 9, 4])];
  const s = ask(past, { done: [did(PRESS, 30, 12, 3)] })!;
  expect(s.why).toBe("Según la serie anterior de hoy.");
  expect(s.weight).toBeLessThanOrEqual(40);
});

test("tras un parón, en cuanto hay series de hoy mandan ellas", () => {
  const past = [workout("2026-09-01", [PULLUP, 70, 6, null], [PULLUP, 70, 5, null])];
  const s = ask(past, { exercise: PULLUP, goal: "libre", done: [did(PULLUP, 70, 9), did(PULLUP, 70, 8)] })!;
  expect(s.reps).toBeGreaterThanOrEqual(6);
  expect(s.why).toBe("Según la serie anterior de hoy.");
});

test("nunca suben peso y reps a la vez", () => {
  for (let reps = 6; reps <= 20; reps++)
    for (const effort of [null, 1, 2, 3, 4, 5])
      for (const goal of ["hipertrofia", "fuerza", "acondicionamiento", "libre"] as const) {
        const s = ask([workout("2026-12-22", [PRESS, 40, reps, effort], [PRESS, 45, 6, null])], { goal })!;
        if (s.weight > 40) expect(s.reps).toBeLessThanOrEqual(reps);
      }
});

test("peso corporal: solo reps", () => {
  const past = [workout("2026-12-22", [PULLUP, 70, 6, 2])];
  expect(ask(past, { exercise: PULLUP })).toMatchObject({ weight: 70, reps: 9 });
});

test("libre se queda en las reps de siempre", () => {
  const past = [workout("2026-12-22", [CURL, 10, 15, 3], [CURL, 10, 13, 4])];
  const s = ask(past, { exercise: CURL, goal: "libre" })!;
  expect(s.reps).toBeGreaterThanOrEqual(13);
  expect(s.reps).toBeLessThanOrEqual(15);
});

// Alguien de quien se conoce la fuerza real: hace las reps que puede hasta que sobra
// una, siempre con el peso sugerido.
test("un atleta simulado progresa sin saltos ni pasarse", () => {
  let real = 50;
  const past = [workout("2026-10-01", [PRESS, 36, 9, 4])];
  const errors: number[] = [];
  let top = 36;
  for (let day = 1; day <= 24; day++) {
    const date = new Date(Date.UTC(2026, 9, 1 + day * 4)).toISOString().slice(0, 10);
    const done: DoneSet[] = [];
    const known = past.flatMap((w) => w.sets.map((s) => s.weight));
    for (let i = 0; i < 3; i++) {
      const s = ask(past, { done, today: date })!;
      const able = Math.floor(30 * ((real * remaining(fatigueFor(PRESS, done, byId))) / s.weight - 1));
      const reps = Math.max(1, Math.min(s.reps, able));
      errors.push(s.reps - able);
      done.push(did(PRESS, s.weight, reps, able - reps >= 3 ? 2 : able - reps === 2 ? 3 : able > reps ? 4 : 5));
      expect(s.weight).toBeLessThanOrEqual(Math.max(...known, ...done.map((d) => d.weight)) + 5);
    }
    past.push(workout(date, ...done.map((d): Row => [PRESS, d.weight, d.reps, d.effort])));
    top = Math.max(top, ...done.map((d) => d.weight));
    real *= 1.006;
  }
  // Nunca pide más de dos reps de las que puede, y el peso acompaña a la fuerza (+15 %).
  expect(Math.max(...errors)).toBeLessThanOrEqual(2);
  expect(errors.filter((e) => e > 0).length / errors.length).toBeLessThan(0.35);
  expect(top).toBeGreaterThan(38);
});
