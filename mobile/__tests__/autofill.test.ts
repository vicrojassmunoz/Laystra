import { SetDraft } from "../src/components/SupersetBlock";
import { applySetPatch } from "../src/utils/autofill";

const empty = (): SetDraft[] => [1, 2, 3].map((id) => ({ id, weight: "", reps: "" }));
const weights = (sets: SetDraft[]) => sets.map((s) => s.weight);

// Una pulsación por elemento, como llega de onChangeText.
function type(sets: SetDraft[], index: number, field: "weight" | "reps", ...values: string[]) {
  return values.reduce((acc, value) => applySetPatch(acc, index, { [field]: value }), sets);
}

test("teclear 80 rellena 80 en todas las series, no 8", () => {
  expect(weights(type(empty(), 0, "weight", "8", "80"))).toEqual(["80", "80", "80"]);
});

test("borrar y reescribir arrastra a las autorrellenadas", () => {
  const sets = type(empty(), 0, "weight", "8", "80", "8", "", "7", "72", "72,", "72,5");
  expect(weights(sets)).toEqual(["72,5", "72,5", "72,5"]);
});

test("una serie corregida a mano no se pisa ni arrastra a las demás", () => {
  let sets = type(empty(), 0, "weight", "8", "80");
  sets = type(sets, 1, "weight", "9", "90");
  expect(weights(sets)).toEqual(["80", "90", "80"]);
  expect(weights(type(sets, 0, "weight", "8", "85"))).toEqual(["85", "90", "85"]);
});

test("una serie con reps anotadas conserva su peso", () => {
  let sets = type(empty(), 0, "weight", "8", "80");
  sets = type(sets, 1, "reps", "5");
  expect(weights(type(sets, 0, "weight", "8", "85"))).toEqual(["85", "80", "85"]);
});

test("anotar las reps antes que el peso no corta el autorrelleno", () => {
  let sets = type(empty(), 1, "reps", "5");
  sets = type(sets, 0, "weight", "8", "80");
  expect(weights(sets)).toEqual(["80", "80", "80"]);
});
