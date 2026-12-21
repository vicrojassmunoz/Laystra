import * as Updates from "expo-updates";

const pad = (n: number) => String(n).padStart(2, "0");

// Con EAS Update el JS puede ser más nuevo que la app instalada, así que se
// muestra la fecha del código que está corriendo, no solo la versión.
export function formatAppVersion(version: string | null, createdAt: Date | null): string {
  // En Expo Go y en la web no hay ni build ni actualización que identificar.
  if (!version || !createdAt) return "Versión de desarrollo";
  return `Versión ${version} · ${formatDateTime(createdAt)}`;
}

export function formatDateTime(d: Date): string {
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function appVersionLabel(): string {
  return formatAppVersion(Updates.runtimeVersion, Updates.createdAt);
}
