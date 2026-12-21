process.env.EXPO_PUBLIC_API_URL = "http://localhost:8000";


const AsyncStorage = require("@react-native-async-storage/async-storage");
const { cachedGet, ServerDownError } = require("../src/offline/net");
const { flushOutbox } = require("../src/offline/outbox");
const { getStatus, setStatus } = require("../src/offline/status");
const { buildToday } = require("../src/offline/today");
const { createWorkout } = require("../src/api/workouts");

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const fail = (status: number) => ({ ok: false, status, json: async () => ({ detail: "nope" }) });
const fetchMock = jest.fn();
const workout = { client_id: "abcdefgh1", date: "2026-12-22", routine_id: null, sets: [] };

beforeEach(async () => {
  globalThis.fetch = fetchMock;
  fetchMock.mockReset();
  await AsyncStorage.clear();
  setStatus({ offline: false, pending: [], syncError: null });
});

test("con el servidor caído devuelve la última copia", async () => {
  fetchMock.mockResolvedValueOnce(ok([1]));
  await expect(cachedGet("x", "u")).resolves.toEqual([1]);

  fetchMock.mockResolvedValueOnce(fail(530));
  await expect(cachedGet("x", "u")).resolves.toEqual([1]);
  expect(getStatus().offline).toBe(true);
});

test("sin copia, o con un 4xx, el error llega a la pantalla", async () => {
  fetchMock.mockRejectedValueOnce(new TypeError("Network request failed"));
  await expect(cachedGet("x", "u")).rejects.toBeInstanceOf(ServerDownError);

  fetchMock.mockResolvedValueOnce(fail(401));
  await expect(cachedGet("x", "u")).rejects.toThrow("401");
});

test("un entreno sin conexión se encola y se sube una sola vez al volver", async () => {
  fetchMock.mockRejectedValue(new TypeError("Network request failed"));
  await expect(createWorkout(workout)).resolves.toMatchObject({ pending: true });
  await createWorkout(workout); // mismo client_id: no se duplica en la cola
  expect(getStatus().pending).toHaveLength(1);

  await flushOutbox();
  expect(getStatus().pending).toHaveLength(1);

  fetchMock.mockReset();
  fetchMock.mockResolvedValue(ok({}));
  await Promise.all([flushOutbox(), flushOutbox()]);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(JSON.parse(fetchMock.mock.calls[0][1].body).client_id).toBe("abcdefgh1");
  expect(getStatus().pending).toHaveLength(0);
});

test("un entreno rechazado se conserva con el motivo", async () => {
  fetchMock.mockRejectedValueOnce(new TypeError("Network request failed"));
  await createWorkout(workout);

  fetchMock.mockResolvedValueOnce(fail(404));
  await flushOutbox();
  expect(getStatus().pending).toHaveLength(1);
  expect(getStatus().syncError).toContain("404");
});

test("calcula la sesión de hoy como el backend", () => {
  const routine = {
    id: 7,
    name: "Push",
    exercises: [
      { id: 2, routine_id: 7, exercise_id: 2, target_sets: 3, order: 1, superset_group: null },
      { id: 1, routine_id: 7, exercise_id: 1, target_sets: 4, order: 0, superset_group: null },
    ],
  };
  const exercises = [
    { id: 1, name: "Press banca", unit: "kg" },
    { id: 2, name: "Fondos", unit: "bw" },
  ];
  // 2026-12-22 es martes (day 1).
  const today = buildToday("2026-12-22", [{ day: 1, routine_id: 7 }], [routine], exercises);
  expect(today.day_of_week).toBe(1);
  expect(today.exercises.map((e: { exercise_name: string }) => e.exercise_name)).toEqual(["Press banca", "Fondos"]);
  expect(buildToday("2026-12-23", [{ day: 1, routine_id: 7 }], [routine], exercises).routine_id).toBeNull();
});

test("un cuerpo parado o cortado usa la copia en vez de colgarse", async () => {
  fetchMock.mockResolvedValueOnce(ok([1]));
  await cachedGet("x", "u");

  fetchMock.mockResolvedValueOnce({ ok: true, status: 200, json: async () => { throw new SyntaxError("cortado"); } });
  await expect(cachedGet("x", "u")).resolves.toEqual([1]);

  setStatus({ offline: false });
  jest.useFakeTimers();
  fetchMock.mockResolvedValueOnce({ ok: true, status: 200, json: () => new Promise(() => {}) });
  const result = expect(cachedGet("x", "u")).resolves.toEqual([1]);
  await jest.advanceTimersByTimeAsync(8_000);
  await result;
  jest.useRealTimers();
});

test("guardar con éxito retira la versión que seguía en la cola", async () => {
  fetchMock.mockRejectedValueOnce(new TypeError("Network request failed"));
  await createWorkout(workout);

  fetchMock.mockResolvedValueOnce(ok({ id: 1 }));
  await createWorkout({ ...workout, notes: "corregido" });
  expect(getStatus().pending).toHaveLength(0);
});
