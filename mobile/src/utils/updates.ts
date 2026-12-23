import * as Updates from "expo-updates";

import { fetchAppBuild } from "../api/appBuild";
import { AppBuild } from "../types/appBuild";

// Dos clases de novedad: un build (hay que instalar la app de nuevo) o solo código
// (EAS Update: ya descargado, basta con reiniciar).
export type UpdateResult = { kind: "none" } | { kind: "code" } | { kind: "build"; build: AppBuild };

export function isNewer(candidate: string, current: string): boolean {
  const a = candidate.split(".").map(Number);
  const b = current.split(".").map(Number);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0);
    if (diff !== 0) return diff > 0;
  }
  return false;
}

// Primero el build: si lo hay, el código nuevo ya va dentro. Que falle nuestro
// servidor no impide mirar el código, que viene de EAS.
export async function findUpdate(codeReady: boolean): Promise<UpdateResult> {
  let serverError: unknown = null;
  try {
    const build = await fetchAppBuild();
    if (build && Updates.runtimeVersion && isNewer(build.version, Updates.runtimeVersion)) {
      return { kind: "build", build };
    }
  } catch (error) {
    serverError = error;
  }

  if (codeReady) return { kind: "code" };
  const { isAvailable } = await Updates.checkForUpdateAsync();
  if (isAvailable) {
    await Updates.fetchUpdateAsync();
    return { kind: "code" };
  }
  // Sin respuesta del servidor no se puede decir que esté al día.
  if (serverError) throw serverError;
  return { kind: "none" };
}

// Enlace con el que iOS instala una app ad hoc: pregunta y la cambia, sin web.
export function installUrl(build: AppBuild): string {
  return `itms-services://?action=download-manifest&url=${encodeURIComponent(build.manifest_url)}`;
}
