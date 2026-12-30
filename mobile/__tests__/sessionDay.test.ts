import { createWorkout, newClientId } from "../src/api/workouts";
import { isStaleDraft, keepsStartDay, sessionEnd } from "../src/utils/sessionDay";

const HOUR = 60 * 60 * 1000;
const NOW = 100 * HOUR;

test("un borrador reciente de ayer no se descarta (cruce de medianoche)", () => {
  expect(isStaleDraft("2026-12-18", NOW - HOUR / 2, "2026-12-19", NOW)).toBe(false);
  expect(isStaleDraft("2026-12-18", NOW - 9 * HOUR, "2026-12-19", NOW)).toBe(true);
  expect(isStaleDraft("2026-12-19", NOW - 9 * HOUR, "2026-12-19", NOW)).toBe(false);
});

test("solo un entreno con series hechas conserva el día en que empezó", () => {
  expect(keepsStartDay("2026-12-18", "2026-12-19", true)).toBe(true);
  expect(keepsStartDay("2026-12-18", "2026-12-19", false)).toBe(false);
  expect(keepsStartDay("2026-12-19", "2026-12-19", true)).toBe(false);
  expect(keepsStartDay(undefined, "2026-12-19", true)).toBe(false);
});

test("la duración de una sesión olvidada acaba en la última serie", () => {
  expect(sessionEnd(NOW, NOW - HOUR)).toBe(NOW);
  expect(sessionEnd(NOW, NOW - 9 * HOUR)).toBe(NOW - 9 * HOUR);
  expect(sessionEnd(NOW, null)).toBe(NOW);
});

test("un guardado sin respuesta se corta y queda pendiente de subir", async () => {
  jest.useFakeTimers();
  const original = globalThis.fetch;
  globalThis.fetch = jest.fn(
    (_url: unknown, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("Aborted")));
      })
  );
  const result = expect(
    createWorkout({ client_id: newClientId(), date: "2026-12-19", routine_id: null, sets: [] })
  ).resolves.toMatchObject({ pending: true });
  await jest.advanceTimersByTimeAsync(20_000);
  await result;
  globalThis.fetch = original;
  jest.useRealTimers();
});
