const fetchMock = jest.fn();
globalThis.fetch = fetchMock; // antes de cargar config, que lo envuelve

const AsyncStorage = require("@react-native-async-storage/async-storage");
const { setToken } = require("../src/config");
const { createExercise, fetchExercises, updateExercise } = require("../src/api/exercises");
const { createRoutine, deleteRoutine, fetchRoutines, updateRoutine } = require("../src/api/routines");
const { fetchToday, todayIsoDate } = require("../src/api/today");
const { createWorkout, updateWorkout } = require("../src/api/workouts");
const { CHANGES_KEY, newId } = require("../src/offline/changes");
const { flushOutbox } = require("../src/offline/outbox");
const { getStatus, setStatus } = require("../src/offline/status");

const curl = { name: "Curl", unit: "kg", equipment: null, muscle_group_primary: "Bíceps", muscle_group_secondary: [] };
const routineWith = (exercise_id: number, name = "Todo") => ({
  name,
  figure: null,
  exercises: [{ exercise_id, target_sets: 3, order: 0, superset_group: null }],
});

// Un servidor mínimo con las mismas reglas que el de verdad.
let online = true;
let server: { exercises: any[]; routines: any[]; workouts: any[] };
let calls: string[];
const respond = (status: number, body: unknown) => ({ ok: status < 400, status, json: async () => body, headers: { get: () => null } });

async function serve(url: string, init: any = {}) {
  if (!online) throw new TypeError("Network request failed");
  const [, kind, id] = new URL(url).pathname.split("/") as [string, "exercises", string?];
  const method = init.method ?? "GET";
  if (method !== "GET") calls.push(`${method} /${kind}`);
  const list = server[kind];
  const body = init.body ? JSON.parse(init.body) : null;
  if (method === "GET") return respond(200, list ?? []);
  const known = (e: any) => server.exercises.some((x) => x.id === e.exercise_id);
  if (body && !(body.exercises ?? body.sets ?? []).every(known)) return respond(404, { detail: "Exercise 999 not found" });
  const at = list.findIndex((x) => x.id === (id ? Number(id) : body.id));
  if (id && at < 0) return respond(404, { detail: "Routine not found" });
  if (method === "PUT" && list[at].can_edit === false) return respond(403, { detail: "Shared exercises can only be changed by an admin" });
  if (method === "DELETE") {
    list.splice(at, 1);
    // Como el de verdad: sin cuerpo que leer.
    return { ...respond(204, null), json: () => Promise.reject(new SyntaxError("Unexpected end of JSON input")) };
  }
  const saved = { ...body, id: id ? Number(id) : body.id, can_edit: true };
  if (at >= 0) list[at] = saved;
  else list.push(saved);
  return respond(200, saved);
}

beforeEach(async () => {
  online = true;
  calls = [];
  server = { exercises: [{ ...curl, id: 1, name: "Press banca", can_edit: false }], routines: [], workouts: [] };
  fetchMock.mockImplementation(serve);
  setToken("t");
  await AsyncStorage.clear();
  setStatus({ offline: false, pending: [], changes: 0, syncError: null });
  await fetchExercises();
  await fetchRoutines();
});

test("con conexión se guarda directamente", async () => {
  const saved = await createExercise(curl);
  expect(server.exercises.map((e) => e.id)).toEqual([1, saved.id]);
  expect(getStatus().changes).toBe(0);
});

test("ejercicio, rutina y entreno creados sin conexión suben en orden y sin cambiar de id", async () => {
  online = false;
  const exercise = await createExercise(curl);
  const routine = await createRoutine(routineWith(exercise.id));
  expect((await fetchExercises()).map((e: any) => e.name)).toEqual(["Press banca", "Curl"]);
  expect((await fetchRoutines())[0]).toMatchObject({ id: routine.id, name: "Todo", exercises: [{ exercise_id: exercise.id }] });
  const sets = [{ exercise_id: exercise.id, weight: 10, reps: 8, order: 0, superset_group: null }];
  await createWorkout({ client_id: "a", date: "2026-12-31", routine_id: routine.id, sets });
  expect(getStatus()).toMatchObject({ changes: 2, offline: true });

  online = true;
  await flushOutbox();
  expect(calls).toEqual(["POST /exercises", "POST /routines", "POST /workouts"]);
  expect(server.workouts[0]).toMatchObject({ routine_id: routine.id, sets: [{ exercise_id: exercise.id }] });
  expect(getStatus()).toMatchObject({ changes: 0, pending: [], offline: false, syncError: null });
  expect((await fetchRoutines()).map((r: any) => r.id)).toEqual([routine.id]);
});

test("editar sin conexión: gana lo último, y algo sin subir se crea ya editado", async () => {
  const old = await createRoutine(routineWith(1, "Vieja"));
  online = false;
  const fresh = await createRoutine(routineWith(1, "Nueva"));
  await updateRoutine(fresh.id, routineWith(1, "Nueva 2"));
  await updateRoutine(old.id, routineWith(1, "Vieja 2"));
  // Un ejercicio posterior a la rutina que lo usa: sube antes.
  const exercise = await createExercise(curl);
  await updateRoutine(old.id, routineWith(exercise.id, "Vieja 3"));
  expect((await fetchRoutines()).map((r: any) => r.name)).toEqual(["Vieja 3", "Nueva 2"]);

  online = true;
  calls = [];
  await flushOutbox();
  expect(calls[0]).toBe("POST /exercises");
  expect(server.routines.map((r) => r.name)).toEqual(["Vieja 3", "Nueva 2"]);
  expect(getStatus()).toMatchObject({ changes: 0, syncError: null });
});

test("si se pierde la respuesta, repetir no duplica", async () => {
  fetchMock.mockImplementationOnce(async (url: string, init: any) => {
    await serve(url, init);
    throw new TypeError("Network request failed");
  });
  await createExercise(curl);
  expect(getStatus().changes).toBe(1);
  await flushOutbox();
  expect(server.exercises).toHaveLength(2);
  expect(await fetchExercises()).toHaveLength(2);
});

test("un rechazo llega a la pantalla y no se encola", async () => {
  await expect(createRoutine(routineWith(999))).rejects.toThrow("404");
  expect(await AsyncStorage.getItem(CHANGES_KEY)).toBeNull();
});

test("lo que rechaza el servidor al subir se conserva con el motivo y no frena lo demás", async () => {
  online = false;
  await createRoutine(routineWith(999, "Mala"));
  await createRoutine(routineWith(1, "Buena"));
  online = true;
  await flushOutbox();
  expect(server.routines.map((r) => r.name)).toEqual(["Buena"]);
  expect(getStatus()).toMatchObject({ changes: 1, syncError: expect.stringContaining("404") });
});

test("editar sin conexión algo borrado en otro sitio no se queda atascado", async () => {
  const routine = await createRoutine(routineWith(1));
  online = false;
  await updateRoutine(routine.id, routineWith(1, "Otra"));
  server.routines = [];
  online = true;
  await flushOutbox();
  expect(getStatus()).toMatchObject({ changes: 0, syncError: null });
  expect(await fetchRoutines()).toEqual([]);
});

test("editar sin conexión un ejercicio que se ha hecho general se descarta", async () => {
  const exercise = await createExercise(curl);
  online = false;
  await updateExercise(exercise.id, { ...curl, name: "Otro" });
  server.exercises[1].can_edit = false;
  online = true;
  await flushOutbox();
  expect(getStatus()).toMatchObject({ changes: 0, syncError: null });
  expect((await fetchExercises())[1]).toMatchObject({ name: "Curl", can_edit: false });
});

test("una rutina editada con un ejercicio que el servidor no conoce no se pierde", async () => {
  const routine = await createRoutine(routineWith(1));
  online = false;
  await updateRoutine(routine.id, routineWith(999, "Otra"));
  online = true;
  await flushOutbox();
  expect(getStatus()).toMatchObject({ changes: 1, syncError: expect.stringContaining("404") });
  expect((await fetchRoutines())[0].name).toBe("Otra");
});

test("volver a editar durante la subida no pierde lo último", async () => {
  online = false;
  const exercise = await createExercise(curl);
  online = true;
  fetchMock.mockImplementationOnce(async (url: string, init: any) => {
    await updateExercise(exercise.id, { ...curl, name: "Curl 2" });
    return serve(url, init);
  });
  await flushOutbox();
  expect((await fetchExercises())[1].name).toBe("Curl 2");
  await flushOutbox();
  expect(server.exercises[1].name).toBe("Curl 2");
});

test("la rutina de hoy sale con los cambios sin subir", async () => {
  const routine = await createRoutine(routineWith(1));
  await fetchRoutines();
  const day = (new Date(`${todayIsoDate()}T12:00`).getDay() + 6) % 7;
  await AsyncStorage.setItem("laystra.cache.v1.schedule", JSON.stringify([{ day, routine_id: routine.id }]));
  online = false;
  const exercise = await createExercise(curl);
  await updateRoutine(routine.id, routineWith(exercise.id, "Hoy"));
  expect(await fetchToday()).toMatchObject({ routine_name: "Hoy", exercises: [{ exercise_name: "Curl" }] });
});

test("borrar pide conexión, y con ella también borra lo que estaba por subir", async () => {
  online = false;
  const routine = await createRoutine(routineWith(1));
  await expect(deleteRoutine(routine.id)).rejects.toThrow("conexión");
  online = true;
  await deleteRoutine(routine.id);
  expect(server.routines).toEqual([]);
  expect(await fetchRoutines()).toEqual([]);
});

test.each([
  ["llega la respuesta", async (url: string, init: any) => serve(url, init)],
  ["cae la red", async () => Promise.reject(new TypeError("Network request failed"))],
])("si se cambia de cuenta a mitad de un guardado y %s, no queda nada en el móvil", async (_, reply) => {
  const before = await AsyncStorage.getItem("laystra.cache.v1.exercises");
  fetchMock.mockImplementationOnce(async (url: string, init: any) => {
    setToken("otra persona");
    return reply(url, init);
  });
  await expect(createExercise(curl)).rejects.toThrow("sesión");
  expect(await AsyncStorage.getItem(CHANGES_KEY)).toBeNull();
  expect(await AsyncStorage.getItem("laystra.cache.v1.exercises")).toBe(before);
});

test("si se cambia de cuenta a mitad de la subida, no se toca la copia ni la cola", async () => {
  online = false;
  await createExercise(curl);
  online = true;
  const before = await AsyncStorage.getItem("laystra.cache.v1.exercises");
  const queue = await AsyncStorage.getItem(CHANGES_KEY);
  fetchMock.mockImplementationOnce(async (url: string, init: any) => {
    setToken("otra persona");
    return serve(url, init);
  });
  await flushOutbox();
  expect(await AsyncStorage.getItem(CHANGES_KEY)).toBe(queue);
  expect(await AsyncStorage.getItem("laystra.cache.v1.exercises")).toBe(before);
});

const workoutWith = (exercise_id: number, routine_id: number | null) => ({
  client_id: "a",
  date: "2026-12-31",
  routine_id,
  sets: [{ exercise_id, weight: 10, reps: 8, order: 0, superset_group: null }],
});

test("guardar el entreno con la red recién vuelta sube antes lo que usa", async () => {
  online = false;
  const exercise = await createExercise(curl);
  const routine = await createRoutine(routineWith(exercise.id));
  online = true;
  const saved = await createWorkout(workoutWith(exercise.id, routine.id));
  expect(saved.pending).toBeUndefined();
  expect(calls).toEqual(["POST /exercises", "POST /routines", "POST /workouts"]);
  expect(getStatus()).toMatchObject({ changes: 0, pending: [] });
});

test("un entreno no se adelanta a una rutina que el servidor rechaza", async () => {
  online = false;
  const routine = await createRoutine(routineWith(999));
  online = true;
  expect((await createWorkout(workoutWith(1, routine.id))).pending).toBe(true);
  await flushOutbox();
  expect(server.workouts).toEqual([]);
  // Al corregirla, sube todo.
  await updateRoutine(routine.id, routineWith(1));
  await flushOutbox();
  expect(server.workouts).toMatchObject([{ routine_id: routine.id }]);
  expect(getStatus()).toMatchObject({ changes: 0, pending: [], syncError: null });
});

test("editar un entreno con un ejercicio sin subir lo sube antes, o lo explica", async () => {
  server.workouts = [{ id: 7 }];
  online = false;
  const exercise = await createExercise(curl);
  await expect(updateWorkout(7, workoutWith(exercise.id, null))).rejects.toThrow("conexión");
  online = true;
  await updateWorkout(7, workoutWith(exercise.id, null));
  expect(server.workouts[0].sets[0].exercise_id).toBe(exercise.id);
});

test("lo guardado mientras se sube otra cosa también sube", async () => {
  online = false;
  await createExercise(curl);
  online = true;
  let second: Promise<unknown> = Promise.resolve();
  fetchMock.mockImplementationOnce(async (url: string, init: any) => {
    second = createExercise({ ...curl, name: "Remo" });
    await new Promise((resolve) => setTimeout(resolve, 20));
    return serve(url, init);
  });
  await flushOutbox();
  await second;
  await flushOutbox();
  expect(server.exercises.map((e) => e.name)).toEqual(["Press banca", "Curl", "Remo"]);
  expect(getStatus().changes).toBe(0);
});

test("con algo rechazado en la cola, lo demás se sigue guardando y avisando al momento", async () => {
  online = false;
  await createRoutine(routineWith(999, "Mala"));
  online = true;
  await flushOutbox();
  await createRoutine(routineWith(1, "Buena"));
  expect(server.routines.map((r) => r.name)).toEqual(["Buena"]);
  await expect(createRoutine(routineWith(998, "Otra mala"))).rejects.toThrow("404");
  expect(getStatus().changes).toBe(1);
});

test("un 403 que no es del backend no descarta el cambio", async () => {
  const routine = await createRoutine(routineWith(1));
  online = false;
  await updateRoutine(routine.id, routineWith(1, "Otra"));
  online = true;
  fetchMock.mockImplementationOnce(async () => respond(403, "desafío"));
  await flushOutbox();
  expect(getStatus().changes).toBe(1);
  await flushOutbox();
  expect(server.routines[0].name).toBe("Otra");
});

test("un 500 en un cambio no frena los entrenos", async () => {
  online = false;
  await createExercise(curl);
  await createWorkout(workoutWith(1, null));
  online = true;
  fetchMock.mockImplementationOnce(async () => respond(500, null));
  await flushOutbox();
  expect(server.workouts).toHaveLength(1);
  expect(getStatus()).toMatchObject({ changes: 1, pending: [], syncError: expect.stringContaining("500") });
});

test("una rutina que el servidor nunca aceptó se puede borrar", async () => {
  online = false;
  const routine = await createRoutine(routineWith(999));
  online = true;
  await deleteRoutine(routine.id);
  expect(await fetchRoutines()).toEqual([]);
  expect(getStatus().changes).toBe(0);
});

test("si el servidor cierra la sesión al guardar, lo escrito queda para cuando vuelva a entrar", async () => {
  setToken("t", () => setToken(null));
  fetchMock.mockImplementationOnce(async () => ({
    ...respond(401, { detail: "x" }),
    headers: { get: (h: string) => (h.toLowerCase() === "www-authenticate" ? "Bearer" : null) },
  }));
  await createExercise(curl);
  setToken("nuevo");
  await flushOutbox();
  expect(server.exercises.map((e) => e.name)).toEqual(["Press banca", "Curl"]);
});

test("los ids son únicos, crecientes y dentro de lo que admite el servidor", () => {
  const ids: number[] = Array.from({ length: 5000 }, () => newId());
  expect(new Set(ids).size).toBe(5000);
  expect([...ids].sort((a, b) => a - b)).toEqual(ids);
  expect(ids[0]).toBeGreaterThan(10 ** 15);
  expect(ids.at(-1)!).toBeLessThan(2 ** 52);
});
