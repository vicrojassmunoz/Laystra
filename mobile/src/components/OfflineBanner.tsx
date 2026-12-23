import { useOfflineStatus } from "../offline/status";
import { Card } from "./ui/Card";
import Txt from "./ui/Txt";

export default function OfflineBanner() {
  const { offline, pending: items, syncError } = useOfflineStatus();
  const pending = items.length;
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
          {pending === 1 ? "1 entreno pendiente" : `${pending} entrenos pendientes`} de subir. No borres la app.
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
