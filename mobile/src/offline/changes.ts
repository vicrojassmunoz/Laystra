import AsyncStorage from "@react-native-async-storage/async-storage";

import { buildErrorMessage } from "../api/http";
import { API_BASE_URL, getToken } from "../config";
import { Exercise, ExerciseCreate } from "../types/exercise";
import { Routine, RoutineCreate } from "../types/routine";
import { ServerDownError, readCache, removeFromCache, request, saveInCache } from "./net";
import { getStatus, setStatus } from "./status";

// Ejercicios y rutinas creados o editados sin conexión. El id lo pone la app y es ya el
// definitivo: un entreno o una rutina hechos sin red apuntan bien desde el principio, y
// repetir un envío no duplica.
export const CHANGES_KEY = "laystra.changes.v1";
const SEND_TIMEOUT_MS = 15_000;

export type Change =
  | { kind: "exercises"; id: number; create: boolean; payload: ExerciseCreate }
  | { kind: "routines"; id: number; create: boolean; payload: RoutineCreate };
type Kind = Change["kind"];

let lastId = 0;
// Milisegundos x 1000 + azar, siempre creciente: conserva el orden de creación.
export function newId(): number {
  lastId = Math.max(Date.now() * 1000 + Math.floor(Math.random() * 1000), lastId + 1);
  return lastId;
}

async function read(): Promise<Change[]> {
  const raw = await AsyncStorage.getItem(CHANGES_KEY);
  return raw === null ? [] : (JSON.parse(raw) as Change[]);
}

const same = (a: Change, b: { kind: Kind; id: number }) => a.kind === b.kind && a.id === b.id;

// En serie, como la cola de entrenos: un guardado durante la subida no pisa la cola.
let chain: Promise<unknown> = Promise.resolve();
function update(change: (items: Change[]) => Change[]): Promise<void> {
  const next = chain.then(async () => {
    const items = change(await read());
    await AsyncStorage.setItem(CHANGES_KEY, JSON.stringify(items));
    setStatus({ changes: items.length });
  });
  chain = next.catch(() => {});
  return next;
}

// Cómo se ve el cambio antes de que lo confirme el servidor.
function applied(change: Change, before: Exercise | Routine | undefined): Exercise | Routine {
  const { id, payload } = change;
  if (change.kind === "exercises") return { can_edit: true, ...before, ...change.payload, id };
  return {
    ...before,
    ...payload,
    id,
    exercises: change.payload.exercises.map((item, i) => ({ ...item, id: -i - 1, routine_id: id })),
  } as Routine;
}

// Pone encima de lo leído lo que aún no se ha subido.
export async function withChanges<T extends Exercise | Routine>(kind: Kind, items: T[]): Promise<T[]> {
  const result = [...items];
  for (const change of await read()) {
    if (change.kind !== kind) continue;
    const at = result.findIndex((item) => item.id === change.id);
    if (at >= 0) result[at] = applied(change, result[at]) as T;
    else if (change.create) result.push(applied(change, undefined) as T);
  }
  return result;
}

export async function isQueued(kind: Kind, id: number): Promise<boolean> {
  return (await read()).some((item) => same(item, { kind, id }));
}

export async function hasChanges(): Promise<boolean> {
  return (await read()).length > 0;
}

export function sendChange({ kind, id, create, payload }: Change, timeoutMs?: number) {
  return request(
    `${API_BASE_URL}/${kind}${create ? "" : `/${id}`}`,
    {
      method: create ? "POST" : "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(create ? { ...payload, id } : payload),
    },
    timeoutMs
  );
}

// Falla (dentro de la cola) si `check` lanza: así no se escribe en el móvil de otra persona.
export async function queueChange<T extends Exercise | Routine>(change: Change, check = () => {}): Promise<T> {
  await update((items) => {
    check();
    const before = items.find((item) => same(item, change));
    if (!before) return [...items, change];
    // Editar algo que aún no se ha creado sigue siendo crearlo.
    const merged = { ...change, create: before.create } as Change;
    return items.map((item) => (item === before ? merged : item));
  });
  const before = (await readCache<T[]>(change.kind))?.find((item) => item.id === change.id);
  return applied(change, before) as T;
}

// ¿Usa una rutina o un ejercicio que el servidor todavía no tiene? Enviarlo antes daría
// error o, si es la rutina, la perdería sin avisar.
export async function waitsForChanges(
  routineId: number | null,
  items: { exercise_id: number }[]
): Promise<boolean> {
  const created = (await read()).filter((item) => item.create);
  return created.some(({ kind, id }) =>
    kind === "routines" ? id === routineId : items.some((item) => item.exercise_id === id)
  );
}

// Sube los cambios en orden: primero los ejercicios, porque las rutinas los usan. Devuelve
// el motivo si el servidor ha rechazado algo; lanza ServerDownError si no hay red.
export async function sendChanges(): Promise<string | null> {
  const items = await read();
  setStatus({ changes: items.length });
  const token = getToken();
  let rejected: string | null = null;
  for (const kind of ["exercises", "routines"] as const) {
    for (const item of items.filter((i) => i.kind === kind)) {
      if (getToken() !== token) return null;
      let response;
      try {
        response = await sendChange(item, SEND_TIMEOUT_MS);
      } catch (error) {
        // Un 5xx puede ser solo de este: que no frene a los demás ni a los entrenos.
        if (!(error instanceof ServerDownError) || error.status === null) throw error;
        rejected = error.message;
        continue;
      }
      // Sigue en la cola; repetirlo no duplica.
      if (getToken() !== token) return null;
      // Ha contestado, aunque sea para rechazarlo.
      setStatus({ offline: false });
      if (response.ok) {
        await saveInCache(kind, await response.json());
      } else {
        const reason = await buildErrorMessage(response as Response);
        // Se borró desde otro sitio: no hay nada que editar. (Un 404 también puede ser por un
        // ejercicio de la rutina: eso sí se conserva.)
        const gone = !item.create && response.status === 404 && /(Routine|Exercise) not found/.test(reason);
        // Se hizo general mientras tanto: ya no es suyo. La copia se corrige al refrescar.
        const shared = kind === "exercises" && response.status === 403 && /Shared exercises/.test(reason);
        if (gone) {
          await removeFromCache(kind, item.id);
        } else if (!shared) {
          rejected = reason;
          continue;
        }
      }
      // Solo se quita si sigue igual: pudo volver a editarse mientras se enviaba.
      const sent = JSON.stringify(item);
      await update((current) => current.filter((i) => JSON.stringify(i) !== sent));
      setStatus({ offline: false, synced: getStatus().synced + 1 });
    }
  }
  return rejected;
}

export function forgetChange(kind: Kind, id: number): Promise<void> {
  return update((items) => items.filter((item) => !same(item, { kind, id })));
}
