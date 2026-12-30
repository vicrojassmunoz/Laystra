import { Workout } from "../src/types/workout";
import { Closing, closingDetail, closingRecords, gainKg, headline, previousOf } from "../src/utils/closing";

const row = (id: number, unit: "kg" | "bw", sets: [number, string, string][]) => ({
  exercise: {
    exercise_id: id,
    exercise_name: `E${id}`,
    unit,
    target_sets: sets.length,
    order: 0,
    superset_group: null,
  },
  sets: sets.map(([setId, weight, reps]) => ({ id: setId, weight, reps })),
});
const best = new Map([
  ["1|", { weight: 50, unit: "kg", volumeKg: 400 }],
  ["2|bw", { weight: 70, unit: "bw", volumeKg: 420 }],
]);

test("récords: solo series con reps y una línea por serie", () => {
  const records = closingRecords(
    [row(1, "kg", [[1, "52,5", "8"], [2, "60", ""], [3, "50", "8"]]), row(2, "bw", [[4, "", "9"]]), row(3, "kg", [[5, "99", "9"]])],
    best,
    70
  );
  expect(records).toEqual([
    { key: 1, exercise: "E1", kind: "peso y volumen", line: "52,5 kg × 8" },
    { key: 4, exercise: "E2", kind: "volumen", line: "PC 70 kg × 9" },
  ]);
  expect(closingRecords([row(1, "kg", [[1, "60", "0"]])], best, null)).toEqual([]);
});

test("mismo peso en dos series: un solo récord, con la mejor", () => {
  expect(closingRecords([row(1, "kg", [[1, "60", "8"], [2, "60", "10"]])], best, null)).toEqual([
    { key: 2, exercise: "E1", kind: "peso y volumen", line: "60 kg × 10" },
  ]);
  // Con el peso corporal manda ese, no lo que quedara escrito.
  expect(closingRecords([row(2, "bw", [[1, "60", "7"], [2, "55", "8"]])], best, 71)).toHaveLength(1);
  // Con pesos distintos son dos marcas distintas.
  expect(closingRecords([row(1, "kg", [[1, "60", "2"], [2, "50", "10"]])], best, null).map((r) => r.kind)).toEqual(["peso", "volumen"]);
});

const closing: Closing = {
  workoutId: 9,
  routineId: 3,
  title: "Pull",
  free: null,
  figure: "heracles",
  date: "2026-12-22",
  sets: 25,
  volumeKg: 1200,
  durationSeconds: 3120,
  pending: false,
  records: [],
};
const past = (id: number, date: string, weight: number, routine_id: number | null = 3): Workout => ({
  id,
  date,
  routine_id,
  sets: [{ id: 1, workout_id: id, exercise_id: 1, weight, reps: 10, order: 0, unit: "kg", superset_group: null }],
});

test("compara con la vez anterior de la misma rutina, solo si es más", () => {
  const workouts = [past(1, "2026-12-01", 90), past(2, "2026-12-15", 100), past(9, "2026-12-22", 120), past(4, "2026-12-20", 1, 5)];
  expect(previousOf(closing, workouts)?.id).toBe(2);
  expect(gainKg(closing, workouts[1])).toBe(200);
  expect(gainKg({ ...closing, volumeKg: 900 }, workouts[1])).toBeNull();
  expect(previousOf({ ...closing, routineId: null }, workouts)).toBeNull();
});

test("textos: sin tiempo ni kilos inventados", () => {
  expect(closingDetail(closing)).toBe("25 series en 52 min");
  expect(closingDetail({ sets: 1, durationSeconds: 20 })).toBe("1 serie");
  expect(closingDetail({ sets: 0, durationSeconds: 720 })).toBe("12 min");
  expect(closingDetail({ sets: 0, durationSeconds: null })).toBe("Solo calentamiento");
  expect(headline({ ...closing, volumeKg: 13740 })).toBe("13.740 kg");
  expect(headline({ ...closing, volumeKg: 0 })).toBeNull();
});
