import { API_BASE_URL } from "../config";
import { cachedGet, request, ServerDownError } from "../offline/net";
import { dequeueWorkout, enqueueWorkout } from "../offline/outbox";
import { setStatus } from "../offline/status";
import { Workout, WorkoutCreate } from "../types/workout";
import { buildErrorMessage } from "./http";

export function fetchWorkouts(): Promise<Workout[]> {
  return cachedGet("workouts", `${API_BASE_URL}/workouts`);
}

const SAVE_TIMEOUT_MS = 20_000;

// Id de un guardado: se reutiliza al reintentar para que el backend no duplique.
export function newClientId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

// Si el servidor no está, el entreno se guarda en la cola del móvil y se sube
// solo más tarde; `pending` lo distingue. El id negativo es provisional.
export async function createWorkout(
  payload: WorkoutCreate & { client_id: string }
): Promise<Workout & { pending?: boolean }> {
  let response;
  try {
    response = await request(
      `${API_BASE_URL}/workouts`,
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) },
      SAVE_TIMEOUT_MS
    );
  } catch (error) {
    if (!(error instanceof ServerDownError)) throw error;
    await enqueueWorkout(payload);
    setStatus({ offline: true });
    const id = -Date.now();
    return { ...payload, id, sets: payload.sets.map((s, i) => ({ ...s, id: -i - 1, workout_id: id })), pending: true };
  }

  if (!response.ok) {
    throw new Error(await buildErrorMessage(response as Response));
  }

  // Si una versión anterior seguía en la cola, ya no debe enviarse.
  await dequeueWorkout(payload.client_id).catch(() => {});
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
