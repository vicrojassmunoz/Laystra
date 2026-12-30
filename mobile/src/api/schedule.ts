import { API_BASE_URL } from "../config";
import { hasChanges } from "../offline/changes";
import { cachedGet } from "../offline/net";
import { flushOutbox } from "../offline/outbox";
import { ScheduleEntry } from "../types/schedule";
import { buildErrorMessage } from "./http";

export function fetchSchedule(): Promise<ScheduleEntry[]> {
  return cachedGet("schedule", `${API_BASE_URL}/schedule`);
}

export async function updateScheduleDay(
  day: number,
  routineId: number | null
): Promise<ScheduleEntry> {
  // La rutina elegida puede estar aún por subir.
  if (await hasChanges()) await flushOutbox();
  const response = await fetch(`${API_BASE_URL}/schedule/${day}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ routine_id: routineId }),
  });

  if (!response.ok) {
    throw new Error(await buildErrorMessage(response));
  }

  return response.json();
}
