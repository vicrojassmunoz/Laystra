import { SetDraft } from "../src/components/SupersetBlock";
import { findNextSet } from "../src/liveActivity/content";
import type { ExerciseDraft } from "../src/session/SessionContext";
import { Workout } from "../src/types/workout";
import { applySetPatch } from "../src/utils/autofill";
import { computePrFlags } from "../src/utils/pr";
import { lastWorkingWeight, setLabels, setMarks } from "../src/utils/warmup";
import { summarizeByExercise, workoutStats } from "../src/utils/workoutSummary";

// El formateador vive en un componente que arrastra módulos nativos.
jest.mock("../src/components/WeightUnitChips", () => ({
  formatSetLine: (weight: number, unit: string, reps: number) => `${weight} ${unit} × ${reps}`,
}));

const empty = (): SetDraft[] => [1, 2, 3].map((id) => ({ id, weight: "", reps: "" }));
const weights = (sets: SetDraft[]) => sets.map((s) => s.weight);

test("marcar como calentamiento retira el peso que se había copiado a las demás", () => {
  let sets = applySetPatch(empty(), 0, { weight: "20" });
  sets = applySetPatch(sets, 0, { warmup: true });
  expect(weights(sets)).toEqual(["20", "", ""]);
  sets = applySetPatch(sets, 1, { weight: "60" });
  expect(weights(sets)).toEqual(["20", "60", "60"]);
});

test("también retira el peso heredado al añadir series, pero no el de las hechas", () => {
  const sets: SetDraft[] = [
    { id: 1, weight: "20", reps: "" },
    { id: 2, weight: "20", reps: "8" },
    { id: 3, weight: "20", reps: "" },
  ];
  expect(weights(applySetPatch(sets, 0, { warmup: true }))).toEqual(["20", "20", ""]);
});

test("el calentamiento ni reparte su peso ni lo recibe", () => {
  let sets = applySetPatch(empty(), 0, { warmup: true });
  sets = applySetPatch(sets, 0, { weight: "20" });
  expect(weights(sets)).toEqual(["20", "", ""]);
  expect(weights(applySetPatch(sets, 1, { weight: "60" }))).toEqual(["20", "60", "60"]);
});

test("las series efectivas se numeran desde 1 y heredan su propio peso", () => {
  const sets = [{ weight: "60" }, { weight: "20", warmup: true }];
  expect(setLabels([{ warmup: true }, {}, {}])).toEqual(["Calent.", "Serie 1", "Serie 2"]);
  expect(lastWorkingWeight(sets)).toBe("60");
  expect(lastWorkingWeight([{ weight: "20", warmup: true }])).toBe("");
});

test("el calentamiento no da récord", () => {
  const flags = computePrFlags(
    [{ exerciseId: 1, unit: "kg", sets: [{ id: 1, weight: "100", reps: "8", warmup: true }] }],
    new Map([[1, { weight: 50, unit: "kg", volumeKg: 100 }]]),
    null
  );
  expect(flags.get(1)).toBeUndefined();
});

test("el resumen lo enseña aparte y no lo suma", () => {
  const set = { id: 1, workout_id: 1, exercise_id: 1, order: 0, unit: "kg" as const, superset_group: null };
  const workout: Workout = {
    id: 1,
    date: "2026-12-22",
    routine_id: null,
    sets: [
      { ...set, weight: 20, reps: 10, is_warmup: true },
      { ...set, weight: 60, reps: 8 },
    ],
  };
  expect(workoutStats(workout)).toEqual({ exercises: 1, sets: 1, volumeKg: 480 });
  expect(summarizeByExercise(workout.sets, new Map())[0].line).toBe("Calent. 20 kg × 10\n60 kg × 8");
});

test("la siguiente serie distingue calentamiento de efectivas", () => {
  const row = {
    exercise: { superset_group: null },
    sets: [
      { id: 1, weight: "", reps: "10", warmup: true },
      { id: 2, weight: "", reps: "" },
    ],
  } as unknown as ExerciseDraft;
  expect(findNextSet([row])).toMatchObject({ warmup: false, setNumber: 1, setTotal: 1 });
});

test("el octógono numera solo las series efectivas", () => {
  expect(setMarks([{ warmup: true }, {}, { warmup: false }])).toEqual(["", "1", "2"]);
});
