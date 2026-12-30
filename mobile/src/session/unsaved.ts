import AsyncStorage from "@react-native-async-storage/async-storage";

import { fetchBodyMetrics } from "../api/bodyMetrics";
import { createWorkout, newClientId } from "../api/workouts";
import { getStatus, setStatus } from "../offline/status";
import { showAlert } from "../utils/alert";
import { UnsavedDraft, draftToWorkout } from "../utils/unsavedWorkout";

// Entrenos olvidados sin guardar. Viven aparte del borrador de sesión y solo se
// borran al descartarlos o al guardarlos: si algo falla, se vuelve a preguntar
// la próxima vez que se abra la app.
export const UNSAVED_KEY = "laystra.unsaved.v1";

async function read(): Promise<UnsavedDraft[]> {
  const raw = await AsyncStorage.getItem(UNSAVED_KEY);
  return raw === null ? [] : (JSON.parse(raw) as UnsavedDraft[]);
}

export async function keepUnsaved(draft: UnsavedDraft): Promise<void> {
  // El id se fija ya: reintentar un guardado no debe duplicar el entreno.
  const clientId = draft.clientId ?? newClientId();
  const others = (await read()).filter((d) => d.clientId !== clientId);
  await AsyncStorage.setItem(UNSAVED_KEY, JSON.stringify([...others, { ...draft, clientId }]));
}

async function forget(clientId: string | null): Promise<void> {
  const rest = (await read()).filter((d) => d.clientId !== clientId);
  await AsyncStorage.setItem(UNSAVED_KEY, JSON.stringify(rest));
}

async function save(draft: UnsavedDraft): Promise<void> {
  const bodyKg = await fetchBodyMetrics()
    .then((metrics) => metrics[0]?.weight ?? null)
    .catch(() => null);
  const workout = draftToWorkout(draft, bodyKg, newClientId());
  if (workout === null) {
    return forget(draft.clientId);
  }
  const saved = await createWorkout(workout);
  await forget(draft.clientId);
  if (!saved.pending) {
    // Misma señal que la cola: Home e Historial se recargan.
    setStatus({ synced: getStatus().synced + 1 });
  }
}

// Pregunta por el más antiguo; al resolverlo, por el siguiente.
export async function askAboutUnsaved(): Promise<void> {
  const [draft] = await read();
  if (!draft) {
    return;
  }
  const [year, month, day] = draft.day.split("-");
  const next = () => void askAboutUnsaved().catch(() => {});
  showAlert(
    "Entreno sin guardar",
    `Dejaste un entreno del ${day}/${month}/${year} sin guardar. ¿Lo guardo con esa fecha?`,
    [
      {
        text: "Descartar",
        style: "destructive",
        onPress: () => void forget(draft.clientId).then(next),
      },
      {
        text: "Guardar",
        onPress: () =>
          void save(draft)
            .then(next)
            .catch((error: Error) =>
              showAlert("No se pudo guardar", `${error.message}\n\nTe lo volveré a preguntar.`)
            ),
      },
    ]
  );
}
