import { Exercise } from "../src/types/exercise";
import { Workout } from "../src/types/workout";
import { monthCells } from "../src/utils/calendar";
import { weightRecords } from "../src/utils/workoutSummary";
import { buildOverviews, filterGroups, gainLabel, topGain, weightSteps } from "../src/utils/progress";

const exercise = (id: number, unit: string) => ({ id, name: `E${id}`, unit }) as Exercise;
const workout = (id: number, date: string, sets: [number, number, boolean?][]) =>
  ({
    id,
    date,
    routine_id: null,
    sets: sets.map(([exercise_id, weight, is_warmup]) => ({ exercise_id, weight, reps: 5, is_warmup })),
  }) as Workout;

const list = buildOverviews(
  [exercise(1, "kg"), exercise(2, "kg"), exercise(3, "bw")],
  // Como llegan: de más nuevo a más viejo.
  [
    workout(3, "2026-12-20", [[1, 105], [2, 15], [3, 72], [2, 90, true]]),
    workout(2, "2026-12-10", [[1, 110]]),
    workout(1, "2026-12-01", [[1, 95], [1, 100], [2, 10], [3, 70]]),
  ]
);
const of = (id: number) => list.find((o) => o.exercise.id === id)!;

test("la subida va de lo más pesado del primer día a la mejor marca", () => {
  expect(of(1)).toMatchObject({ sessions: 3, lastDate: "2026-12-20" });
  expect(of(1).best).toMatchObject({ weight: 110, date: "2026-12-10" });
  expect(gainLabel(of(1))).toBe("+10 kg");
  expect(gainLabel(of(2))).toBe("+5 kg"); // el calentamiento no cuenta
});

test("una hoja por entreno, de más antiguo a más reciente, con baya al superar el peso", () => {
  expect(of(1).leaves).toEqual([
    { workoutId: 1, best: false, beaten: false },
    { workoutId: 2, best: true, beaten: true },
    { workoutId: 3, best: false, beaten: false },
  ]);
  // El peso corporal no da bayas y todas sus hojas valen igual.
  expect(of(3).leaves).toEqual([
    { workoutId: 1, best: true, beaten: false },
    { workoutId: 3, best: true, beaten: false },
  ]);
});

test("buscar encuentra por nombre, músculo o con erratas, y manda sobre el músculo elegido", () => {
  const named = (id: number, name: string, muscle: string) =>
    ({ id, name, unit: "kg", muscle_group_primary: muscle }) as Exercise;
  const all = [named(1, "Press banca", "Pecho"), named(2, "Curl martillo", "Bíceps"), named(3, "Pullover", "Espalda")];
  const ids = (query: string, muscle: string | null = null) =>
    filterGroups(all, { query, muscle }).flatMap((g) => g.exercises.map((e) => e.id));
  expect(ids("")).toEqual([1, 3, 2]);
  expect(ids("", "Pecho")).toEqual([1]);
  expect(ids("", "Core")).toEqual([1, 3, 2]); // sin ejercicios, como si no hubiera filtro
  expect(ids("biceps")).toEqual([2]);
  expect(ids("curl", "Pecho")).toEqual([2]);
  expect(ids("pulover")).toEqual([3]);
  expect(ids("zzzz")).toEqual([]);
});

test("el peso corporal no es una subida, y manda la proporción", () => {
  expect(gainLabel(of(3))).toBeNull();
  expect(topGain(list)?.exercise.id).toBe(2);
  expect(topGain([of(3)])).toBeNull();
});

test("el mes va de lunes a domingo, en semanas completas", () => {
  const cells = monthCells("2026-12"); // empieza en martes
  expect(cells.slice(0, 2)).toEqual([null, "2026-12-01"]);
  expect(cells).toHaveLength(35);
  expect(monthCells("2027-02")).toHaveLength(28); // lunes 1 a domingo 28
});

test("un escalón por peso seguido, el último primero; el peso corporal es uno solo", () => {
  const point = (workout_id: number, best_weight: number, unit = "kg") => ({
    date: "2026-12-01",
    workout_id,
    best_weight,
    total_reps: 30,
    unit,
  });
  const ids = (points: ReturnType<typeof point>[]) =>
    weightSteps(points, "kg").map((s) => s.points.map((p) => p.workout_id));
  expect(ids([point(1, 10), point(2, 10), point(3, 12), point(4, 10)])).toEqual([[4], [3], [1, 2]]);
  expect(ids([point(1, 70, "bw"), point(2, 71, "bw")])).toEqual([[1, 2]]);
});

test("récord es superar el peso de los entrenos anteriores, no el primero ni el corporal", () => {
  const byId = new Map([exercise(1, "kg"), exercise(3, "bw")].map((e) => [e.id, e]));
  const first = workout(1, "2026-12-01", [[1, 100], [3, 70]]);
  const second = workout(2, "2026-12-10", [[1, 110], [3, 72]]);
  const third = workout(3, "2026-12-20", [[1, 110], [1, 150, true]]);
  const all = [third, second, first];
  expect([...weightRecords(first, all, byId)]).toEqual([]);
  expect([...weightRecords(second, all, byId)]).toEqual(["1|"]);
  expect([...weightRecords(third, all, byId)]).toEqual([]);
});
