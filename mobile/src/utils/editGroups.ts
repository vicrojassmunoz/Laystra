import type { SetDraft } from "../components/SupersetBlock";
import { BodyMetric } from "../types/bodyMetric";
import { Exercise, WeightUnit } from "../types/exercise";
import { WorkoutSet } from "../types/workout";
import type { Equipment } from "./equipment";
import { parseDecimalInput } from "./number";
import { Setup, convertDraft, loadOf, mapDrafts, setupOf } from "./setup";
import { convertWeight } from "./weightUnit";

export type EditSetDraft = SetDraft;

export type EditExerciseGroup = {
  exerciseId: number;
  supersetGroup: number | null;
  unit: WeightUnit;
  equipment: Equipment | null;
  // Lo que ponía antes de pasar a peso corporal, por si se vuelve atrás.
  before?: { setup: Setup; weights: Map<number, string> };
  sets: EditSetDraft[];
};

// Se conservan para reenviarlos: un PUT sin ellos los borra.
const planned = (set: WorkoutSet) => ({
  ...(set.target_reps == null ? {} : { target: set.target_reps }),
  ...(set.suggested_weight == null ? {} : { suggested: set.suggested_weight }),
});

// En peso corporal, `weight` es aquí el del cuerpo; el lastre o la ayuda va en `extra`.
// Guardado a 0 es que no se sabía cuánto pesaba el cuerpo: no se puede deducir.
const weightFields = (set: WorkoutSet) =>
  set.unit === "bw" && set.bw_extra
    ? { weight: set.weight === 0 ? "" : String(Math.round((set.weight - set.bw_extra) * 100) / 100), extra: set.bw_extra }
    : { weight: String(set.weight) };

// Filas editables de un entreno de Historial, agrupadas por tramos contiguos de
// mismo ejercicio, super-serie, unidad y equipo (una super-serie A-B-A genera dos grupos
// de A). La unidad es del grupo: fundir series en kg y en lb reescribiría unas
// con la unidad de las otras al guardar.
export function buildEditGroups(
  sets: WorkoutSet[],
  nextId: () => number,
  exerciseById: Map<number, Exercise>
): EditExerciseGroup[] {
  const groups: EditExerciseGroup[] = [];

  for (const set of sets) {
    const main = groups[groups.length - 1];
    if (set.is_drop && main?.exerciseId === set.exercise_id) {
      const owner = main.sets[main.sets.length - 1];
      owner.drops = [
        ...(owner.drops ?? []),
        { id: nextId(), ...weightFields(set), reps: String(set.reps), ...planned(set) },
      ];
      continue;
    }
    const draft: EditSetDraft = {
      id: nextId(),
      ...weightFields(set),
      reps: String(set.reps),
      restSeconds: set.rest_seconds ?? null,
      effort: set.effort ?? null,
      warmup: set.is_warmup ?? false,
      ...planned(set),
    };
    const { unit, equipment } = setupOf(set, exerciseById.get(set.exercise_id));

    const last = groups[groups.length - 1];
    if (
      last &&
      last.exerciseId === set.exercise_id &&
      last.supersetGroup === set.superset_group &&
      last.unit === unit &&
      last.equipment === equipment
    ) {
      last.sets.push(draft);
    } else {
      groups.push({
        exerciseId: set.exercise_id,
        supersetGroup: set.superset_group,
        unit,
        equipment,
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

// Cambio de equipo o de unidad de un grupo. A peso corporal entra el del cuerpo; al salir
// vuelve lo que ponía o, si ya era peso corporal, lo que se movía.
export function withSetup(group: EditExerciseGroup, setup: Setup, bodyKg: number | null): EditExerciseGroup {
  if (group.unit === "bw" && setup.unit === "bw") return group;
  const { before, ...rest } = group;
  if (setup.unit === "bw") {
    const weights = new Map(group.sets.flatMap((s) => [s, ...(s.drops ?? [])]).map((d) => [d.id, d.weight]));
    const body = { weight: bodyKg != null ? String(bodyKg) : "" };
    return {
      ...rest,
      ...setup,
      before: { setup: { unit: group.unit, equipment: group.equipment }, weights },
      sets: group.sets.map((set) => mapDrafts(set, () => body)),
    };
  }
  const convert = convertDraft(before?.setup ?? group, setup);
  const sets = group.sets.map((set) =>
    mapDrafts(set, (draft, id) => {
      if (group.unit !== "bw") return convert(draft);
      const typed = before?.weights.get(id);
      if (typed !== undefined) return convert({ weight: typed });
      const load = loadOf(draft, "bw", parseDecimalInput(draft.weight));
      return { weight: load === null ? "" : String(convertWeight(load, "kg", setup.unit)) };
    })
  );
  return { ...rest, ...setup, sets };
}
