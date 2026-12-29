import { Exercise } from "../src/types/exercise";
import { WorkoutSet } from "../src/types/workout";
import { freeWorkoutLabel, workoutLabel } from "../src/utils/workoutName";

const MUSCLES = ["Pecho", "Hombros", "Tríceps", "Espalda", "Bíceps", "Piernas", "Core", "Cardio / Otros"];
const exercises = new Map<number, Exercise>(
  MUSCLES.map((muscle_group_primary, id) => [id, { id, name: muscle_group_primary, unit: "kg", muscle_group_primary }])
);
const sets = (...done: [string, number][]): WorkoutSet[] =>
  done.flatMap(([muscle, n]) =>
    Array.from({ length: n }, () => ({
      id: 1, workout_id: 1, exercise_id: MUSCLES.indexOf(muscle), weight: 10, reps: 10, order: 0, superset_group: null,
    }))
  );
const label = (...done: [string, number][]) => freeWorkoutLabel(sets(...done), exercises);

test("empuje y tirón, con los músculos en el orden en que se hicieron", () => {
  expect(label(["Pecho", 9], ["Hombros", 16], ["Tríceps", 12])).toEqual({
    title: "Empuje", free: "Libre: pecho, hombros y tríceps", figure: "atenea",
  });
  expect(label(["Espalda", 17], ["Bíceps", 7])).toEqual({
    title: "Tirón", free: "Libre: espalda y bíceps", figure: "heracles",
  });
});

test("un solo músculo da su nombre", () => {
  expect(label(["Pecho", 4])).toEqual({ title: "Pecho", free: "Libre", figure: "atenea" });
  expect(label(["Piernas", 4])).toEqual({ title: "Pierna", free: "Libre", figure: "corredor" });
  expect(label(["Cardio / Otros", 1])).toEqual({ title: "Cardio", free: "Libre", figure: "corredor" });
});

test("un ejercicio suelto de otro grupo no cambia el título, pero se nombra", () => {
  expect(label(["Pecho", 8], ["Bíceps", 3])).toMatchObject({ title: "Pecho", free: "Libre: pecho y bíceps" });
  expect(label(["Pecho", 4], ["Tríceps", 4], ["Core", 6])).toMatchObject({
    title: "Empuje", free: "Libre: pecho, tríceps y core",
  });
});

test("repartido: tren superior o full body", () => {
  expect(label(["Pecho", 6], ["Espalda", 6])).toMatchObject({ title: "Tren superior", figure: "castor" });
  expect(label(["Pecho", 4], ["Espalda", 4], ["Piernas", 4])).toMatchObject({ title: "Full body" });
});

test("el calentamiento no cuenta y sin músculos conocidos sigue siendo Entreno libre", () => {
  const warmups = sets(["Piernas", 9]).map((s) => ({ ...s, is_warmup: true }));
  expect(freeWorkoutLabel([...warmups, ...sets(["Pecho", 3])], exercises).title).toBe("Pecho");
  expect(freeWorkoutLabel(sets(["Pecho", 3]), new Map())).toEqual({ title: "Entreno libre", free: null, figure: "castor" });
});

test("con rutina manda la rutina", () => {
  const routines = [{ id: 3, name: "Pull" }];
  expect(workoutLabel({ routine_id: 3, sets: sets(["Pecho", 3]) }, routines, exercises)).toEqual({
    title: "Pull", free: null, figure: "heracles",
  });
  expect(workoutLabel({ routine_id: null, sets: sets(["Pecho", 3]) }, routines, exercises).title).toBe("Pecho");
});
