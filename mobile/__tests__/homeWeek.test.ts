import { figureFor } from "../src/utils/figure";
import { buildWeek } from "../src/utils/homeWeek";

const PULL = { id: 3, name: "Pull Super series" };
const PUSH = { id: 4, name: "Push super series" };
const THURSDAY = new Date(2026, 11, 24, 23, 30);

test("la figura sale del nombre de la rutina; sin rutina es Cástor", () => {
  expect(figureFor(PULL)).toBe("heracles");
  expect(figureFor(PUSH)).toBe("atenea");
  expect(figureFor({ id: 9, name: "Piernas" })).toBe("corredor");
  expect(figureFor(null)).toBe("castor");
  expect(figureFor({ id: 7, name: "Rutina X" })).toBe(figureFor({ id: 7, name: "Rutina X" }));
});

test("la figura elegida manda sobre el nombre; una desconocida se ignora", () => {
  expect(figureFor({ ...PULL, figure: "castor" })).toBe("castor");
  expect(figureFor({ ...PULL, figure: "aquiles" })).toBe("aquiles");
  expect(figureFor({ ...PULL, figure: null })).toBe("heracles");
  expect(figureFor({ ...PULL, figure: "zeus" })).toBe("heracles");
  const week = buildWeek(THURSDAY, [], [{ date: "2026-12-21", routine_id: 3 }], [{ ...PULL, figure: "atenea" }]);
  expect(week[0].figure).toBe("atenea");
});

test("la semana va de lunes a domingo en fecha local", () => {
  const week = buildWeek(THURSDAY, [], [], []);
  expect(week[0].date).toBe("2026-12-21");
  expect(week[6].date).toBe("2026-12-27");
  expect(week.filter((d) => d.isToday).map((d) => d.day)).toEqual([3]);
  expect(buildWeek(new Date(2026, 11, 27), [], [], [])[0].date).toBe("2026-12-21");
});

test("hecho, preparado y vacío", () => {
  const schedule = [
    { day: 1, routine_id: 3 },
    { day: 3, routine_id: 4 },
    { day: 4, routine_id: 99 },
  ];
  const workouts = [
    { date: "2026-12-21", routine_id: null },
    { date: "2026-12-23", routine_id: null },
    { date: "2026-12-23", routine_id: 3 },
  ];
  const week = buildWeek(THURSDAY, schedule, workouts, [PULL, PUSH]);
  expect(week.map((d) => [d.status, d.figure])).toEqual([
    ["done", "castor"],
    // Tocaba y no se hizo: vacío, sin marca de fallo.
    ["empty", null],
    ["done", "heracles"],
    ["planned", "atenea"],
    // Rutina borrada.
    ["empty", null],
    ["empty", null],
    ["empty", null],
  ]);
});
