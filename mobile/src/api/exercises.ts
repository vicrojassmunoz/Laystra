import { API_BASE_URL } from "../config";
import { newId, withChanges } from "../offline/changes";
import { cachedGet } from "../offline/net";
import { saveChange } from "../offline/saveChange";
import { Exercise, ExerciseCreate } from "../types/exercise";

export async function fetchExercises(): Promise<Exercise[]> {
  return withChanges("exercises", await cachedGet<Exercise[]>("exercises", `${API_BASE_URL}/exercises`));
}

// Crear y editar funcionan sin conexión (offline/changes.ts).
export function createExercise(payload: ExerciseCreate): Promise<Exercise> {
  return saveChange({ kind: "exercises", id: newId(), create: true, payload });
}

export function updateExercise(id: number, payload: ExerciseCreate): Promise<Exercise> {
  return saveChange({ kind: "exercises", id, create: false, payload });
}
