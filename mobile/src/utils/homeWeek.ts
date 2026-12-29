import { Routine } from "../types/routine";
import { ScheduleEntry } from "../types/schedule";
import { isoOf } from "./date";
import { Figure, figureFor } from "./figure";

// done = entrenado; planned = hoy o futuro con rutina asignada; empty = nada.
// Un día pasado sin entrenar queda vacío: la semana cuenta lo hecho, no lo fallado.
export type WeekDay = {
  day: number; // 0 = lunes ... 6 = domingo, mismo convenio que ScheduleEntry.day
  date: string;
  isToday: boolean;
  status: "done" | "planned" | "empty";
  figure: Figure | null;
};

type Trained = { date: string; routine_id: number | null };

export function buildWeek<W extends Trained>(
  now: Date,
  schedule: ScheduleEntry[],
  workouts: W[],
  routines: Pick<Routine, "id" | "name" | "figure">[],
  // La figura de un entreno hecho; la de un entreno libre depende de sus ejercicios.
  figureOf: (workout: W) => Figure = (w) => figureFor(routines.find((r) => r.id === w.routine_id) ?? null)
): WeekDay[] {
  const todayIso = isoOf(now);
  const mondayOffset = (now.getDay() + 6) % 7;
  const routine = (id: number | null) => routines.find((r) => r.id === id) ?? null;

  return Array.from({ length: 7 }, (_, day) => {
    const date = isoOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - mondayOffset + day));
    const base = { day, date, isToday: date === todayIso };
    const trained = workouts.filter((w) => w.date === date);
    if (trained.length > 0) {
      // Con varios entrenos manda el que tenga rutina.
      const main = trained.find((w) => w.routine_id !== null) ?? trained[0];
      return { ...base, status: "done", figure: figureOf(main) };
    }
    const planned = routine(schedule.find((e) => e.day === day)?.routine_id ?? null);
    if (planned && date >= todayIso) {
      return { ...base, status: "planned", figure: figureFor(planned) };
    }
    return { ...base, status: "empty", figure: null };
  });
}
