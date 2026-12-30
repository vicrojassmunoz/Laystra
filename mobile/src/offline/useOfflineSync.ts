import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect } from "react";
import { AppState } from "react-native";

import { fetchBodyMetrics } from "../api/bodyMetrics";
import { fetchGyms } from "../api/gyms";
import { fetchExercises } from "../api/exercises";
import { fetchRoutines } from "../api/routines";
import { fetchSchedule } from "../api/schedule";
import { flushOutbox } from "./outbox";
import { getStatus, setStatus, subscribe } from "./status";

// Al abrir la app y al volver a ella: sube lo pendiente y refresca la copia
// local de lo que hace falta para entrenar sin conexión.
function sync() {
  // La copia, después de subir: así ya trae lo subido.
  void flushOutbox().then(refreshCopy);
}

const CACHED_AT_KEY = "laystra.cachedAt.v1";

async function refreshCopy() {
  try {
    const saved = Number(await AsyncStorage.getItem(CACHED_AT_KEY));
    if (saved) setStatus({ cachedAt: saved });
    await Promise.all([fetchSchedule(), fetchRoutines(), fetchExercises(), fetchBodyMetrics(), fetchGyms()]);
    // Sin conexión las lecturas salen de la copia: esa no cuenta como nueva.
    if (getStatus().offline) return;
    const now = Date.now();
    setStatus({ cachedAt: now });
    await AsyncStorage.setItem(CACHED_AT_KEY, String(now));
  } catch {
    // Sin copia y sin servidor: se intentará la próxima vez.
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
