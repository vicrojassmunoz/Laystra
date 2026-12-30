import { buildErrorMessage } from "../api/http";
import { getToken } from "../config";
import { Exercise } from "../types/exercise";
import { Routine } from "../types/routine";
import { Change, hasChanges, isQueued, queueChange, sendChange, waitsForChanges } from "./changes";
import { ServerDownError, saveInCache } from "./net";
import { flushOutbox } from "./outbox";
import { getStatus, setStatus } from "./status";

// Guarda ya si hay servidor; si no, queda en la cola. Lo rechazado llega como error a la
// pantalla, que sigue abierta para corregirlo.
export async function saveChange<T extends Exercise | Routine>(change: Change): Promise<T> {
  // Si mientras se espera se cierra la sesión, no se guarda nada: el móvil puede ser ya de otro.
  const token = getToken();
  const checkSession = () => {
    if (getToken() !== token) throw new Error("Se ha cerrado la sesión antes de guardar.");
  };
  if (await hasChanges()) {
    if (getStatus().offline) {
      // Sin hacer esperar; si la red ha vuelto, sube todo.
      const queued = await queueChange<T>(change, checkSession);
      void flushOutbox();
      return queued;
    }
    await flushOutbox();
    checkSession();
  }
  if (await mustWait(change)) return queueChange<T>(change, checkSession);
  try {
    const response = await sendChange(change);
    // El servidor ha cerrado la sesión: se conserva para cuando vuelva a entrar.
    if (response.status === 401 && getToken() === null) return await queueChange<T>(change);
    if (!response.ok) throw new Error(await buildErrorMessage(response as Response));
    const saved = (await response.json()) as T;
    checkSession();
    await saveInCache(change.kind, saved);
    setStatus({ offline: false });
    return saved;
  } catch (error) {
    if (!(error instanceof ServerDownError)) throw error;
    setStatus({ offline: true });
    return queueChange<T>(change, checkSession);
  }
}

// Va detrás de lo que sigue en la cola si es lo mismo o si lo usa.
async function mustWait(change: Change): Promise<boolean> {
  if (await isQueued(change.kind, change.id)) return true;
  return change.kind === "routines" && waitsForChanges(null, change.payload.exercises);
}
