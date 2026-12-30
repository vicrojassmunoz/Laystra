import { API_BASE_URL } from "../config";
import { forgetChange, hasChanges, newId, withChanges } from "../offline/changes";
import { ServerDownError, cachedGet, removeFromCache, request } from "../offline/net";
import { flushOutbox } from "../offline/outbox";
import { saveChange } from "../offline/saveChange";
import { Routine, RoutineCreate } from "../types/routine";
import { buildErrorMessage } from "./http";

export async function fetchRoutines(): Promise<Routine[]> {
  return withChanges("routines", await cachedGet<Routine[]>("routines", `${API_BASE_URL}/routines`));
}

// Crear y editar funcionan sin conexión (offline/changes.ts); borrar, no.
export function createRoutine(payload: RoutineCreate): Promise<Routine> {
  return saveChange({ kind: "routines", id: newId(), create: true, payload });
}

export function updateRoutine(id: number, payload: RoutineCreate): Promise<Routine> {
  return saveChange({ kind: "routines", id, create: false, payload });
}

export async function deleteRoutine(id: number): Promise<void> {
  // Si aún no se había subido, primero se sube: así el borrado vale para lo último.
  if (await hasChanges()) await flushOutbox();
  let response;
  try {
    response = await request(`${API_BASE_URL}/routines/${id}`, { method: "DELETE" });
  } catch (error) {
    if (!(error instanceof ServerDownError)) throw error;
    throw new Error("Para borrar una rutina hace falta conexión.");
  }

  // 404: ya no está, o el servidor nunca la aceptó. Se quita también de aquí.
  if (!response.ok && response.status !== 404) {
    throw new Error(await buildErrorMessage(response as Response));
  }
  await forgetChange("routines", id);
  await removeFromCache("routines", id);
}
