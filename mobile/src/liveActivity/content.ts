import type { ExerciseDraft } from "../session/SessionContext";

// Qué enseña la Live Activity. Puro (sin React ni nativo) para poder testearlo.
export type ActivityContent = {
  phase: "rest" | "ready" | "paused";
  title: string;
  detail: string;
  // Descanso ya cumplido al construir el contenido (si se cumple después, con la
  // app cerrada, lo marca iOS con isStale).
  restOver: boolean;
  sessionStartAt: number;
  restStartAt: number;
  restEndAt: number;
  // Duración entera del descanso en curso ("1:30"), con los ajustes; "" si no hay.
  restTotal: string;
};

// setNumber y setTotal cuentan solo series del mismo tipo (calentamiento o no).
export type NextSet = { row: ExerciseDraft; warmup: boolean; setNumber: number; setTotal: number };

const firstEmpty = (row: ExerciseDraft) => row.sets.findIndex((s) => s.reps.trim() === "");

// La serie que toca: el primer ejercicio con alguna sin reps. En una super-serie
// se alterna, así que gana el miembro del bloque que lleve menos rondas.
export function findNextSet(rows: ExerciseDraft[]): NextSet | null {
  const start = rows.findIndex((row) => firstEmpty(row) !== -1);
  if (start === -1) return null;
  let row = rows[start];
  const group = row.exercise.superset_group;
  if (group != null) {
    for (let i = start + 1; i < rows.length && rows[i].exercise.superset_group === group; i++) {
      const index = firstEmpty(rows[i]);
      if (index !== -1 && index < firstEmpty(row)) row = rows[i];
    }
  }
  const index = firstEmpty(row);
  const warmup = row.sets[index].warmup === true;
  const sameKind = (s: ExerciseDraft["sets"][number]) => (s.warmup === true) === warmup;
  return {
    row,
    warmup,
    setNumber: row.sets.slice(0, index + 1).filter(sameKind).length,
    setTotal: row.sets.filter(sameKind).length,
  };
}

type Input = {
  startedAt: number | null;
  paused: boolean;
  restEndAt: number | null;
  lastSetAt: number | null;
  restSeconds: number;
  rows: ExerciseDraft[];
  saved: boolean;
  now: number;
};

// null = no hay cronómetro en marcha, no se enseña nada.
export function buildActivityContent(input: Input): ActivityContent | null {
  const { startedAt, paused, restEndAt, lastSetAt, restSeconds, rows, saved, now } = input;
  if (startedAt === null) return null;

  let title = "Sesión en marcha";
  let detail = "";
  const next = saved ? null : findNextSet(rows);
  if (next) {
    title = next.row.exercise.exercise_name;
    detail = next.warmup ? "Calentamiento" : `Serie ${next.setNumber} de ${next.setTotal}`;
  } else if (saved) {
    title = "Entreno guardado";
  } else if (rows.some((r) => r.sets.length > 0)) {
    title = "Todo rellenado";
    detail = "Guarda el entreno";
  }

  const resting = !paused && restEndAt !== null && restEndAt > now;
  let restStartAt = 0;
  let restTotal = "";
  if (resting) {
    // La barra se vacía desde la última serie hasta el fin del descanso.
    restStartAt = lastSetAt !== null && lastSetAt < restEndAt ? lastSetAt : restEndAt - restSeconds * 1000;
    const total = Math.round((restEndAt - restStartAt) / 1000);
    restTotal = `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
  }
  return {
    phase: paused ? "paused" : resting ? "rest" : "ready",
    title,
    detail,
    restOver: !paused && restEndAt !== null && restEndAt <= now,
    sessionStartAt: startedAt,
    restStartAt,
    restEndAt: resting ? restEndAt : 0,
    restTotal,
  };
}
