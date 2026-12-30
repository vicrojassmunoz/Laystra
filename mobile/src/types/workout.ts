// superset_group: null = serie suelta; mismo entero = misma super-serie.
// El ámbito de comparación es solo dentro de este workout, no es un id global.
import type { Equipment } from "../utils/equipment";
import { WeightUnit } from "./exercise";
export type WorkoutSetCreate = {
  exercise_id: number;
  weight: number;
  reps: number;
  order: number;
  unit?: WeightUnit | null;
  // Segundos de descanso antes de la serie; null/omitido = sin dato. PUT es
  // reemplazo total: si no se reenvía, se borra.
  rest_seconds?: number | null;
  // Calentamiento. Como el descanso: un PUT que no lo reenvíe lo borra.
  is_warmup?: boolean;
  // Bajada de un dropset: sigue a su serie (ver utils/drops.ts).
  is_drop?: boolean;
  // Cuánto costó, de 1 a 5 (ver utils/effort.ts); null/omitido = sin anotar.
  effort?: number | null;
  // Reps que se buscaban y peso que sugirió la app, en `unit` (ver utils/plan.ts).
  target_reps?: number | null;
  suggested_weight?: number | null;
  // Con qué se hizo; en "dumbbells", el peso es la suma de las dos. En peso corporal, null.
  equipment?: Equipment | null;
  // Solo en peso corporal, en kg: lastre (positivo) o ayuda (negativo), ya sumados en `weight`.
  bw_extra?: number | null;
  superset_group: number | null;
};

export type WorkoutSet = WorkoutSetCreate & {
  id: number;
  workout_id: number;
};

export type WorkoutCreate = {
  // Id del guardado: repetir el POST con el mismo no duplica el entreno.
  client_id?: string;
  date: string;
  routine_id: number | null;
  // Sensaciones (texto libre). null/omitido = sin nota. Un PUT sin `notes` la borra.
  notes?: string | null;
  // Duración en segundos (sin pausas). null/omitido = sin dato. PUT es reemplazo
  // total: si no se reenvía, se borra.
  duration_seconds?: number | null;
  // Dónde se hizo. Un PUT que no lo mande lo conserva; null lo quita.
  gym_id?: number | null;
  sets: WorkoutSetCreate[];
};

export type Workout = {
  id: number;
  date: string;
  routine_id: number | null;
  notes?: string | null;
  duration_seconds?: number | null;
  // Dónde se hizo. Un PUT que no lo mande lo conserva; null lo quita.
  gym_id?: number | null;
  sets: WorkoutSet[];
};
