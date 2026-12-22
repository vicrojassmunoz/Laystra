// Más de una hora entre series no es un descanso (sesión olvidada).
const MAX_REST_SECONDS = 3600;

// Descanso antes de la serie que se acaba de apuntar. null = sin dato (primera
// serie de la sesión o hueco demasiado largo).
export function restBefore(lastSetAt: number | null, now: number): number | null {
  if (lastSetAt === null) return null;
  const seconds = Math.round((now - lastSetAt) / 1000);
  return seconds >= 0 && seconds <= MAX_REST_SECONDS ? seconds : null;
}
