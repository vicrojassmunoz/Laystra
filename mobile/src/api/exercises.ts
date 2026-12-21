import { API_BASE_URL } from "../config";
import { cachedGet } from "../offline/net";
import { Exercise, ExerciseCreate } from "../types/exercise";
import { buildErrorMessage } from "./http";

export function fetchExercises(): Promise<Exercise[]> {
  return cachedGet("exercises", `${API_BASE_URL}/exercises`);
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

  return response.json();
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

  return response.json();
}
