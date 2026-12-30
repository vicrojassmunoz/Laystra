import { bodyWeightOn, buildEditGroups, withSetup } from "../src/utils/editGroups";

const set = (id: number, unit: "kg" | "lb", weight: number) => ({
  id,
  workout_id: 1,
  exercise_id: 7,
  weight,
  reps: 5,
  order: id,
  unit,
  superset_group: null,
});

function ids() {
  let next = 1;
  return () => next++;
}

test("no funde series del mismo ejercicio en unidades distintas", () => {
  const groups = buildEditGroups([set(1, "kg", 40), set(2, "lb", 100)], ids(), new Map());

  expect(groups.map((g) => [g.unit, g.sets.map((s) => s.weight)])).toEqual([
    ["kg", ["40"]],
    ["lb", ["100"]],
  ]);
});

test("pasar a PC pone el peso corporal de esa fecha", () => {
  const metrics = [
    { id: 2, date: "2026-12-10", weight: 80, body_fat_pct: null },
    { id: 1, date: "2026-11-01", weight: 78, body_fat_pct: null },
  ];
  const [group] = buildEditGroups([set(1, "kg", 20)], ids(), new Map());

  expect(bodyWeightOn(metrics, "2026-11-20")).toBe(78);
  expect(bodyWeightOn(metrics, "2026-10-01")).toBe(78);
  expect(withSetup(group, { unit: "bw", equipment: null }, 78).sets[0].weight).toBe("78");
});
