import { findSimilar } from "../src/utils/exerciseMatch";

const catalog = [
  "Press banca",
  "Press inclinado con mancuernas",
  "Press inclinado unilateral",
  "Curl martillo",
  "Sentadilla búlgara",
  "Sentadilla",
  "Elevaciones laterales",
].map((name, i) => ({ id: i + 1, name, unit: "kg" as const }));

const names = (typed: string) => findSimilar(catalog, typed).map((e) => e.name);

test("tolera erratas, orden, plurales y conectores", () => {
  expect(names("pres inclinado mancuerna")[0]).toBe("Press inclinado con mancuernas");
  expect(names("mancuerna press inclindo")[0]).toBe("Press inclinado con mancuernas");
  expect(names("elevacion lateral")).toEqual(["Elevaciones laterales"]);
  expect(names("sentadila bulgra")[0]).toBe("Sentadilla búlgara");
  expect(names("crul martillo")).toEqual(["Curl martillo"]);
});

test("una variante sugiere el parecido", () => {
  expect(names("press inclinado mancuerna agarre cerrado")[0]).toBe("Press inclinado con mancuernas");
});

test("no sugiere lo que no se parece", () => {
  expect(names("peso muerto")).toEqual([]);
  expect(names("con de la")).toEqual([]);
  expect(names("")).toEqual([]);
});
