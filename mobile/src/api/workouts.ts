import { API_BASE_URL } from "../config";
import { Workout, WorkoutCreate } from "../types/workout";
import { buildErrorMessage } from "./http";

export async function fetchWorkouts(): Promise<Workout[]> {
  const response = await fetch(`${API_BASE_URL}/workouts`);

  if (!response.ok) {
    throw new Error(await buildErrorMessage(response));
  }

  return response.json();
}

const SAVE_TIMEOUT_MS = 20_000;

// Id de un guardado: se reutiliza al reintentar para que el backend no duplique.
export function newClientId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function createWorkout(payload: WorkoutCreate): Promise<Workout> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SAVE_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/workouts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error("El servidor no responde. Vuelve a guardar: no se duplicará.");
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    throw new Error(await buildErrorMessage(response));
  }

  return response.json();
}

export async function updateWorkout(id: number, payload: WorkoutCreate): Promise<Workout> {
  const response = await fetch(`${API_BASE_URL}/workouts/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(await buildErrorMessage(response));
  }

  return response.json();
}

export async function deleteWorkout(id: number): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/workouts/${id}`, {
    method: "DELETE",
  });

  if (!response.ok) {
    throw new Error(await buildErrorMessage(response));
  }

  // 204 No Content: no hay body que parsear.
}

export async function exportWorkoutsCsv(): Promise<string> {
  const response = await fetch(`${API_BASE_URL}/workouts/export`);

  if (!response.ok) {
    throw new Error(await buildErrorMessage(response));
  }

  return response.text();
}
