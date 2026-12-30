import { SetDraft } from "../src/components/SupersetBlock";
import { WorkoutSet, WorkoutSetCreate } from "../src/types/workout";
import { dropJustDone, dropSets, inheritedDrops, lastDoneIndex, newDrop } from "../src/utils/drops";
import { buildEditGroups } from "../src/utils/editGroups";
import { draftToWorkout } from "../src/utils/unsavedWorkout";
import { mapDrafts } from "../src/utils/setup";
import { summarizeByExercise, workoutStats } from "../src/utils/workoutSummary";

let id = 100;
const nextId = () => id++;
const press: SetDraft = {
  id: 1,
  weight: "40",
  reps: "8",
  drops: [{ id: 2, weight: "25", reps: "8" }, { id: 3, weight: "14,5", reps: "6" }],
};
const main: WorkoutSetCreate = {
  effort: 4, exercise_id: 1, weight: 40, reps: 8, order: 4, unit: "kg", rest_seconds: 90, is_warmup: false, superset_group: null,
  target_reps: null, suggested_weight: null, equipment: null, bw_extra: null,
};
const saved = (rows: WorkoutSetCreate[]): WorkoutSet[] => rows.map((r, i) => ({ ...r, id: i + 1, workout_id: 1 }));

test("las bajadas se guardan detrás de su serie, sin descanso; sin reps no se guardan", () => {
  const set = { ...press, drops: [...press.drops!, { id: 4, weight: "10", reps: "" }] };
  expect(dropSets(set, main, null)).toEqual([
    { ...main, weight: 25, reps: 8, order: 5, rest_seconds: null, effort: null, is_drop: true },
    { ...main, weight: 14.5, reps: 6, order: 6, rest_seconds: null, effort: null, is_drop: true },
  ]);
  expect(dropSets({ ...press, drops: [{ id: 2, weight: "", reps: "8" }] }, main, null)).toBeNull();
  expect(dropSets({ ...press, drops: [{ id: 2, weight: "", reps: "8" }] }, { ...main, unit: "bw" }, 70)?.[0].weight).toBe(70);
});

test("una serie nueva copia las bajadas con su peso y sin reps", () => {
  const { drops } = inheritedDrops([press, { id: 9, weight: "20", reps: "", warmup: true }], nextId);
  expect(drops?.map((d) => [d.weight, d.reps])).toEqual([["25", ""], ["14,5", ""]]);
  expect(new Set(drops?.map((d) => d.id)).size).toBe(2);
  expect(inheritedDrops([{ id: 1, weight: "40", reps: "8" }], nextId)).toEqual({});
});

test("en series ya creadas, cada bajada hereda el peso de la misma bajada anterior", () => {
  const second: SetDraft = { id: 5, weight: "40", reps: "7" };
  expect(newDrop([press, second], 1, nextId).weight).toBe("25");
  expect(newDrop([press, { ...second, drops: [press.drops![0]] }], 1, nextId).weight).toBe("14,5");
  expect(newDrop([press], 0, nextId).weight).toBe("");
});

test("el descanso solo se reinicia al apuntar una bajada", () => {
  const empty = { id: 2, weight: "25", reps: "" };
  expect(dropJustDone([empty], [{ ...empty, reps: "8" }])).toBe(true);
  expect(dropJustDone([{ ...empty, reps: "8" }], [{ ...empty, reps: "80" }])).toBe(false);
  expect(dropJustDone([], [empty])).toBe(false);
  expect(dropJustDone(press.drops, undefined)).toBe(false);
});

test("se ofrece en la última serie efectiva hecha", () => {
  expect(lastDoneIndex([press, { ...press, id: 6 }, { id: 7, weight: "40", reps: "" }])).toBe(1);
  expect(lastDoneIndex([{ ...press, warmup: true }])).toBe(-1);
});

test("cambiar de unidad alcanza a las bajadas", () => {
  expect(mapDrafts(press, (d) => ({ weight: `${d.weight}!` })).drops?.map((d) => d.weight)).toEqual(["25!", "14,5!"]);
});

test("editar en Historial: vuelven dentro de su serie y se guardan igual", () => {
  const rows = [main, ...dropSets(press, main, null)!, { ...main, order: 7 }];
  const [group] = buildEditGroups(saved(rows), nextId, new Map());
  expect(group.sets).toHaveLength(2);
  expect(group.sets[0].effort).toBe(4);
  expect(dropSets(group.sets[0], main, null)).toEqual(rows.slice(1, 3));
});

test("cuentan para el volumen, no como series, y se enseñan con la suya", () => {
  const sets = saved([main, main, ...dropSets(press, main, null)!, main]);
  expect(workoutStats({ id: 1, date: "2026-12-29", routine_id: null, sets })).toEqual({
    exercises: 1, sets: 3, volumeKg: 960 + 200 + 87,
  });
  expect(summarizeByExercise(sets, new Map())[0].runs).toEqual([
    { weight: "40 kg", reps: [8], warmup: false, top: true },
    { weight: "40 kg", reps: [8], warmup: false, top: true, drops: ["25 kg × 8", "14,5 kg × 6"] },
    { weight: "40 kg", reps: [8], warmup: false, top: true },
  ]);
});

test("un entreno olvidado conserva sus bajadas", () => {
  const exercise = { exercise_id: 1, exercise_name: "Press", unit: "kg" as const, target_sets: 1, order: 0, superset_group: null };
  const workout = draftToWorkout(
    { day: "2026-12-29", formTarget: null, formRows: [{ exercise, sets: [press, { ...press, id: 8 }] }], notes: "", clientId: null, segmentStart: null, lastSetAt: null },
    null,
    "12345678"
  );
  expect(workout?.sets.map((s) => [s.weight, s.order, s.is_drop ?? false])).toEqual([
    [40, 0, false], [25, 1, true], [14.5, 2, true], [40, 3, false], [25, 4, true], [14.5, 5, true],
  ]);
});
