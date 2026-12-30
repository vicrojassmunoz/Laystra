jest.mock("../src/motion/motion", () => ({ haptic: {} }));
jest.mock("expo-notifications", () => ({
  setNotificationHandler: jest.fn(),
  cancelAllScheduledNotificationsAsync: jest.fn().mockResolvedValue(undefined),
}));

const API = "http://localhost:8000";
const fetchMock = jest.fn();
globalThis.fetch = fetchMock; // antes de cargar config, que lo envuelve

const AsyncStorage = require("@react-native-async-storage/async-storage");
const account = require("../src/account/account");
const { ACCOUNT_KEY, OWNER_KEY } = require("../src/account/deviceData");
const { cachedGet } = require("../src/offline/net");
const { OUTBOX_KEY, flushOutbox } = require("../src/offline/outbox");
const { DRAFT_KEY } = require("../src/session/SessionContext");

const reply = (status: number, body: unknown = {}, headers: Record<string, string> = {}) => ({
  ok: status < 400,
  status,
  json: async () => body,
  headers: { get: (name: string) => headers[name] ?? null },
});
const signedIn = (id: number, username: string) => reply(200, { token: `token-${id}`, user: { id, username } });
const expired = () => reply(401, {}, { "WWW-Authenticate": "Bearer" });
const lastHeaders = () => fetchMock.mock.calls.at(-1)[1].headers;

async function enterAs(id: number, username: string) {
  fetchMock.mockResolvedValueOnce(signedIn(id, username));
  await account.signIn(username, "contraseña");
}

beforeEach(async () => {
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(reply(200));
  account.signOut();
  await AsyncStorage.clear();
});

test("entrar guarda la cuenta y manda el token en cada petición", async () => {
  await enterAs(1, "victor");
  expect(account.getAccount().user.username).toBe("victor");
  await fetch(`${API}/workouts`);
  expect(lastHeaders().Authorization).toBe("Bearer token-1");

  // Al volver a abrir no hace falta el servidor.
  fetchMock.mockClear();
  await account.restoreAccount();
  expect(account.getAccount()).toMatchObject({ ready: true, user: { id: 1 } });
  expect(fetchMock).not.toHaveBeenCalled();
});

test("una contraseña mala lo dice y no entra", async () => {
  fetchMock.mockResolvedValueOnce(reply(403));
  await expect(account.signIn("victor", "equivocada")).rejects.toThrow("incorrectos");
  expect(account.getAccount().user).toBeNull();
});

test("los datos de antes de los usuarios se quedan con el primero que entra", async () => {
  await AsyncStorage.setItem(OUTBOX_KEY, "[{}]");
  await AsyncStorage.setItem("laystra.trainingGoal", "fuerza");
  await enterAs(1, "victor");
  expect(await AsyncStorage.getItem(OUTBOX_KEY)).toBe("[{}]");
  expect(await AsyncStorage.getItem("laystra.trainingGoal")).toBe("fuerza");
});

test("una sesión caducada pide entrar sin perder lo pendiente", async () => {
  await enterAs(1, "victor");
  await AsyncStorage.setItem(OUTBOX_KEY, "[{}]");
  fetchMock.mockResolvedValueOnce(expired());
  await fetch(`${API}/workouts`);
  expect(account.getAccount().user).toBeNull();
  await enterAs(1, "victor");
  expect(await AsyncStorage.getItem(OUTBOX_KEY)).toBe("[{}]");
});

test("un 401 por la clave de la app no cierra la sesión", async () => {
  await enterAs(1, "victor");
  fetchMock.mockResolvedValueOnce(reply(401));
  await fetch(`${API}/workouts`);
  expect(account.getAccount().user).not.toBeNull();
});

test("un 401 tardío del token anterior no cierra la sesión nueva", async () => {
  await enterAs(1, "victor");
  let answer: (r: unknown) => void = () => {};
  fetchMock.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
  const late = fetch(`${API}/workouts`);
  account.signOut();
  await enterAs(2, "rafa");
  answer(expired());
  await late;
  expect(account.getAccount().user.username).toBe("rafa");
});

test("al entrar otra persona se borra lo de la anterior, menos la apariencia", async () => {
  await enterAs(1, "victor");
  const personal = ["laystra.cache.v1.workouts", "laystra.gym.v1", "laystra.restSeconds", "profile:name"];
  for (const key of personal) await AsyncStorage.setItem(key, "1");
  await AsyncStorage.setItem("laystra.appearance", "dark");
  account.signOut();
  await enterAs(2, "rafa");
  for (const key of personal) expect(await AsyncStorage.getItem(key)).toBeNull();
  expect(await AsyncStorage.getItem("laystra.appearance")).toBe("dark");
  expect(await AsyncStorage.getItem(OWNER_KEY)).toBe("2");
  expect(JSON.parse(await AsyncStorage.getItem(ACCOUNT_KEY)).user.username).toBe("rafa");
});

const draft = JSON.stringify({ savedAt: 1, savedSummaries: [], formRows: [{ sets: [{ id: 1, weight: "20", reps: "8" }] }] });

test.each([
  ["en la cola", OUTBOX_KEY, "[{}]"],
  ["a medias", DRAFT_KEY, draft],
  ["con una rutina por subir", "laystra.changes.v1", "[{}]"],
])("no deja entrar a otra persona con un entreno %s", async (_, key, value) => {
  await enterAs(1, "victor");
  await AsyncStorage.setItem(key, value);
  account.signOut();

  await expect(enterAs(2, "rafa")).rejects.toThrow("sin subir");
  expect(account.getAccount().user).toBeNull();

  // Tampoco registrarse, y sin llegar a gastar la invitación.
  fetchMock.mockClear();
  await expect(account.signUp("CODIGO", "rafa", "contraseña")).rejects.toThrow("sin subir");
  expect(fetchMock).not.toHaveBeenCalled();
  expect(await AsyncStorage.getItem(key)).toBe(value);
});

test("una lectura que llega tras cerrar sesión no deja copia", async () => {
  await enterAs(1, "victor");
  let answer: (r: unknown) => void = () => {};
  fetchMock.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
  const late = cachedGet("workouts", `${API}/workouts`);
  account.signOut();
  answer(reply(200, [{ id: 7 }]));
  await expect(late).rejects.toThrow();
  expect(await AsyncStorage.getItem("laystra.cache.v1.workouts")).toBeNull();
});

test("cerrar sesión mientras se sube la cola deja el resto para su dueño", async () => {
  await enterAs(1, "victor");
  await AsyncStorage.setItem(OUTBOX_KEY, '[{"client_id":"a"},{"client_id":"b"}]');
  fetchMock.mockClear();
  fetchMock.mockImplementationOnce(async () => {
    account.signOut();
    return reply(201);
  });
  await flushOutbox();
  const saves = fetchMock.mock.calls.filter(([url]) => url.endsWith("/workouts"));
  expect(saves).toHaveLength(1);
  expect(await AsyncStorage.getItem(OUTBOX_KEY)).toBe('[{"client_id":"b"}]');
});

test("sin haber entrado no sale nada hacia el servidor", async () => {
  fetchMock.mockClear();
  expect((await fetch(`${API}/workouts`)).status).toBe(401);
  expect(fetchMock).not.toHaveBeenCalled();
});

test("volver a entrar con una subida en vuelo sube el resto", async () => {
  await enterAs(1, "victor");
  await AsyncStorage.setItem(OUTBOX_KEY, '[{"client_id":"a"},{"client_id":"b"}]');
  let answer: (r: unknown) => void = () => {};
  const started = new Promise<void>((resolve) => {
    fetchMock.mockImplementationOnce(() => {
      resolve();
      return new Promise((r) => (answer = r));
    });
  });
  const first = flushOutbox();
  await started;
  account.signOut();
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(reply(201));
  fetchMock.mockResolvedValueOnce(reply(200, { token: "token-nuevo", user: { id: 1, username: "victor" } }));
  await account.signIn("victor", "contraseña");
  const second = flushOutbox();
  answer(reply(201));
  await Promise.all([first, second]);
  expect(await AsyncStorage.getItem(OUTBOX_KEY)).toBe("[]");
});
