import { ProgressResponse } from "../types/progress";
import { kindKey, loadOf, markKg } from "./setup";
import { toKg } from "./weightUnit";

// Mejores marcas históricas de un ejercicio hecho de una manera, precargadas desde /progress.
// `weight`/`unit` = mejor peso (en su unidad original). `volumeKg` = mejor
// serie por peso×reps normalizada a kg; null si el backend no lo manda (versión
// vieja durante un deploy) -- en ese caso no se pinta PR de volumen.
export type BestMark = {
  weight: number;
  unit: string;
  // Lastre o ayuda, en peso corporal.
  extra?: number;
  volumeKg: number | null;
};

// Por kindKey (utils/setup.ts): cada manera de hacer el ejercicio tiene las suyas.
export function bestMarks(progresses: ProgressResponse[]): Map<string, BestMark> {
  const marks = new Map<string, BestMark>();
  const byKind = new Map<string, ProgressResponse["points"]>();
  for (const { exercise_id, equipment, points } of progresses) {
    for (const point of points) {
      const key = kindKey(exercise_id, point.unit ?? "kg", point.equipment === undefined ? equipment : point.equipment);
      byKind.set(key, [...(byKind.get(key) ?? []), point]);
    }
  }
  for (const [key, points] of byKind) {
    const best = points.reduce((winner, point) =>
      markKg(point.best_weight, point.unit ?? "kg", point.bw_extra) > markKg(winner.best_weight, winner.unit ?? "kg", winner.bw_extra)
        ? point
        : winner
    );
    const volumes = points
      .map((point) => point.best_set_volume_kg)
      .filter((v): v is number => typeof v === "number");
    marks.set(key, {
      weight: best.best_weight,
      unit: best.unit ?? "kg",
      ...(best.bw_extra ? { extra: best.bw_extra } : {}),
      volumeKg: volumes.length > 0 ? Math.max(...volumes) : null,
    });
  }
  return marks;
}

export type PrFlags = {
  weight: boolean;
  volume: boolean;
};

// PR de peso: supera el mejor peso histórico (criterio original, no mira reps).
// PR de volumen: peso×reps de esta serie supera la mejor serie histórica por
// volumen. Necesita reps > 0 -- sin reps escritas no hay volumen que comparar.
export function prFlags(
  typedWeight: number | null,
  unit: string,
  reps: number | null,
  best: BestMark | undefined,
  extra?: number
): PrFlags {
  if (typedWeight === null || best === undefined) {
    return { weight: false, volume: false };
  }

  const weightKg = toKg(typedWeight, unit);
  const volumeKg = reps !== null && reps > 0 ? weightKg * reps : 0;

  return {
    // El cuerpo ya está puesto antes de hacer la serie: sin reps aún no es nada.
    weight: (unit !== "bw" || volumeKg > 0) && markKg(typedWeight, unit, extra) > markKg(best.weight, best.unit, best.extra),
    volume: best.volumeKg !== null && best.volumeKg > 0 && volumeKg > best.volumeKg,
  };
}

// Reps de un campo de texto: entero >= 0, o null si está vacío/inválido.
export function parseReps(text: string): number | null {
  if (text.trim() === "") {
    return null;
  }
  const value = Number(text);
  return Number.isInteger(value) && value >= 0 ? value : null;
}

export const NO_PR: PrFlags = { weight: false, volume: false };

type PrRow = {
  exerciseId: number;
  unit: string;
  equipment?: string | null;
  sets: { id: number; weight: string; reps: string; warmup?: boolean; extra?: number }[];
};

// Decide qué series del formulario actual llevan badge de PR, comparando contra
// el histórico (`prFlags`) Y entre sí: si en la misma sesión haces 50 kg y luego
// 49 kg con un récord previo de 45, ambas superan el histórico pero solo la de
// 50 es PR. Por ejercicio (agregando todas sus filas del formulario) y por
// separado para peso y volumen, solo se marca la mejor serie; en empate gana la
// primera. Devuelve set.id -> flags (los ids de SetDraft son únicos en Hoy).
export function computePrFlags(
  rows: PrRow[],
  bestMarks: Map<string, BestMark>,
  bodyWeightKg: number | null
): Map<number, PrFlags> {
  type Candidate = { id: number; flags: PrFlags; mark: number; volumeKg: number };
  const byKind = new Map<string, Candidate[]>();

  for (const row of rows) {
    const key = kindKey(row.exerciseId, row.unit, row.equipment);
    for (const set of row.sets) {
      if (set.warmup) continue;
      const typed = loadOf(set, row.unit, bodyWeightKg);
      const reps = parseReps(set.reps);
      const flags = prFlags(typed, row.unit, reps, bestMarks.get(key), set.extra);
      const weightKg = typed === null ? 0 : toKg(typed, row.unit);
      const volumeKg = reps !== null && reps > 0 ? weightKg * reps : 0;
      const list = byKind.get(key) ?? [];
      list.push({ id: set.id, flags, mark: markKg(typed ?? 0, row.unit, set.extra), volumeKg });
      byKind.set(key, list);
    }
  }

  const result = new Map<number, PrFlags>();
  for (const candidates of byKind.values()) {
    let weightWinner: Candidate | null = null;
    let volumeWinner: Candidate | null = null;
    for (const c of candidates) {
      // `>` estricto: en empate se queda la primera serie.
      if (c.flags.weight && (weightWinner === null || c.mark > weightWinner.mark)) {
        weightWinner = c;
      }
      if (c.flags.volume && (volumeWinner === null || c.volumeKg > volumeWinner.volumeKg)) {
        volumeWinner = c;
      }
    }
    for (const c of candidates) {
      result.set(c.id, { weight: c === weightWinner, volume: c === volumeWinner });
    }
  }
  return result;
}
