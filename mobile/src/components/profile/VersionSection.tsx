import * as Updates from "expo-updates";
import { useState } from "react";
import { Linking } from "react-native";

import { appVersionLabel } from "../../utils/appVersion";
import { UpdateResult, findUpdate, installUrl } from "../../utils/updates";
import { Section } from "../ui/Card";
import Row from "../ui/Row";

type State = { kind: "idle" } | { kind: "checking" } | { kind: "error" } | UpdateResult;

export default function VersionSection() {
  const { isUpdatePending } = Updates.useUpdates();
  const [state, setState] = useState<State>({ kind: "idle" });

  async function check() {
    setState({ kind: "checking" });
    try {
      setState(await findUpdate(isUpdatePending));
    } catch {
      setState({ kind: "error" });
    }
  }

  return (
    <Section rule={false} title="Versión" footer={appVersionLabel()}>
      {!Updates.isEnabled ? (
        // Expo Go y la web cargan el código del ordenador.
        <Row title="Buscar actualizaciones" subtitle="Solo en la app instalada" />
      ) : state.kind === "build" ? (
        <Row
          title={`Instalar la versión ${state.build.version}`}
          subtitle="Acepta el aviso y sal a la pantalla de inicio para ver la descarga"
          onPress={() => void Linking.openURL(installUrl(state.build)).catch(() => setState({ kind: "error" }))}
        />
      ) : state.kind === "code" ? (
        <Row
          title="Reiniciar para actualizar"
          subtitle="Los cambios ya están descargados"
          onPress={() => void Updates.reloadAsync().catch(() => setState({ kind: "error" }))}
        />
      ) : (
        <Row
          title="Buscar actualizaciones"
          subtitle={state.kind === "error" ? "No se ha podido. Toca para reintentar" : undefined}
          value={state.kind === "checking" ? "Buscando…" : state.kind === "none" ? "Al día" : undefined}
          onPress={state.kind === "checking" ? undefined : () => void check()}
        />
      )}
    </Section>
  );
}
