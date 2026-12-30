import { API_BASE_URL } from "../config";
import { readCache, request, ServerDownError } from "../offline/net";
import { setStatus } from "../offline/status";
import { buildToday } from "../offline/today";
import { Exercise } from "../types/exercise";
import { todayIsoDate } from "../utils/date";
import { buildErrorMessage } from "./http";
import { Routine } from "../types/routine";
import { ScheduleEntry } from "../types/schedule";

// superset_group: null = ejercicio suelto; mismo entero = mismo bloque de
// super-serie, con ámbito solo dentro de este /today (no es un id global).
export type TodayExercise = {
  exercise_id: number;
  exercise_name: string;
  unit: Exercise["unit"];
  target_sets: number;
  order: number;
  superset_group: number | null;
  // Solo en el formulario de Sesión: con qué se hace hoy, y si se ha elegido a mano
  // (ver utils/setup.ts). No vienen del backend.
  equipment?: Exercise["equipment"];
  chosen?: boolean;
};

export type TodayResponse = {
  date: string;
  day_of_week: number;
  routine_id: number | null;
  routine_name: string | null;
  exercises: TodayExercise[];
};

// Reexporta el util compartido para no tocar los imports existentes.
export { todayIsoDate };

export async function fetchToday(): Promise<TodayResponse> {
  const date = todayIsoDate();
  let response;
  try {
    response = await request(`${API_BASE_URL}/today?date=${date}`);
  } catch (error) {
    if (!(error instanceof ServerDownError)) throw error;
    setStatus({ offline: true });
    // Directo de la copia: volver a pedirlo alargaría la espera.
    const [schedule, routines, exercises] = await Promise.all([
      readCache<ScheduleEntry[]>("schedule"),
      readCache<Routine[]>("routines"),
      readCache<Exercise[]>("exercises"),
    ]);
    if (!schedule || !routines || !exercises) throw error;
    return buildToday(date, schedule, routines, exercises);
  }

  if (!response.ok) {
    throw new Error(await buildErrorMessage(response as Response));
  }

  return response.json();
}
