import { Exercise } from "../src/types/exercise";
import { Workout, WorkoutSet } from "../src/types/workout";
import { DoneSet, PlannedSet, buildSuggestHistory, capacityFor, fatigueFor, kgFrom, maxFrom, remaining, repsFrom, suggest, suggestPlan } from "../src/utils/suggest";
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
  exerciseId: e.id, weight, unit: e.unit, equipment: e.equipment, reps, effort, drops,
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
  expect(buildSuggestHistory(past, byId).sessions.get("1|")![0].sets.map((s) => [s.weight, s.drops])).toEqual([[40, 2], [40, 0]]);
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
  expect(ask(past, { exercise: PULLUP })).toMatchObject({ weight: 70, reps: 10 });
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

const planned = (targets: number[], drops = 0): PlannedSet[] =>
  targets.map((target, id) => ({
    id, target, weight: null, reps: null,
    drops: Array.from({ length: drops }, () => ({ target, weight: null, reps: null })),
  }));
const plan = (
  workouts: Workout[], sets: PlannedSet[],
  { done = [] as DoneSet[], injuredAreas = [] as string[], exercise = PRESS } = {}
) => {
  const hints = suggestPlan(
    { exercise, unit: exercise.unit, history: buildSuggestHistory(workouts, byId), exerciseById: byId, done, goal: "hipertrofia", bodyKg: 70, today: "2026-12-29", injuredAreas },
    sets
  );
  return sets.map((s) => hints.get(s.id));
};

test("15, 12, 10 y 8: menos reps, más peso, siempre las reps pedidas", () => {
  const hints = plan([workout("2026-12-22", [PRESS, 40, 10, 4], [PRESS, 40, 9, 4])], planned([15, 12, 10, 8]));
  expect(hints.map((h) => h!.reps)).toEqual([15, 12, 10, 8]);
  const weights = hints.map((h) => h!.weight);
  expect(weights).toEqual([...weights].sort((a, b) => a - b));
  expect(weights[0]).toBeLessThan(40);
  expect(weights[3]).toBeGreaterThanOrEqual(40);
  expect(weights[3]).toBeLessThanOrEqual(45);
  expect(hints[0]!.why).toBe("El 22 dic hiciste 40 kg × 10, dura.");
  expect(hints[1]!.why).toBe("");
});

test("en una máquina solo salen sus placas", () => {
  const past = [workout("2026-12-22", [PRESS, 25, 15, 3], [PRESS, 32, 15, 3], [PRESS, 39, 12, 4], [PRESS, 45, 8, 4])];
  for (const h of plan(past, planned([15, 12, 10, 8]))) expect([25, 32, 39, 45, 51]).toContain(h!.weight);
});

test("ejercicio nuevo: nada hasta la primera serie, y con ella el resto", () => {
  const sets = planned([15, 12, 10, 8]);
  expect(plan([], sets)).toEqual([undefined, undefined, undefined, undefined]);
  const after = plan([], [{ ...sets[0], weight: 20, reps: 15 }, ...sets.slice(1)], { done: [did(PRESS, 20, 15, 4)] });
  expect(after[0]).toBeUndefined();
  expect(after.slice(1).map((h) => h!.reps)).toEqual([12, 10, 8]);
  for (const h of after.slice(1)) {
    expect(h!.weight).toBeGreaterThanOrEqual(20);
    expect(h!.weight).toBeLessThanOrEqual(25);
  }
});

test("si la primera sale al límite, bajan las siguientes", () => {
  const past = [workout("2026-12-22", [PRESS, 40, 10, 4])];
  const [first, ...rest] = planned([10, 10, 10]);
  const after = (reps: number, effort: number) =>
    plan(past, [{ ...first, weight: 40, reps }, ...rest], { done: [did(PRESS, 40, reps, effort)] })[1]!;
  expect(after(7, 5).weight).toBeLessThan(after(10, 3).weight);
  expect(after(7, 5).why).toBe("La anterior fue al límite.");
});

test("doble dropset a 8: aprende las bajadas de otros días", () => {
  const drop = { is_drop: true };
  const past = [workout("2026-12-22", [PRESS, 40, 8], [PRESS, 25, 8, null, drop], [PRESS, 14, 8, null, drop])];
  const [first] = plan(past, planned([8, 8], 2));
  expect(first!.weight).toBe(40);
  expect(first!.drops![0]).toBeGreaterThanOrEqual(20);
  expect(first!.drops![0]).toBeLessThanOrEqual(25);
  expect(first!.drops![1]).toBeLessThanOrEqual(14);
  // Con la serie hecha con otro peso, las bajadas salen de ese.
  const set = { ...planned([8], 2)[0], weight: 30, reps: 8 };
  const [light] = plan(past, [set], { done: [did(PRESS, 30, 8, 4)] });
  expect(light!.drops![0]).toBeLessThan(first!.drops![0]!);
});

test("con lesión el plan no pasa del peso del último día", () => {
  const past = [workout("2026-12-22", [PRESS, 40, 15, 1])];
  const [hint] = plan(past, planned([6]), { injuredAreas: ["hombro"] });
  expect(hint).toMatchObject({ weight: 40, why: "Sin subir, por la lesión de hombro." });
});

test("peso corporal: quedan las reps pedidas", () => {
  const [hint] = plan([workout("2026-12-22", [PULLUP, 70, 6, 3])], planned([8], 1), { exercise: PULLUP });
  expect(hint).toMatchObject({ weight: 70, reps: 8 });
  expect(hint!.drops).toBeUndefined();
});

test("el plan no se inventa fuerza por llegar descansado", () => {
  const chest: Row[] = Array.from({ length: 12 }, () => [FLY, 20, 10, 5]);
  const past = [workout("2026-12-22", ...chest, [PRESS, 18, 15], [PRESS, 20, 11], [PRESS, 20, 7])];
  const weights = plan(past, planned([15, 12, 10, 8])).map((h) => h!.weight);
  expect(weights[0]).toBeLessThanOrEqual(18);
  expect(weights[1]).toBeLessThanOrEqual(20);
  expect(Math.max(...weights)).toBeLessThanOrEqual(22.5);
});

test("el descanso cuenta: las mismas reps con menos descanso valen más", () => {
  const second = (rest_seconds: number) =>
    buildSuggestHistory([workout("2026-12-22", [PRESS, 40, 8, 4], [PRESS, 40, 8, 4, { rest_seconds }])], byId).sessions.get("1|")![0].sets[1].fresh;
  expect(second(60)).toBeGreaterThan(second(180));
  // Tras otro músculo casi da igual descansar poco.
  const loss = (e: Exercise) =>
    capacityFor(PRESS, [did(e, 20, 10, 4)], byId, 0, 180) - capacityFor(PRESS, [did(e, 20, 10, 4)], byId, 0, 30);
  expect(loss(CURL)).toBeLessThan(loss(FLY) / 5);
});

test("si ayer se entrenó el mismo músculo, hoy pide menos y lo dice", () => {
  const base = workout("2026-12-20", [PRESS, 40, 10, 4], [PRESS, 40, 10, 4]);
  const chest = (date: string, length = 12) => workout(date, ...Array.from({ length }, (): Row => [FLY, 20, 10, 5]));
  const strengthOf = (s: ReturnType<typeof ask>) => s!.weight * (1 + s!.reps / 30);
  const rested = ask([base])!;
  const tired = ask([base, chest("2026-12-28")])!;
  expect(strengthOf(tired)).toBeLessThan(strengthOf(rested));
  expect(tired.why).toBe("Ayer entrenaste pecho.");
  expect(ask([base, chest("2026-12-23")])).toEqual(rested);
  // Otro músculo ayer no cambia nada.
  expect(ask([base, workout("2026-12-28", ...Array.from({ length: 12 }, (): Row => [CURL, 10, 10, 5]))])).toEqual(rested);
  const [hint] = plan([base, chest("2026-12-28", 20)], planned([10, 10]));
  expect(hint!.weight).toBeLessThan(40);
  expect(hint!.why).toBe("Ayer entrenaste pecho.");
});

test("un ejercicio exigente antes cansa más que uno fácil", () => {
  const past = [workout("2026-12-22", [PRESS, 40, 10, 4])];
  const after = (effort: number) => plan(past, planned([10]), { done: Array.from({ length: 5 }, () => did(FLY, 20, 10, effort)) })[0]!.weight;
  expect(after(5)).toBeLessThan(after(1));
});

const RAISE = ex(6, "Hombros");
byId.set(RAISE.id, RAISE);
const inSuperset = (rest_seconds: number) => ({ superset_group: 1, rest_seconds });

test("en super-serie el segundo ejercicio llega sin descansar: pide menos", () => {
  const past = [workout("2026-12-22", [RAISE, 25, 10, 4])];
  const input = { exercise: RAISE, unit: "kg", history: buildSuggestHistory(past, byId), exerciseById: byId, goal: "hipertrofia" as TrainingGoal, bodyKg: 70, today: "2026-12-29", injuredAreas: [] };
  const first = (exercise: Exercise, partner: number | null) =>
    suggestPlan({ ...input, done: [did(exercise, 20, 12, 4)], partner }, planned([10])).get(0)!.weight;
  expect(first(SHOULDER, SHOULDER.id)).toBeLessThanOrEqual(first(SHOULDER, null) * 0.8);
  // Con un músculo que no tiene que ver, casi no cambia.
  expect(first(CURL, CURL.id)).toBe(first(CURL, null));
});

test("lo hecho en super-serie no se confunde con perder fuerza", () => {
  // Guardado por ejercicio, pero hecho por rondas.
  const rows = (extra: (rest: number) => Partial<WorkoutSet>): Row[] => [
    [SHOULDER, 20, 15, 4, extra(300)], [SHOULDER, 20, 12, 4, extra(300)],
    [RAISE, 15, 10, 4, extra(30)], [RAISE, 15, 10, 4, extra(30)],
  ];
  const fresh = (extra: (rest: number) => Partial<WorkoutSet>) =>
    buildSuggestHistory([workout("2026-12-22", ...rows(extra))], byId).sessions.get(`${RAISE.id}|`)![0].sets.map((s) => s.fresh);
  const linked = fresh(inSuperset);
  const loose = fresh((rest_seconds) => ({ rest_seconds }));
  expect(linked[0]).toBeGreaterThan(loose[0] * 1.1);
  expect(buildSuggestHistory([workout("2026-12-22", ...rows(inSuperset))], byId).days[0].done.map((s) => s.exerciseId)).toEqual([3, 6, 3, 6]);
});

test("desde que hay bajadas, bajar peso con poco descanso es otra serie", () => {
  const rows: Row[] = [[PRESS, 25, 12, 4], [PRESS, 15, 12, 3, { rest_seconds: 12 }]];
  const count = (date: string) => buildSuggestHistory([workout(date, ...rows)], byId).sessions.get("1|")![0].sets.length;
  expect(count("2026-12-22")).toBe(1);
  expect(count("2026-12-29")).toBe(2);
});

test("no pide menos peso del que hoy ha salido con margen", () => {
  const past = [workout("2026-12-22", [SHOULDER, 18, 15], [SHOULDER, 20, 11])];
  const done = [did(SHOULDER, 18, 15, 3), did(SHOULDER, 20, 12, 3), did(SHOULDER, 25, 10, 4)];
  expect(plan(past, planned([8]), { done, exercise: SHOULDER })[0]!.weight).toBe(25);
  // Al límite, sí puede bajar.
  const limit = [did(SHOULDER, 18, 15, 3), did(SHOULDER, 25, 7, 5)];
  expect(plan(past, planned([12]), { done: limit, exercise: SHOULDER })[0]!.weight).toBeLessThan(25);
});

test("quedarse corto de las reps que se buscaban baja lo siguiente y lo dice", () => {
  const past = [workout("2026-12-22", [PRESS, 40, 10, 4])];
  const after = (target?: number) => plan(past, planned([10]), { done: [{ ...did(PRESS, 40, 7), target }] })[0]!;
  expect(after(10).weight).toBeLessThanOrEqual(after().weight);
  expect(after(10).why).toBe("Buscabas 10 reps y salieron 7.");
});

test("la curva de reps cuadra con lo medido y tiene vuelta atrás", () => {
  // Press banca, Nuzzo 2024: 14,1 reps al 70 %, 8,8 al 80 % y 6,2 al 85 %.
  for (const [share, reps] of [[0.7, 14.08], [0.8, 8.82], [0.85, 6.23]]) {
    expect(Math.abs(repsFrom(100, 100 * share) - reps)).toBeLessThan(0.6);
  }
  for (const kg of [1, 2, 5, 8, 20, 60, 150])
    for (const reps of [1, 5, 12, 30]) {
      expect(kgFrom(maxFrom(kg, reps), reps)).toBeCloseTo(kg, 3);
      expect(repsFrom(maxFrom(kg, reps), kg)).toBeCloseTo(reps, 3);
      expect(maxFrom(kg * 1.05, reps)).toBeGreaterThan(maxFrom(kg, reps));
    }
  // Una rep de más dice más con poco peso.
  expect(maxFrom(10, 12) / 10).toBeGreaterThan(maxFrom(80, 12) / 80);
});

test("la caída entre series cuadra con lo medido", () => {
  // Refalo 2023, hombres, press banca al 75 %: reps de la primera a la sexta serie.
  const last = (first: number, reserve: number, effort: number) => {
    const before = Array.from({ length: 5 }, () => did(PRESS, 75, 8, effort));
    return repsFrom(maxFrom(75, first + reserve) * remaining(fatigueFor(PRESS, before, byId)), 75) - reserve;
  };
  expect(Math.abs(last(12, 0, 5) - 5)).toBeLessThan(1);
  expect(Math.abs(last(11, 1, 4) - 6)).toBeLessThan(1);
  expect(Math.abs(last(9, 3, 2) - 6)).toBeLessThan(1);
});

test("entre dos discos usados, no baja uno entero por quedarse a nada del otro", () => {
  const past = [workout("2026-12-22", [PRESS, 20, 15, 3], [PRESS, 25, 11, 4])];
  expect(plan(past, planned([12, 12]))[0]!.weight).toBe(25);
});

test("un atleta simulado sigue el plan 12-10-8 sin quedarse corto de reps", () => {
  let real = 60;
  const past = [workout("2026-10-01", [PRESS, 36, 12, 4], [PRESS, 40, 9, 4])];
  const short: number[] = [];
  for (let day = 1; day <= 24; day++) {
    const today = new Date(Date.UTC(2026, 9, 1 + day * 4)).toISOString().slice(0, 10);
    const done: DoneSet[] = [];
    for (const [i, target] of [12, 10, 8].entries()) {
      const hint = suggestPlan(
        { exercise: PRESS, unit: "kg", history: buildSuggestHistory(past, byId), exerciseById: byId, done, goal: "hipertrofia", bodyKg: 70, today, injuredAreas: [] },
        planned([12, 10, 8]).slice(i)
      ).get(i)!;
      const able = Math.floor(repsFrom(real * capacityFor(PRESS, done, byId, 0, null), hint.weight));
      short.push(target - able);
      const spare = able - target;
      done.push({ ...did(PRESS, hint.weight, Math.max(1, Math.min(target, able)), spare >= 3 ? 2 : spare === 2 ? 3 : spare === 1 ? 4 : 5), target });
    }
    past.push(workout(today, ...done.map((d): Row => [PRESS, d.weight, d.reps, d.effort, { target_reps: d.target }])));
    real *= 1.006;
  }
  // Al estrenar un peso puede faltar alguna rep más, pero una vez.
  expect(short.filter((s) => s > 2).length).toBeLessThanOrEqual(1);
  expect(short.filter((s) => s > 0).length / short.length).toBeLessThan(0.3);
  expect(Math.max(...past.at(-1)!.sets.map((s) => s.weight))).toBeGreaterThan(44);
});

test("en otra máquina manda la serie de hoy, y al volver se recupera la de siempre", () => {
  const mine = workout("2026-12-22", [PRESS, 25, 12, 4], [PRESS, 25, 11, 4]);
  const other = workout("2026-12-26", [PRESS, 45, 12, 4], [PRESS, 45, 11, 4]);
  const next = (past: Workout[], done: DoneSet[]) => plan(past, planned([12]), { done })[0]!.weight;
  // Lo mismo que si nunca se hubiera hecho en la otra.
  expect(next([mine], [did(PRESS, 45, 12, 4)])).toBe(next([], [did(PRESS, 45, 12, 4)]));
  // Antes de la primera serie, la del último día; después, la que cuadre.
  expect(next([mine, other], [])).toBeGreaterThanOrEqual(40);
  expect(next([mine, other], [did(PRESS, 25, 12, 4)])).toBe(next([mine], [did(PRESS, 25, 12, 4)]));
  expect(ask([mine], { done: [did(PRESS, 45, 12, 4)] })!.weight).toBeGreaterThanOrEqual(40);
});

test("una serie de tanteo no es otra máquina", () => {
  const past = [workout("2026-12-22", [PRESS, 40, 12, 4], [PRESS, 40, 11, 4])];
  const after = (effort: number | null) => plan(past, planned([12]), { done: [did(PRESS, 20, 12, effort)] })[0]!.weight;
  expect(after(null)).toBeGreaterThan(after(5));
});

test("entre dos placas separadas, la más cercana si se pasa poco", () => {
  const past = [workout("2026-12-22", [PRESS, 25, 15, 3], [PRESS, 32, 15, 3], [PRESS, 39, 12, 4], [PRESS, 45, 8, 4])];
  // Tras 32 × 15 fácil, 12 reps no se quedan otra vez en 32.
  expect(plan(past, planned([12]), { done: [did(PRESS, 32, 15, 2)] })[0]!.weight).toBe(39);
});

test("101 reps buscando 10 es una errata, no un récord", () => {
  const past = (reps: number) => [workout("2026-12-22", [CURL, 14, 12, 4], [CURL, 14, reps, 4, { target_reps: 10 }])];
  const next = (reps: number, done: DoneSet[] = []) => plan(past(reps), planned([10]), { exercise: CURL, done })[0]!;
  expect(next(101)).toEqual(next(10));
  const today = (reps: number) => next(10, [{ ...did(CURL, 14, reps, 4), target: 10 }]).weight;
  expect(today(101)).toBe(today(10));
});

describe("equipo y espacio", () => {
  const SFA = 1;
  const BASIC = 2;
  const with_ = (e: Exercise, equipment: Exercise["equipment"]) => ({ ...e, equipment });
  const at = (gym_id: number | null, w: Workout): Workout => ({ ...w, gym_id });
  const askAt = (exercise: Exercise, workouts: Workout[], gymId: number | null = null, targets = [10], done: DoneSet[] = []) =>
    suggestPlan(
      {
        exercise, unit: exercise.unit, history: buildSuggestHistory(workouts, new Map([[exercise.id, exercise]])),
        exerciseById: new Map([[exercise.id, exercise]]), done, goal: "hipertrofia", bodyKg: 70, today: "2026-12-29",
        injuredAreas: [], gymId, gymNames: new Map([[SFA, "SFA"], [BASIC, "Basic-Fit"]]),
      },
      planned(targets)
    ).get(0)!;
  const past = (exercise: Exercise, sfa = 40, basic = 48) => [
    at(SFA, workout("2026-12-20", [exercise, sfa, 10, 4])),
    at(BASIC, workout("2026-12-26", [exercise, basic, 10, 4])),
  ];

  test("en polea manda lo hecho en el espacio de hoy", () => {
    const pulley = with_(PRESS, "cable");
    expect(askAt(pulley, past(pulley), SFA)).toMatchObject({ weight: 40, why: expect.stringContaining("El 20 dic hiciste") });
    expect(askAt(pulley, past(pulley), BASIC).weight).toBeGreaterThanOrEqual(48);
  });

  test("sin nada aquí, lo de otro espacio, y se dice", () => {
    const pulley = with_(PRESS, "machine");
    const other = past(pulley).slice(1);
    expect(askAt(pulley, other, SFA).why).toContain("El 26 dic, en Basic-Fit, hiciste");
    // Lo apuntado sin espacio va antes que lo de otro, y no se le pone nombre.
    const mixed = [at(null, workout("2026-12-19", [pulley, 40, 10, 4])), ...other];
    expect(askAt(pulley, mixed, SFA).why).toContain("El 19 dic hiciste");
  });

  test("sin espacio elegido o sin equipo, como siempre", () => {
    const pulley = with_(PRESS, "cable");
    expect(askAt(pulley, past(pulley), null).why).toContain("El 26 dic hiciste");
    expect(askAt(PRESS, past(PRESS), SFA)).toEqual(askAt(PRESS, past(PRESS), null));
  });

  test("la barra pesa igual en todas partes", () => {
    const bar = with_(PRESS, "barbell");
    expect(askAt(bar, past(bar), SFA)).toEqual(askAt(bar, past(bar), BASIC));
    expect(askAt(bar, past(bar), SFA).why).toContain("El 26 dic hiciste");
  });

  test("con mancuernas, si hoy no cuadra con lo apuntado, manda hoy", () => {
    const pair = with_(PRESS, "dumbbells");
    const hint = askAt(pair, [workout("2026-12-22", [pair, 10, 12, 4])], null, [12], [did(pair, 25, 12, 4)]);
    expect(hint.weight).toBeGreaterThanOrEqual(20);
  });

  test("al subir de peso, uno ya usado va antes que el salto habitual", () => {
    const up = (equipment: Exercise["equipment"], from: number, other: number) => {
      const e = with_(PRESS, equipment);
      const catalog = new Map([[e.id, e]]);
      const history = buildSuggestHistory(
        [workout("2026-12-19", [e, other, 8, 4]), workout("2026-12-22", [e, from, 12, 2])], catalog
      );
      return suggest({ exercise: e, unit: "kg", history, exerciseById: catalog, done: [], goal: "hipertrofia", bodyKg: 70, today: "2026-12-29", injuredAreas: [] })!.weight;
    };
    expect(up("dumbbells", 24, 28)).toBe(28);
    expect(up("dumbbell", 12, 14)).toBe(14);
    expect(up("barbell", 14.5, 40)).toBe(17);
  });

  test("solo pesos que existen", () => {
    const pair = with_(PRESS, "dumbbells");
    const one = with_(PRESS, "dumbbell");
    const weights = (e: Exercise, kg: number) =>
      [6, 8, 10, 12, 15, 20].map((reps) => askAt(e, [workout("2026-12-22", [e, kg, 10, 4])], null, [reps]).weight);
    for (const kg of [10, 16, 20, 30, 50]) {
      // Uno ya usado siempre vale. Dos: de 2 en 2 hasta 20 kg entre las dos; después, de 5 en 5.
      expect(weights(pair, kg).filter((w) => w !== kg && (w < 20 ? w % 2 : w % 5) !== 0)).toEqual([]);
      expect(weights(one, kg).filter((w) => w !== kg && (w < 10 ? w % 1 : w % 2.5) !== 0)).toEqual([]);
    }
    const ez = with_(CURL, "barbell");
    // Una barra de 14,5 va a 17, no a 15.
    expect(askAt(ez, [workout("2026-12-22", [ez, 14.5, 12, 2])], null, [8]).weight % 2.5).toBe(2);
  });
});
