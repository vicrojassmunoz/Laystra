import { formatAppVersion } from "../src/utils/appVersion";

test("muestra la versión y la fecha del código", () => {
  expect(formatAppVersion("1.0.0", new Date(2026, 11, 19, 13, 5))).toBe("Versión 1.0.0 · 19/12/2026 13:05");
});

test("sin build (Expo Go o web) lo dice", () => {
  expect(formatAppVersion(null, null)).toBe("Versión de desarrollo");
});
