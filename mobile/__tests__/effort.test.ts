import { effortLabel } from "../src/utils/effort";
import { draftToWorkout } from "../src/utils/unsavedWorkout";

test("de 1 a 5; sin anotar o desconocido no tiene nombre", () => {
  expect([1, 3, 5].map(effortLabel)).toEqual(["Muy fácil", "Bien", "Al límite"]);
  expect([null, undefined, 0, 6].map(effortLabel)).toEqual([null, null, null, null]);
});

test("un entreno olvidado conserva el esfuerzo, salvo en el calentamiento", () => {
  const exercise = { exercise_id: 1, exercise_name: "Press", unit: "kg" as const, target_sets: 1, order: 0, superset_group: null };
  const sets = [
    { id: 1, weight: "20", reps: "10", effort: 1, warmup: true },
    { id: 2, weight: "40", reps: "8", effort: 4 },
    { id: 3, weight: "40", reps: "7" },
  ];
  const workout = draftToWorkout(
    { day: "2026-12-29", formTarget: null, formRows: [{ exercise, sets }], notes: "", clientId: null, segmentStart: null, lastSetAt: null },
    null,
    "12345678"
  );
  expect(workout?.sets.map((s) => s.effort)).toEqual([null, 4, null]);
});
