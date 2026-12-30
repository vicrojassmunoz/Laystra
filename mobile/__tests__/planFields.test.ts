import { WorkoutSet } from "../src/types/workout";
import { dropSets, inheritedDrops, newDrop, withSuggested } from "../src/utils/drops";
import { buildEditGroups } from "../src/utils/editGroups";
import { planFields } from "../src/utils/plan";
import { mapDrafts } from "../src/utils/setup";
import { draftToWorkout } from "../src/utils/unsavedWorkout";

let id = 100;
const nextId = () => id++;
const set = {
  id: 1, weight: "25", reps: "8", target: 10, suggested: 22.5,
  drops: [{ id: 2, weight: "15", reps: "8", target: 10, suggested: 14 }],
};
const exercise = { exercise_id: 1, exercise_name: "Press", unit: "kg" as const, target_sets: 1, order: 0, superset_group: null };
const draft = (sets: object[]) =>
  draftToWorkout(
    { day: "2026-12-29", formTarget: null, formRows: [{ exercise, sets: sets as typeof set[] }], notes: "", clientId: null, segmentStart: null, lastSetAt: null },
    null,
    "12345678"
  )!.sets;

test("lo buscado y lo sugerido se guardan en la serie y en sus bajadas", () => {
  expect(draft([set, { id: 3, weight: "20", reps: "8" }]).map((s) => [s.weight, s.target_reps, s.suggested_weight])).toEqual([
    [25, 10, 22.5], [15, 10, 14], [20, null, null],
  ]);
  expect(planFields({ ...set, warmup: true }, "kg")).toEqual({ target_reps: null, suggested_weight: null });
  expect(planFields(set, "bw")).toEqual({ target_reps: 10, suggested_weight: null });
});

test("editar en Historial no los pierde", () => {
  const saved = draft([set]).map((s, i): WorkoutSet => ({ ...s, id: i, workout_id: 1 }));
  const [group] = buildEditGroups(saved, nextId, new Map());
  expect(draft(group.sets)).toEqual(draft([set]));
});

test("cambiar de unidad convierte también lo sugerido", () => {
  const doubled = mapDrafts(set, (d) => ({ weight: String(Number(d.weight) * 2) }));
  expect([doubled.suggested, doubled.drops![0].suggested]).toEqual([45, 28]);
});

test("una serie o bajada nueva no hereda la sugerencia de otra", () => {
  expect(inheritedDrops([set], nextId).drops![0]).not.toHaveProperty("suggested");
  expect(newDrop([set], 0, nextId).target).toBe(10);
  expect(newDrop([set], 0, nextId, false).target).toBeUndefined();
});

test("la bajada guarda lo sugerido al apuntarla, una vez", () => {
  const empty = { id: 2, weight: "", reps: "" };
  const done = { ...empty, reps: "8" };
  expect(withSuggested([empty], [done], [14])[0].suggested).toBe(14);
  expect(withSuggested([done], [{ ...done, reps: "80" }], [12])[0]).not.toHaveProperty("suggested");
  expect(withSuggested([empty], [done], undefined)[0]).not.toHaveProperty("suggested");
});
