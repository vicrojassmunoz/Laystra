import AsyncStorage from "@react-native-async-storage/async-storage";

import { buildErrorMessage } from "../api/http";
import { API_BASE_URL, getToken } from "../config";
import { WorkoutCreate } from "../types/workout";
import { sendChanges, waitsForChanges } from "./changes";
import { request, ServerDownError } from "./net";
import { getStatus, setStatus } from "./status";

// Cola de entrenos que no se pudieron guardar. Cada uno lleva su client_id, así
// que reenviarlo nunca duplica (el backend actualiza el existente).
export const OUTBOX_KEY = "laystra.outbox.v1";
const SEND_TIMEOUT_MS = 20_000;

type Item = WorkoutCreate & { client_id: string };

async function read(): Promise<Item[]> {
  const raw = await AsyncStorage.getItem(OUTBOX_KEY);
  return raw === null ? [] : (JSON.parse(raw) as Item[]);
}

// Las operaciones leer-modificar-escribir van en serie para que un guardado
// mientras se sincroniza no pise la cola.
let chain: Promise<unknown> = Promise.resolve();
function update(change: (items: Item[]) => Item[]): Promise<void> {
  const next = chain.then(async () => {
    const items = change(await read());
    await AsyncStorage.setItem(OUTBOX_KEY, JSON.stringify(items));
    setStatus({ pending: items });
  });
  chain = next.catch(() => {});
  return next;
}

// Falla si no se puede escribir: entonces el entreno NO está a salvo y la
// pantalla debe decirlo.
export function enqueueWorkout(item: Item): Promise<void> {
  return update((items) => [...items.filter((i) => i.client_id !== item.client_id), item]);
}

export function dequeueWorkout(clientId: string): Promise<void> {
  return update((items) => items.filter((i) => i.client_id !== clientId));
}

let flushing: Promise<void> | null = null;
let following: Promise<void> | null = null;

async function send(): Promise<void> {
  const items = await read();
  setStatus({ pending: items });
  let syncError: string | null = null;
  const token = getToken();
  try {
    // Antes que los entrenos: pueden llevar un ejercicio recién creado.
    syncError = await sendChanges();
  } catch (error) {
    if (!(error instanceof ServerDownError)) throw error;
    setStatus({ offline: true });
    return;
  }
  for (const item of items) {
    // Se cerró la sesión: lo que queda es de quien la tenía y espera a que vuelva.
    if (getToken() !== token) return;
    if (await waitsForChanges(item.routine_id, item.sets)) continue;
    try {
      const response = await request(
        `${API_BASE_URL}/workouts`,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(item) },
        SEND_TIMEOUT_MS
      );
      if (!response.ok) {
        // Rechazado: se conserva en la cola para no perder el entreno.
        syncError = await buildErrorMessage(response as Response);
        continue;
      }
      // Solo se quita si sigue igual: pudo reencolarse corregido mientras se enviaba.
      const sent = JSON.stringify(item);
      await update((current) => current.filter((i) => JSON.stringify(i) !== sent));
      setStatus({ offline: false, synced: getStatus().synced + 1 });
    } catch (error) {
      if (!(error instanceof ServerDownError)) {
        throw error;
      }
      if (error.status === null) {
        setStatus({ offline: true });
        break;
      }
      syncError = error.message;
    }
  }
  setStatus({ syncError });
}

export function flushOutbox(): Promise<void> {
  // La que está en marcha puede no llevar lo último, o ser de otra sesión: detrás va una más.
  if (flushing) {
    following ??= flushing.then(() => {
      following = null;
      return flushOutbox();
    });
    return following;
  }
  flushing = send()
    .catch(() => {})
    .finally(() => {
      flushing = null;
    });
  return flushing;
}
