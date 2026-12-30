import { Exercise } from "../src/types/exercise";
import { isPair, pairEach, pairTotal, usefulFilters, withEquipment } from "../src/utils/equipment";
import { filterExercises, secondaryHint } from "../src/utils/exercisePicker";
import { formatSetLine, formatWeight } from "../src/utils/format";

const ex = (id: number, equipment: Exercise["equipment"], secondary: string[] = []): Exercise => ({
  id, name: `E${id}`, unit: "kg", equipment, muscle_group_primary: "Pecho", muscle_group_secondary: secondary,
});

test("se escribe una mancuerna y se guarda la suma", () => {
  expect(pairTotal("9")).toBe("18");
  expect(pairTotal("12,5")).toBe("25");
  expect(pairTotal("8,75")).toBe("17.5");
  expect(pairTotal("")).toBe("");
  // A medio teclear ya cuenta; lo que no es un peso pasa tal cual.
  expect(pairTotal("12,")).toBe("24");
  expect(pairTotal("a")).toBe("a");
});

test("y al leerla vuelve a ser una", () => {
  expect(pairEach("18")).toBe("9");
  expect(pairEach("35")).toBe("17,5");
  expect(pairEach("")).toBe("");
  for (const each of ["1", "2,5", "7,5", "22,5", "30"]) expect(pairEach(pairTotal(each))).toBe(each);
});

test("el par se enseña como 2 × 9 kg, nunca en peso corporal", () => {
  expect(formatWeight(18, "kg", "dumbbells")).toBe("2 × 9 kg");
  expect(formatSetLine(35, "lb", 8, "dumbbells")).toBe("2 × 17,5 lb × 8");
  expect(formatWeight(18, "kg", "dumbbell")).toBe("18 kg");
  expect(formatWeight(18, "kg", null)).toBe("18 kg");
  expect(formatWeight(70, "bw", "dumbbells")).toBe("PC 70 kg");
  expect(isPair("dumbbells", "bw")).toBe(false);
});

test("filtrar por equipo", () => {
  const list = [ex(1, "machine"), ex(2, "dumbbells"), ex(3, "dumbbell"), ex(4, null)];
  expect(usefulFilters(list)).toEqual(["Máquina", "Mancuernas"]);
  expect(usefulFilters([ex(1, "machine"), ex(4, null)])).toEqual([]);
  expect(withEquipment(list, "Mancuernas").map((e) => e.id)).toEqual([2, 3]);
  expect(withEquipment(list, null)).toHaveLength(4);
  expect(filterExercises(list, "maquina").map((e) => e.id)).toEqual([1]);
});

test("la pista dice el equipo y los músculos", () => {
  expect(secondaryHint(ex(1, "cable", ["Tríceps"]))).toBe("Polea, también: Tríceps");
  expect(secondaryHint(ex(1, "cable"))).toBe("Polea");
  expect(secondaryHint(ex(1, null, ["Tríceps"]))).toBe("También: Tríceps");
  expect(secondaryHint(ex(1, null))).toBeNull();
});
