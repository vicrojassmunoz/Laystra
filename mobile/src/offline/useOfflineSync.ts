import { useEffect } from "react";
import { AppState } from "react-native";

import { fetchBodyMetrics } from "../api/bodyMetrics";
import { fetchExercises } from "../api/exercises";
import { fetchRoutines } from "../api/routines";
import { fetchSchedule } from "../api/schedule";
import { flushOutbox } from "./outbox";
import { getStatus, subscribe } from "./status";

// Al abrir la app y al volver a ella: sube lo pendiente y refresca la copia
// local de lo que hace falta para entrenar sin conexión.
function sync() {
  void flushOutbox();
  for (const load of [fetchSchedule, fetchRoutines, fetchExercises, fetchBodyMetrics]) {
    load().catch(() => {});
  }
}

export function useOfflineSync() {
  useEffect(() => {
    sync();
    const appState = AppState.addEventListener("change", (state) => {
      if (state === "active") sync();
    });
    // Si el servidor vuelve con la app abierta (cualquier lectura que funcione),
    // se sube la cola sin esperar a salir y entrar.
    let wasOffline = getStatus().offline;
    const unsubscribe = subscribe(() => {
      const { offline } = getStatus();
      if (wasOffline && !offline) void flushOutbox();
      wasOffline = offline;
    });
    return () => {
      appState.remove();
      unsubscribe();
    };
  }, []);
}
