import type { SetDraft } from "../components/SupersetBlock";
import { BodyMetric } from "../types/bodyMetric";
import { Exercise, WeightUnit } from "../types/exercise";
import { WorkoutSet } from "../types/workout";
import { parseDecimalInput } from "./number";
import { convertWeight } from "./weightUnit";

export type EditSetDraft = SetDraft;

export type EditExerciseGroup = {
  exerciseId: number;
  supersetGroup: number | null;
  unit: WeightUnit;
  sets: EditSetDraft[];
};

// Filas editables de un entreno de Historial, agrupadas por tramos contiguos de
// mismo ejercicio, super-serie y unidad (una super-serie A-B-A genera dos grupos
// de A). La unidad es del grupo: fundir series en kg y en lb reescribiría unas
// con la unidad de las otras al guardar.
export function buildEditGroups(
  sets: WorkoutSet[],
  nextId: () => number,
  exerciseById: Map<number, Exercise>
): EditExerciseGroup[] {
  const groups: EditExerciseGroup[] = [];

  for (const set of sets) {
    const draft: EditSetDraft = {
      id: nextId(),
      weight: String(set.weight),
      reps: String(set.reps),
      restSeconds: set.rest_seconds ?? null,
      warmup: set.is_warmup ?? false,
    };
    const unit = (set.unit ?? exerciseById.get(set.exercise_id)?.unit ?? "kg") as WeightUnit;

    const last = groups[groups.length - 1];
    if (
      last &&
      last.exerciseId === set.exercise_id &&
      last.supersetGroup === set.superset_group &&
      last.unit === unit
    ) {
      last.sets.push(draft);
    } else {
      groups.push({
        exerciseId: set.exercise_id,
        supersetGroup: set.superset_group,
        unit,
        sets: [draft],
      });
    }
  }

  return groups;
}

// Peso corporal en la fecha del entreno (o el primero que haya, si es anterior a
// todos). `metrics` viene de más nuevo a más viejo.
export function bodyWeightOn(metrics: BodyMetric[], date: string): number | null {
  return (metrics.find((m) => m.date <= date) ?? metrics[metrics.length - 1])?.weight ?? null;
}

// Cambio de unidad de un grupo. En PC el peso es el corporal; al salir de PC se
// conserva la cifra (ya estaba en kg) y entre kg y lb se convierte.
export function withUnit(
  group: EditExerciseGroup,
  unit: WeightUnit,
  bodyKg: number | null
): EditExerciseGroup {
  if (group.unit === unit) {
    return group;
  }
  const sets = group.sets.map((set) => {
    if (unit === "bw") {
      return { ...set, weight: bodyKg != null ? String(bodyKg) : "" };
    }
    const parsed = parseDecimalInput(set.weight);
    const from = group.unit === "bw" ? "kg" : group.unit;
    return parsed === null ? set : { ...set, weight: String(convertWeight(parsed, from, unit)) };
  });
  return { ...group, unit, sets };
}
