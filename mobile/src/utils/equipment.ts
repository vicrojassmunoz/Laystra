import { Exercise } from "../types/exercise";
import { num } from "./format";
import { parseDecimalInput } from "./number";

// Mismos valores que `Equipment` en backend/app/schemas/exercise.py — copiados a mano.
export type Equipment = "machine" | "cable" | "barbell" | "dumbbells" | "dumbbell" | "other";

export const EQUIPMENT: { value: Equipment; label: string }[] = [
  { value: "machine", label: "Máquina" },
  { value: "cable", label: "Polea" },
  { value: "barbell", label: "Barra" },
  { value: "dumbbells", label: "Dos mancuernas" },
  { value: "dumbbell", label: "Una mancuerna" },
  { value: "other", label: "Otro" },
];

export function equipmentLabel(equipment: string | null | undefined): string | null {
  return EQUIPMENT.find((e) => e.value === equipment)?.label ?? null;
}

// Para filtrar, una o dos mancuernas es lo mismo.
export const EQUIPMENT_FILTERS: { label: string; values: Equipment[] }[] = [
  { label: "Máquina", values: ["machine"] },
  { label: "Polea", values: ["cable"] },
  { label: "Barra", values: ["barbell"] },
  { label: "Mancuernas", values: ["dumbbells", "dumbbell"] },
  { label: "Otro", values: ["other"] },
];

const isIn = (exercise: Exercise, label: string) =>
  EQUIPMENT_FILTERS.find((f) => f.label === label)?.values.some((v) => v === exercise.equipment) ?? false;

// Los filtros que sirven de algo con este catálogo: con uno solo no hay nada que elegir.
export function usefulFilters(exercises: Exercise[]): string[] {
  const labels = EQUIPMENT_FILTERS.map((f) => f.label).filter((label) => exercises.some((e) => isIn(e, label)));
  return labels.length > 1 ? labels : [];
}

export function withEquipment(exercises: Exercise[], label: string | null): Exercise[] {
  return label === null ? exercises : exercises.filter((e) => isIn(e, label));
}

// Dos mancuernas: se guarda la suma y se escribe y se lee el peso de una. En peso corporal
// no hay mancuernas que valgan.
export function isPair(equipment: string | null | undefined, unit: string): boolean {
  return equipment === "dumbbells" && unit !== "bw";
}

// El total que se guarda, a partir de lo escrito para una. Lo que no es un número pasa tal
// cual, para que avise quien valida.
export function pairTotal(each: string): string {
  const parsed = parseDecimalInput(each);
  return parsed === null ? each : String(Math.round(parsed * 200) / 100);
}

// Al revés: lo que se enseña en el campo de una mancuerna.
export function pairEach(total: string): string {
  const parsed = parseDecimalInput(total);
  return parsed === null ? total : num(parsed / 2).replace(".", "");
}
