import { useOfflineStatus } from "../offline/status";
import { Card } from "./ui/Card";
import Txt from "./ui/Txt";

export default function OfflineBanner() {
  const { offline, pending: items, changes, syncError } = useOfflineStatus();
  const pending = items.length + changes;
  const what = [
    items.length > 0 ? (items.length === 1 ? "1 entreno" : `${items.length} entrenos`) : null,
    changes > 0 ? (changes === 1 ? "1 cambio en rutinas o ejercicios" : `${changes} cambios en rutinas o ejercicios`) : null,
  ].filter(Boolean);
  if (!offline && pending === 0) return null;

  return (
    <Card rule={false}>
      {offline ? (
        <Txt variant="subhead" tone="warning" weight="600">
          Sin conexión: usando los datos guardados en el móvil.
        </Txt>
      ) : null}
      {pending > 0 ? (
        <Txt variant="subhead" tone="secondary">
          Por subir: {what.join(" y ")}. No borres la app.
        </Txt>
      ) : null}
      {pending > 0 && syncError ? (
        <Txt variant="footnote" tone="danger">
          No se pudo subir: {syncError}
        </Txt>
      ) : null}
    </Card>
  );
}
