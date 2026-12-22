import { requireOptionalNativeModule } from "expo";
import { Platform } from "react-native";

// La Live Activity solo existe en la app instalada: en Expo Go y en web el módulo
// nativo no está, e importar expo-widgets ahí lanza un error.
const impl: typeof import("./RestActivity") | null =
  Platform.OS === "ios" && requireOptionalNativeModule("ExpoWidgets") !== null
    ? require("./RestActivity")
    : null;

export function showRestActivity(endAt: number): void {
  impl?.showRest(endAt);
}

export function hideRestActivity(): void {
  impl?.hideRest();
}
