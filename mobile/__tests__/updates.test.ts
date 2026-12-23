import * as Updates from "expo-updates";

import { fetchAppBuild } from "../src/api/appBuild";
import { findUpdate, installUrl, isNewer } from "../src/utils/updates";

jest.mock("expo-updates", () => ({
  runtimeVersion: "1.2.0",
  checkForUpdateAsync: jest.fn(),
  fetchUpdateAsync: jest.fn(),
}));
jest.mock("../src/api/appBuild", () => ({ fetchAppBuild: jest.fn() }));

const server = fetchAppBuild as jest.Mock;
const eas = Updates.checkForUpdateAsync as jest.Mock;
const build = (version: string) => ({ version, manifest_url: "https://x.test/a?b=1&c=2" });

beforeEach(() => {
  jest.clearAllMocks();
  server.mockResolvedValue(build("1.2.0"));
  eas.mockResolvedValue({ isAvailable: false });
});

test("compara versiones por número, no por texto", () => {
  expect(isNewer("1.10.0", "1.9.0")).toBe(true);
  expect(isNewer("1.2.0", "1.2.0")).toBe(false);
  expect(isNewer("1.1.9", "1.2.0")).toBe(false);
});

test("un build más nuevo gana al código", async () => {
  server.mockResolvedValue(build("1.3.0"));
  expect(await findUpdate(true)).toEqual({ kind: "build", build: build("1.3.0") });
  expect(eas).not.toHaveBeenCalled();
});

test("sin build nuevo, descarga el código si lo hay", async () => {
  expect(await findUpdate(false)).toEqual({ kind: "none" });
  eas.mockResolvedValue({ isAvailable: true });
  expect(await findUpdate(false)).toEqual({ kind: "code" });
  expect(Updates.fetchUpdateAsync).toHaveBeenCalledTimes(1);
});

test("con nuestro servidor caído mira el código, pero no dice que esté al día", async () => {
  server.mockRejectedValue(new Error("caído"));
  await expect(findUpdate(false)).rejects.toThrow("caído");
  eas.mockResolvedValue({ isAvailable: true });
  expect(await findUpdate(false)).toEqual({ kind: "code" });
});

test("el enlace de instalación escapa la dirección", () => {
  expect(installUrl(build("1.3.0"))).toBe(
    "itms-services://?action=download-manifest&url=https%3A%2F%2Fx.test%2Fa%3Fb%3D1%26c%3D2"
  );
});
