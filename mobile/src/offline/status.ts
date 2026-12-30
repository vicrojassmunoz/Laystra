import { useSyncExternalStore } from "react";

import { WorkoutCreate } from "../types/workout";

// Estado global "sin conexión / entrenos por subir". Es un store mínimo que los
// componentes leen con useSyncExternalStore (el hook de React para estado que
// vive fuera de React), sin necesidad de un Context.
export type OfflineStatus = {
  offline: boolean;
  pending: Array<WorkoutCreate & { client_id: string }>;
  // Ejercicios y rutinas por subir.
  changes: number;
  // Sube con cada cosa enviada, para que las pantallas recarguen.
  synced: number;
  // Última copia completa para usar sin conexión (ms), si la hay.
  cachedAt: number | null;
  // Motivo por el que el servidor rechazó un entreno de la cola, si lo hubo.
  syncError: string | null;
};

let status: OfflineStatus = { offline: false, pending: [], changes: 0, synced: 0, cachedAt: null, syncError: null };
const listeners = new Set<() => void>();

export function getStatus(): OfflineStatus {
  return status;
}

export function setStatus(patch: Partial<OfflineStatus>): void {
  const next = { ...status, ...patch };
  if (
    next.offline === status.offline &&
    next.pending === status.pending &&
    next.changes === status.changes &&
    next.synced === status.synced &&
    next.cachedAt === status.cachedAt &&
    next.syncError === status.syncError
  ) {
    return;
  }
  status = next;
  listeners.forEach((listener) => listener());
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useOfflineStatus(): OfflineStatus {
  return useSyncExternalStore(subscribe, getStatus, getStatus);
}
