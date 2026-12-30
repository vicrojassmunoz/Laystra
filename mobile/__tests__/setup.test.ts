import { Exercise } from "../src/types/exercise";
import { ExerciseDraft } from "../src/session/SessionContext";
import { Workout, WorkoutSet } from "../src/types/workout";
import { applySetPatch } from "../src/utils/autofill";
import { closingRecords } from "../src/utils/closing";
import { dropSets } from "../src/utils/drops";
import { buildEditGroups, withSetup } from "../src/utils/editGroups";
import { formatSetLine } from "../src/utils/format";
import { clearPlan } from "../src/utils/plan";
import { bestMarks, computePrFlags } from "../src/utils/pr";
import { buildOverviews, gainLabel, pointsOfKind } from "../src/utils/progress";
import { Setup, convertDraft, loadOf, setupFields, splitForSetup, usualSetup, withUsualSetups } from "../src/utils/setup";
import { buildSuggestHistory, suggest, suggestPlan } from "../src/utils/suggest";
import { draftToWorkout } from "../src/utils/unsavedWorkout";
import { summarizeByExercise, weightRecords } from "../src/utils/workoutSummary";

const CURL: Exercise = { id: 38, name: "Curl predicador", unit: "kg", equipment: "machine", muscle_group_primary: "Bíceps" };
const DIPS: Exercise = { id: 12, name: "Fondos", unit: "bw", equipment: null, muscle_group_primary: "Tríceps" };
const byId = new Map([CURL, DIPS].map((e) => [e.id, e]));
const [SFA, BASIC] = [1, 2];

const set = (e: Exercise, weight: number, reps: number, more: Partial<WorkoutSet> = {}): WorkoutSet => ({
  id: 0, workout_id: 0, order: 0, superset_group: null, exercise_id: e.id, weight, reps, unit: e.unit, equipment: e.equipment, ...more,
});
const workout = (id: number, date: string, gym_id: number | null, ...sets: WorkoutSet[]): Workout => ({
  id, date, routine_id: null, gym_id, sets: sets.map((s, order) => ({ ...s, id: id * 100 + order, workout_id: id, order })),
});
const one = { equipment: "dumbbell" as const };
const history = [
  workout(2, "2026-12-28", SFA, set(CURL, 10, 10, one)),
  workout(1, "2026-12-26", BASIC, set(CURL, 23, 12)),
];
const row = (e: Exercise, sets: ExerciseDraft["sets"], more: Partial<ExerciseDraft["exercise"]> = {}): ExerciseDraft => ({
  exercise: { exercise_id: e.id, exercise_name: e.name, unit: e.unit, target_sets: 1, order: 0, superset_group: null, ...more },
  sets,
});
const empty = (id = 1) => ({ id, weight: "", reps: "" });

test("viene puesto lo de la última vez en ese espacio; si no hay, lo habitual", () => {
  expect(usualSetup(CURL, history, BASIC).equipment).toBe("machine");
  expect(usualSetup(CURL, history, SFA).equipment).toBe("dumbbell");
  expect(usualSetup(CURL, history, null).equipment).toBe("dumbbell");
  // Aquí nunca: lo habitual del ejercicio y, si no lo dice, lo último.
  expect(usualSetup(CURL, history, 9).equipment).toBe("machine");
  expect(usualSetup({ ...CURL, equipment: null }, history, 9).equipment).toBe("dumbbell");
  expect(usualSetup(CURL, [], SFA)).toEqual({ unit: "kg", equipment: "machine" });
  // Lo apuntado en kg y sin equipo no manda sobre el ejercicio.
  expect(usualSetup(DIPS, [workout(1, "2026-12-22", SFA, set(DIPS, 17, 8, { unit: "kg" }))], SFA).unit).toBe("bw");
});

test("cambiar de espacio cambia el equipo solo en lo que no se ha empezado ni elegido", () => {
  const rows = [row(CURL, [empty()])];
  const here = withUsualSetups(rows, byId, history, BASIC);
  expect(here[0].exercise.equipment).toBe("machine");
  expect(withUsualSetups(here, byId, history, BASIC)).toBe(here);
  expect(withUsualSetups(here, byId, history, SFA)[0].exercise.equipment).toBe("dumbbell");
  const begun = [{ ...here[0], sets: [{ ...empty(), weight: "23" }] }];
  expect(withUsualSetups(begun, byId, history, SFA)).toBe(begun);
  const chosen = [row(CURL, [empty()], { equipment: "barbell", chosen: true })];
  expect(withUsualSetups(chosen, byId, history, SFA)).toBe(chosen);
  // Borrador de antes de guardar el equipo, ya empezado.
  expect(withUsualSetups([row(CURL, [{ ...empty(), weight: "23" }])], byId, history, SFA)[0].exercise.equipment).toBe("machine");
});

test("cambiar de equipo conserva la cifra que se ve", () => {
  const machine: Setup = { unit: "kg", equipment: "machine" };
  const pair: Setup = { unit: "kg", equipment: "dumbbells" };
  const body: Setup = { unit: "bw", equipment: null };
  expect(convertDraft(machine, pair)({ weight: "9" }).weight).toBe("18");
  expect(convertDraft(pair, machine)({ weight: "18" }).weight).toBe("9");
  expect(convertDraft(body, pair)(convertDraft(pair, body)({ weight: "18" })).weight).toBe("18");
  expect(convertDraft(machine, { unit: "kg", ...one })({ weight: "9,5" }).weight).toBe("9,5");
  expect(convertDraft(body, machine)({ weight: "", extra: -20 })).toEqual({ weight: "" });
});

test("lastre y ayuda: se guarda lo que se mueve, también en las bajadas", () => {
  expect([loadOf({ weight: "", extra: -20 }, "bw", 70), loadOf({ weight: "" }, "bw", 70), loadOf({ weight: "" }, "bw", null)]).toEqual([50, 70, null]);
  expect(loadOf({ weight: "", extra: -90 }, "bw", 70)).toBe(0);
  const draft = { ...empty(), reps: "4", drops: [{ id: 2, weight: "", reps: "6", extra: -20 }] };
  const saved = draftToWorkout(
    { day: "2026-12-30", formTarget: null, formRows: [row(DIPS, [draft]), row(CURL, [{ id: 3, weight: "10", reps: "8" }], one)], notes: "", clientId: null, segmentStart: null, lastSetAt: null },
    70,
    "12345678"
  )!.sets;
  expect(saved.map((s) => [s.weight, s.unit, s.equipment, s.bw_extra, s.is_drop ?? false])).toEqual([
    [70, "bw", null, null, false], [50, "bw", null, -20, true], [10, "kg", "dumbbell", null, false],
  ]);
});

test("formato", () => {
  expect(formatSetLine(17, "bw", 8, null, -53)).toBe("PC − 53 kg × 8");
  expect(formatSetLine(80, "bw", 5, null, 10)).toBe("PC + 10 kg × 5");
  expect(formatSetLine(70, "bw", 5)).toBe("PC 70 kg × 5");
});

test("la ayuda pasa a las siguientes sin hacer, no a las hechas ni a las que llevan otra", () => {
  const sets = [{ ...empty(1), reps: "4" }, empty(2), empty(3), { ...empty(4), extra: -40 }];
  expect(applySetPatch(sets, 1, { extra: -20 }).map((s) => s.extra)).toEqual([undefined, -20, -20, -40]);
  // Mientras se teclea "20", lo siguiente acompaña.
  const typing = applySetPatch(applySetPatch(sets, 1, { extra: -2 }), 1, { extra: -20 });
  expect(typing.map((s) => s.extra)).toEqual([undefined, -20, -20, -40]);
});

test("Historial: editar y guardar no cambia nada, y separa por equipo", () => {
  const sets = [set(DIPS, 17, 8, { bw_extra: -53 }), set(DIPS, 12, 9, { bw_extra: -58, is_drop: true }), set(CURL, 23, 8), set(CURL, 10, 8, one)];
  let id = 1;
  const groups = buildEditGroups(sets, () => id++, byId);
  expect(groups.map((g) => [g.unit, g.equipment])).toEqual([["bw", null], ["kg", "machine"], ["kg", "dumbbell"]]);
  const [dips] = groups[0].sets;
  expect([dips.weight, dips.extra]).toEqual(["70", -53]);
  const main = { exercise_id: 12, weight: loadOf(dips, "bw", 70)!, reps: 8, order: 0, superset_group: null, ...setupFields(dips, groups[0]) };
  expect([main, ...dropSets(dips, main, 70)!].map((s) => [s.weight, s.bw_extra])).toEqual([[17, -53], [12, -58]]);
  // De peso corporal a máquina queda lo que se movía, y al revés, el cuerpo.
  expect(withSetup(groups[0], { unit: "kg", equipment: "machine" }, 70).sets[0]).toMatchObject({ weight: "17" });
  expect(withSetup(groups[0], { unit: "kg", equipment: "machine" }, 70).sets[0].extra).toBeUndefined();
  expect(withSetup(groups[1], { unit: "bw", equipment: null }, 70).sets[0].weight).toBe("70");
});

test("cambiar a mitad: lo hecho se queda y lo que falta sigue aparte", () => {
  const sets = [{ id: 1, weight: "40", reps: "8" }, { id: 2, weight: "40", reps: "", autoFrom: 1 }];
  const pair: Setup = { unit: "kg", equipment: "dumbbells" };
  const [done, next] = splitForSetup(row(CURL, sets, { equipment: "machine" }), pair, () => 9);
  expect([done.exercise.equipment, done.sets]).toEqual(["machine", [sets[0]]]);
  expect([next.exercise.equipment, next.sets]).toEqual(["dumbbells", [{ id: 2, weight: "", reps: "" }]]);
  expect(splitForSetup(row(CURL, [sets[0]]), pair, () => 9)[1].sets).toEqual([{ id: 9, weight: "", reps: "" }]);
});

test("Historial: ida y vuelta a peso corporal no pierde ni duplica pesos", () => {
  let id = 1;
  const pair: Setup = { unit: "kg", equipment: "dumbbells" };
  const body: Setup = { unit: "bw", equipment: null };
  const [curl] = buildEditGroups([set(CURL, 20, 8, pair), set(CURL, 12, 8, { ...pair, is_drop: true })], () => id++, byId);
  const back = withSetup(withSetup(curl, body, 70), pair, 70);
  expect([back.sets[0].weight, back.sets[0].drops![0].weight]).toEqual(["20", "12"]);
  const [dips] = buildEditGroups([set(DIPS, 70, 8)], () => id++, byId);
  expect(withSetup(dips, pair, 70).sets[0].weight).toBe("70");
  // Sin saber el peso del cuerpo no se inventa uno.
  expect(buildEditGroups([set(DIPS, 0, 8, { bw_extra: -20 })], () => id++, byId)[0].sets[0].weight).toBe("");
});

test("quitar el objetivo no borra una bajada con ayuda", () => {
  const drops = [{ id: 2, weight: "", reps: "", target: 8, extra: -30 }];
  expect(clearPlan([{ ...empty(), target: 8, drops }])[0].drops).toEqual([{ id: 2, weight: "", reps: "", extra: -30 }]);
});

test("récords y progreso no mezclan maneras; en peso corporal cuenta la ayuda, no la báscula", () => {
  const first = workout(1, "2026-12-01", SFA, set(CURL, 10, 8, one), set(DIPS, 30, 8, { bw_extra: -40 }));
  const second = workout(2, "2026-12-08", BASIC, set(CURL, 23, 8), set(DIPS, 32, 8, { bw_extra: -40 }));
  const third = workout(3, "2026-12-15", SFA, set(CURL, 12, 8, one), set(DIPS, 40, 6, { bw_extra: -30 }));
  const all = [third, second, first];
  expect([...weightRecords(second, all, byId)]).toEqual([]);
  expect([...weightRecords(third, all, byId)]).toEqual(["38|dumbbell", "12|bw"]);

  const overviews = buildOverviews([CURL, DIPS], all);
  expect(overviews.map((o) => [o.key, o.how, gainLabel(o)])).toEqual([
    ["38|dumbbell", "Una mancuerna", "+2 kg"], ["12|bw", null, "+10 kg"], ["38|machine", "Máquina", null],
  ]);
  const point = (equipment: string | null | undefined, best_weight: number) => ({ date: "", workout_id: 1, best_weight, total_reps: 8, unit: "kg", equipment });
  const points = [point("dumbbell", 10), point("machine", 23), point(undefined, 24)];
  expect(pointsOfKind(points, overviews[2]).map((p) => p.best_weight)).toEqual([23, 24]);

  const marks = bestMarks([
    { exercise_id: 38, exercise_name: "", equipment: "machine", points },
    { exercise_id: 12, exercise_name: "", points: [{ ...point(null, 30), unit: "bw", bw_extra: -40, best_set_volume_kg: 9999 }] },
  ]);
  expect([marks.get("38|dumbbell")?.weight, marks.get("38|machine")?.weight]).toEqual([10, 24]);
  const beaten = closingRecords(
    [row(CURL, [{ id: 1, weight: "12", reps: "1" }], one), row(DIPS, [{ id: 2, weight: "", reps: "1", extra: -30 }, { id: 3, weight: "", reps: "1", extra: -40 }])],
    marks,
    75
  );
  expect(closingRecords([row(DIPS, [{ id: 2, weight: "", reps: "" }])], marks, 75)).toEqual([]);
  expect(computePrFlags([{ exerciseId: 12, unit: "bw", sets: [empty()] }], marks, 75).get(1)?.weight).toBe(false);
  expect(beaten.map((r) => r.line)).toEqual(["12 kg × 1", "PC − 30 kg × 1"]);
});

test("el resumen dice con qué solo si no es lo habitual", () => {
  const names = summarizeByExercise([set(CURL, 23, 8), set(CURL, 10, 8, one), set(DIPS, 17, 8, { bw_extra: -53 })], byId).map((e) => e.name);
  expect(names).toEqual(["Curl predicador", "Curl predicador, una mancuerna", "Fondos"]);
});

const ask = (e: Exercise, past: Workout[], more: Partial<Parameters<typeof suggest>[0]> = {}) => ({
  exercise: e, unit: e.unit, history: buildSuggestHistory(past, byId), exerciseById: byId, done: [],
  goal: "hipertrofia" as const, bodyKg: 70, today: "2026-12-30", injuredAreas: [], gymId: SFA, ...more,
});

test("las sugerencias salen de lo hecho con el mismo equipo", () => {
  expect(suggest(ask({ ...CURL, ...one }, history))!.weight).toBeLessThan(15);
  expect(suggest(ask(CURL, history))!.weight).toBeGreaterThan(20);
  expect(suggest(ask({ ...CURL, equipment: "barbell" }, history))).toBeNull();
});

test("con ayuda: menos cuando sobran reps, más si no se llega; sin haberla usado, ninguna", () => {
  const dips = (reps: number, effort: number, extra: number) =>
    [workout(1, "2026-12-26", SFA, set(DIPS, 70 + extra, reps, { bw_extra: extra || null, effort }))];
  expect(suggest(ask(DIPS, dips(12, 2, -30)))!.extra).toBe(-25);
  const steady = suggest(ask(DIPS, dips(8, 4, -30)))!;
  expect([steady.extra, steady.weight]).toEqual([-30, 40]);
  expect(suggest(ask(DIPS, dips(5, 5, -30)))!.extra).toBeLessThan(-30);
  expect(suggest(ask(DIPS, dips(4, 5, 0)))!.extra).toBeUndefined();
  // El mismo esfuerzo pesando 2 kg más necesita otra ayuda con objetivo.
  const plan = (target: number, extra: number) =>
    suggestPlan(ask(DIPS, dips(8, 4, extra)), [{ id: 1, target, weight: null, reps: null, drops: [] }]).get(1)!;
  expect(plan(12, -30).extra!).toBeLessThan(plan(5, -30).extra!);
  expect(plan(12, -30).weight).toBe(70 + plan(12, -30).extra!);
  expect(plan(12, 0)).toMatchObject({ weight: 70 });
  expect(plan(12, 0).extra).toBeUndefined();
});

test("la ayuda de otro espacio solo vale si aquí no hay nada", () => {
  const past = [
    workout(2, "2026-12-28", BASIC, set(DIPS, 50, 8, { bw_extra: -20, effort: 4 })),
    workout(1, "2026-12-26", SFA, set(DIPS, 40, 8, { bw_extra: -30, effort: 4 })),
  ];
  expect(suggest(ask(DIPS, past))!.extra).toBe(-30);
  expect(suggest(ask(DIPS, past, { gymId: BASIC }))!.extra).toBe(-20);
  expect(suggest(ask(DIPS, past, { gymId: 9 }))!.extra).toBeGreaterThan(-30);
});
