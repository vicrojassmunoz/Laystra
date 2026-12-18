import { SetDraft } from "../components/SupersetBlock";

// Aplica una edición a una serie y autorrellena el peso de las demás (mismo
// ejercicio suele pesar lo mismo en todas). Una serie sigue a la que la rellenó
// (`autoFrom`) mientras se teclea, así "80" no se queda en "8". Deja de seguirla
// cuando el usuario toca su peso o anota sus reps.
export function applySetPatch(
  sets: SetDraft[],
  setIndex: number,
  patch: Partial<SetDraft>
): SetDraft[] {
  const sourceId = sets[setIndex]?.id;

  return sets.map((set, j) => {
    if (j === setIndex) {
      const edited = { ...set, ...patch };
      if (patch.weight !== undefined || patch.reps?.trim()) {
        delete edited.autoFrom;
      }
      return edited;
    }
    if (patch.weight === undefined) {
      return set;
    }
    const follows = set.autoFrom === sourceId;
    const fills = set.weight.trim() === "" && patch.weight.trim() !== "";
    return follows || fills ? { ...set, weight: patch.weight, autoFrom: sourceId } : set;
  });
}
