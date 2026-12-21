import type { TodayResponse } from "../api/today";
import { Exercise } from "../types/exercise";
import { Routine } from "../types/routine";
import { ScheduleEntry } from "../types/schedule";

// Réplica en el móvil de GET /today (backend/app/routers/today.py): sin
// conexión, la sesión de cualquier día sale de la semana y las rutinas guardadas.
export function buildToday(
  date: string,
  schedule: ScheduleEntry[],
  routines: Routine[],
  exercises: Exercise[]
): TodayResponse {
  const [year, month, day] = date.split("-").map(Number);
  const dayOfWeek = (new Date(year, month - 1, day).getDay() + 6) % 7; // lunes = 0
  const routineId = schedule.find((entry) => entry.day === dayOfWeek)?.routine_id;
  const routine = routines.find((r) => r.id === routineId) ?? null;
  const byId = new Map(exercises.map((e) => [e.id, e]));

  return {
    date,
    day_of_week: dayOfWeek,
    routine_id: routine?.id ?? null,
    routine_name: routine?.name ?? null,
    exercises: [...(routine?.exercises ?? [])]
      .sort((a, b) => a.order - b.order)
      .flatMap((re) => {
        const exercise = byId.get(re.exercise_id);
        if (!exercise) return [];
        return [
          {
            exercise_id: exercise.id,
            exercise_name: exercise.name,
            unit: exercise.unit,
            target_sets: re.target_sets,
            order: re.order,
            superset_group: re.superset_group,
          },
        ];
      }),
  };
}
