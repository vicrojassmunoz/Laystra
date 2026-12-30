import { API_BASE_URL } from "../config";
import { cachedGet, saveInCache } from "../offline/net";
import { Exercise, ExerciseCreate } from "../types/exercise";
import { buildErrorMessage } from "./http";

export function fetchExercises(): Promise<Exercise[]> {
  return cachedGet("exercises", `${API_BASE_URL}/exercises`);
}

// La copia local también: si se va la red, el equipo decide si se escribe el peso de una
// mancuerna o el total.
async function saved(response: Response): Promise<Exercise> {
  const exercise: Exercise = await response.json();
  await saveInCache("exercises", exercise);
  return exercise;
}

export async function createExercise(payload: ExerciseCreate): Promise<Exercise> {
  const response = await fetch(`${API_BASE_URL}/exercises`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(await buildErrorMessage(response));
  }

  return saved(response);
}

export async function updateExercise(
  id: number,
  payload: ExerciseCreate
): Promise<Exercise> {
  const response = await fetch(`${API_BASE_URL}/exercises/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(await buildErrorMessage(response));
  }

  return saved(response);
}
