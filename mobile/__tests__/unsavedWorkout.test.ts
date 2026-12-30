import { draftToWorkout } from "../src/utils/unsavedWorkout";

const row = (id: number, unit: string, sets: [string, string][]) => ({
  exercise: {
    exercise_id: id,
    exercise_name: "x",
    unit: unit as "kg",
    target_sets: 3,
    order: 0,
    superset_group: null,
  },
  sets: sets.map(([weight, reps], i) => ({ id: i, weight, reps })),
});

const draft = (formRows: ReturnType<typeof row>[]) => ({
  day: "2026-12-21",
  formTarget: { routineId: 3, routineName: "Empuje", exercises: [] },
  formRows,
  notes: "  ",
  clientId: "abcdefgh",
  segmentStart: 0,
  lastSetAt: 1_800_000,
});

test("guarda con su fecha solo las series hechas", () => {
  const workout = draftToWorkout(
    draft([row(1, "kg", [["40,5", "8"], ["40", ""]]), row(2, "bw", [["", "10"]])]),
    78,
    "nuevo-id"
  );

  expect(workout).toMatchObject({
    client_id: "abcdefgh",
    date: "2026-12-21",
    routine_id: 3,
    notes: null,
    duration_seconds: 1800,
  });
  expect(workout!.sets.map((s) => [s.exercise_id, s.weight, s.reps, s.order])).toEqual([
    [1, 40.5, 8, 0],
    [2, 78, 10, 1],
  ]);
});

test("se guarda con su espacio; un borrador viejo, sin él", () => {
  const rows = draft([row(1, "kg", [["40", "8"]])]);
  expect(draftToWorkout({ ...rows, gymId: 2 }, null, "nuevo-id")!.gym_id).toBe(2);
  expect(draftToWorkout(rows, null, "nuevo-id")!.gym_id).toBeNull();
});

test("sin series hechas no hay entreno que guardar", () => {
  expect(draftToWorkout(draft([row(1, "kg", [["40", ""]])]), null, "nuevo-id")).toBeNull();
});
