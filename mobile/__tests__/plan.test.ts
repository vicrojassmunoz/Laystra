import { applySetPatch } from "../src/utils/autofill";
import { applyPlan, clearPlan, fillReps, planDraft, planOf, planSummary } from "../src/utils/plan";

const ids = () => {
  let id = 100;
  return () => id++;
};
const empty = (id: number) => ({ id, weight: "", reps: "" });

test("prepara una serie por cada objetivo y conserva los ids", () => {
  const sets = applyPlan([empty(1)], { reps: [15, 12, 10, 8], drops: 0 }, ids());
  expect(sets.map((s) => [s.id, s.target, s.reps])).toEqual([[1, 15, ""], [100, 12, ""], [101, 10, ""], [102, 8, ""]]);
  expect(planOf(sets)).toEqual({ reps: [15, 12, 10, 8], drops: 0 });
});

test("doble dropset: dos bajadas por serie con las mismas reps", () => {
  const sets = applyPlan([empty(1)], { reps: [8, 8, 8], drops: 2 }, ids());
  expect(sets.map((s) => s.drops!.map((d) => d.target))).toEqual([[8, 8], [8, 8], [8, 8]]);
  const all = sets.flatMap((s) => [s.id, ...s.drops!.map((d) => d.id)]);
  expect(new Set(all).size).toBe(9);
});

test("cambiar el plan a mitad no toca lo hecho ni el calentamiento", () => {
  const warm = { id: 1, weight: "20", reps: "15", warmup: true };
  const done = { id: 2, weight: "40", reps: "10", effort: 4 };
  const sets = applyPlan([warm, done, { ...empty(3), weight: "40" }, empty(4)], { reps: [10, 8], drops: 0 }, ids());
  expect(sets).toEqual([warm, done, { id: 3, weight: "", reps: "", target: 8 }]);
  // Con menos series que las hechas, las hechas siguen.
  expect(applyPlan([done, { ...done, id: 5 }], { reps: [8], drops: 0 }, ids())).toHaveLength(2);
});

test("quitar el objetivo deja las series", () => {
  const sets = applyPlan([empty(1)], { reps: [8, 8], drops: 1 }, ids());
  expect(clearPlan(sets).map((s) => Object.keys(s))).toEqual([["id", "weight", "reps"], ["id", "weight", "reps"]]);
  expect(planOf(clearPlan(sets))).toBeNull();
});

test("el resumen se lee como lo diría un entrenador", () => {
  expect(planSummary({ reps: [15, 12, 10, 8], drops: 0 })).toBe("15, 12, 10 y 8 reps");
  expect(planSummary({ reps: [8, 8, 8], drops: 2 })).toBe("3 × 8 reps, con 2 bajadas");
  expect(planSummary({ reps: [12], drops: 1 })).toBe("1 × 12 reps, con 1 bajada");
});

test("escribir una serie rellena las siguientes que iban igual", () => {
  let v = ["", "", "", ""];
  for (const [i, text] of [[0, "1"], [0, "15"], [1, "1"], [1, "12"], [2, "10"], [3, "8"]] as const) v = fillReps(v, i, text);
  expect(v).toEqual(["15", "12", "10", "8"]);
  expect(fillReps(v, 0, "20")).toEqual(["20", "12", "10", "8"]);
});

test("con objetivo, el peso de una serie no se copia a las demás", () => {
  const sets = applyPlan([empty(1)], { reps: [15, 12], drops: 0 }, ids());
  expect(applySetPatch(sets, 0, { weight: "20" }).map((s) => s.weight)).toEqual(["20", ""]);
});

test("reabrir el plan a mitad cuenta también las series ya hechas", () => {
  const done = { id: 1, weight: "40", reps: "10" };
  const sets = applyPlan([done, empty(2)], { reps: [10, 8], drops: 0 }, ids());
  expect(planDraft(sets).reps).toEqual(["10", "8"]);
  expect(applyPlan(sets, { reps: [10, 6], drops: 0 }, ids()).map((s) => s.target)).toEqual([undefined, 6]);
  expect(planDraft([empty(1)]).reps).toEqual(["", "", ""]);
  expect(planDraft([1, 2, 3, 4].map(empty)).reps).toHaveLength(4);
});
