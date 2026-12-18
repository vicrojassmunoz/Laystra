// Reglas para sesiones que cruzan la medianoche o se quedan olvidadas.
export const SESSION_IDLE_LIMIT_MS = 3 * 60 * 60 * 1000;

// Un borrador de otro día solo se descarta si además lleva horas sin tocarse.
export function isStaleDraft(draftDay: string, savedAt: number, today: string, now: number): boolean {
  return draftDay !== today && now - savedAt > SESSION_IDLE_LIMIT_MS;
}

// Con series ya hechas, el entreno sigue siendo del día en que se empezó.
export function keepsStartDay(previousDay: string | undefined, today: string, hasReps: boolean): boolean {
  return hasReps && previousDay !== undefined && previousDay !== today;
}

// Sesión olvidada abierta: la duración acaba en la última serie, no al guardar.
export function sessionEnd(now: number, lastSetAt: number | null): number {
  return lastSetAt !== null && now - lastSetAt > SESSION_IDLE_LIMIT_MS ? lastSetAt : now;
}
