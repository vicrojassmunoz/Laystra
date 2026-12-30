import { SetDraft } from "../components/SupersetBlock";

// Aplica una edición a una serie y autorrellena el peso de las demás (mismo
// ejercicio suele pesar lo mismo en todas). Una serie sigue a la que la rellenó
// (`autoFrom`) mientras se teclea, así "80" no se queda en "8". Deja de seguirla
// cuando el usuario toca su peso o anota sus reps.
// El lastre o la ayuda pasa a las siguientes sin hacer que llevaban lo mismo.
// El calentamiento ni reparte su peso ni lo recibe.
export function applySetPatch(
  sets: SetDraft[],
  setIndex: number,
  patch: Partial<SetDraft>
): SetDraft[] {
  const source = sets[setIndex];
  const sourceId = source?.id;
  const sourceWarmup = patch.warmup ?? source?.warmup ?? false;

  return sets.map((set, j) => {
    if (j === setIndex) {
      const edited = { ...set, ...patch };
      if (patch.weight !== undefined || patch.reps?.trim() || patch.warmup) {
        delete edited.autoFrom;
      }
      return edited;
    }
    // Al marcar como calentamiento, las series sin hacer que tienen su mismo peso
    // (autorrellenado o heredado por "Añadir serie") lo pierden.
    if (patch.warmup && !set.warmup && set.reps.trim() === "" && set.weight === source?.weight) {
      const cleared = { ...set, weight: "" };
      delete cleared.autoFrom;
      return cleared;
    }
    if (
      patch.extra !== undefined &&
      j > setIndex &&
      !sourceWarmup &&
      !set.warmup &&
      set.reps.trim() === "" &&
      set.target === undefined &&
      set.extra === source?.extra
    ) {
      return { ...set, extra: patch.extra };
    }
    // Con objetivo, cada serie tiene su propio peso sugerido.
    if (patch.weight === undefined || sourceWarmup || set.warmup || set.target !== undefined) {
      return set;
    }
    const follows = set.autoFrom === sourceId;
    const fills = set.weight.trim() === "" && patch.weight.trim() !== "";
    return follows || fills ? { ...set, weight: patch.weight, autoFrom: sourceId } : set;
  });
}
