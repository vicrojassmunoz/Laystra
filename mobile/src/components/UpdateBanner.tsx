import * as Updates from "expo-updates";
import { useEffect } from "react";
import { AppState } from "react-native";

import Button from "./ui/Button";
import { Card } from "./ui/Card";
import Txt from "./ui/Txt";

// Busca y descarga actualizaciones (EAS Update) al volver a la app. Al arrancar
// ya lo hace expo-updates por sí solo.
async function download() {
  try {
    const { isAvailable } = await Updates.checkForUpdateAsync();
    if (isAvailable) await Updates.fetchUpdateAsync();
  } catch {
    // Sin conexión: se intentará la próxima vez.
  }
}

export function useAutoUpdate() {
  useEffect(() => {
    // En Expo Go y en la web no hay actualizaciones.
    if (!Updates.isEnabled) return;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void download();
    });
    return () => subscription.remove();
  }, []);
}

// No se recarga sola: podría pillarte escribiendo.
export default function UpdateBanner() {
  const { isUpdatePending } = Updates.useUpdates();
  if (!isUpdatePending) return null;

  return (
    <Card rule={false}>
      <Txt variant="subhead" weight="600">
        Hay una versión nueva lista.
      </Txt>
      <Button title="Actualizar ahora" variant="tinted" fullWidth onPress={() => void Updates.reloadAsync()} />
    </Card>
  );
}
