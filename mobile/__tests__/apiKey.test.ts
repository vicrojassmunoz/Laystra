test("envía X-API-Key al backend y a ningún otro sitio", async () => {
  process.env.EXPO_PUBLIC_API_KEY = "clave-de-prueba";
  const fetchMock = jest.fn().mockResolvedValue({ ok: true });
  globalThis.fetch = fetchMock;

  jest.isolateModules(() => require("../src/config").setToken(""));

  await fetch("http://localhost:8000/workouts", { headers: { "Content-Type": "application/json" } });
  expect(fetchMock.mock.calls[0][1].headers).toEqual({
    "Content-Type": "application/json",
    "X-API-Key": "clave-de-prueba",
  });

  await fetch("https://example.com/otra-cosa");
  expect(fetchMock.mock.calls[1][1]).toBeUndefined();
});
