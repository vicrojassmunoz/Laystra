import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { CHANGES_KEY } from "../offline/changes";
import { OUTBOX_KEY } from "../offline/outbox";
import { setStatus } from "../offline/status";
import { DRAFT_KEY, parseDraft } from "../session/SessionContext";
import { UNSAVED_KEY } from "../session/unsaved";
import { APPEARANCE_KEY } from "../theme/appearance";
import { removeProfilePhoto } from "../utils/profilePhoto";
import { forgetRestSeconds } from "../utils/restTimer";

// Lo que guarda el móvil (copia sin conexión, cola, borrador, ajustes, foto) es de una
// sola persona. Aquí se comprueba y se borra cuando entra otra.
export const ACCOUNT_KEY = "laystra.account.v1";
export const OWNER_KEY = "laystra.dataOwner.v1";
const KEPT = [ACCOUNT_KEY, OWNER_KEY, APPEARANCE_KEY];

// ¿Hay entrenos, ejercicios o rutinas que solo existen en este móvil?
export async function hasUnsentWork(): Promise<boolean> {
  for (const key of [OUTBOX_KEY, CHANGES_KEY, UNSAVED_KEY]) {
    const raw = await AsyncStorage.getItem(key);
    if (raw !== null && JSON.parse(raw).length > 0) return true;
  }
  const draft = parseDraft(await AsyncStorage.getItem(DRAFT_KEY), Infinity);
  return (
    draft !== null &&
    !draft.submitted &&
    !draft.skipped &&
    draft.formRows.some((row) => row.sets.some((set) => set.reps.trim() !== ""))
  );
}

export async function clearDeviceData(): Promise<void> {
  await removeProfilePhoto();
  const keys = await AsyncStorage.getAllKeys();
  await AsyncStorage.multiRemove(
    keys.filter((key) => /^(laystra\.|profile:)/.test(key) && !KEPT.includes(key))
  );
  forgetRestSeconds();
  setStatus({ offline: false, pending: [], changes: 0, synced: 0, cachedAt: null, syncError: null });
  if (Platform.OS !== "web") {
    await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
  }
}
