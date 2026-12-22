import { requireOptionalNativeModule } from "expo";
import { Platform } from "react-native";

import type { ActivityContent } from "./content";

// La Live Activity solo existe en la app instalada: en Expo Go y en web el módulo
// nativo no está, e importar expo-widgets ahí lanza un error.
const impl: typeof import("./SessionActivity") | null =
  Platform.OS === "ios" && requireOptionalNativeModule("ExpoWidgets") !== null
    ? require("./SessionActivity")
    : null;

export function syncSessionActivity(content: ActivityContent | null): void {
  impl?.sync(content);
}
