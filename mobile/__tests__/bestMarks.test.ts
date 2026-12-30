import { bestMarks } from "../src/utils/pr";

const point = (best_weight: number, unit: string, best_set_volume_kg?: number) => ({
  date: "2026-12-01",
  workout_id: 1,
  best_weight,
  total_reps: 10,
  unit,
  best_set_volume_kg,
});

test("mejor marca: compara pesos en kg y el volumen por separado", () => {
  const marks = bestMarks([
    { exercise_id: 1, exercise_name: "A", points: [point(100, "lb", 500), point(50, "kg", 400)] },
    { exercise_id: 2, exercise_name: "B", points: [] },
    { exercise_id: 3, exercise_name: "C", points: [point(20, "kg")] },
  ]);
  expect(marks.get("1|")).toEqual({ weight: 50, unit: "kg", volumeKg: 500 });
  expect(marks.has("2|")).toBe(false);
  expect(marks.get("3|")?.volumeKg).toBeNull();
});
