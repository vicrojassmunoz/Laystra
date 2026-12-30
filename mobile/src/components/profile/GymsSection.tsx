import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useState } from "react";
import { View } from "react-native";

import { createGym, deleteGym, fetchGyms, renameGym } from "../../api/gyms";
import { useSession } from "../../session/SessionContext";
import { makeStyles, space } from "../../theme/theme";
import { Gym } from "../../types/gym";
import { showAlert } from "../../utils/alert";
import Button from "../ui/Button";
import { Card, Section, SectionHeader } from "../ui/Card";
import Row from "../ui/Row";
import Sheet from "../ui/Sheet";
import TextField from "../ui/TextField";
import Txt from "../ui/Txt";

const useStyles = makeStyles(() => ({
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  form: { gap: space.md },
}));

// El mismo límite que el backend (schemas/gym.py).
const MAX_NAME = 60;

// Los espacios donde se entrena: se crean, se renombran y se borran aquí; en Sesión se elige.
export default function GymsSection() {
  const styles = useStyles();
  const { gymId, setGymId } = useSession();
  const [gyms, setGyms] = useState<Gym[]>([]);
  const [error, setError] = useState<string | null>(null);
  // El que se edita; "new" = uno nuevo, null = hoja cerrada.
  const [editing, setEditing] = useState<Gym | "new" | null>(null);
  const [name, setName] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    fetchGyms()
      .then((list) => {
        setError(null);
        setGyms(list);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  useFocusEffect(load);

  function open(gym: Gym | "new") {
    setEditing(gym);
    setName(gym === "new" ? "" : gym.name);
    setFormError(null);
  }

  function run(request: Promise<unknown>) {
    setSaving(true);
    setFormError(null);
    request
      .then(() => {
        setEditing(null);
        load();
      })
      .catch((e: Error) => setFormError(e.message))
      .finally(() => setSaving(false));
  }

  function handleSave() {
    const clean = name.trim();
    if (!clean) {
      setFormError("Ponle un nombre.");
      return;
    }
    const own = editing !== null && editing !== "new" ? editing.id : null;
    if (gyms.some((g) => g.id !== own && g.name.toLowerCase() === clean.toLowerCase())) {
      setFormError("Ya tienes un espacio con ese nombre.");
      return;
    }
    run(own === null ? createGym(clean) : renameGym(own, clean));
  }

  function confirmDelete(gym: Gym) {
    showAlert("¿Borrar espacio?", `Los entrenos hechos en ${gym.name} se quedan, sin espacio.`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Borrar",
        style: "destructive",
        onPress: () =>
          run(
            deleteGym(gym.id).then(() => {
              if (gymId === gym.id) setGymId(null);
            })
          ),
      },
    ]);
  }

  return (
    <View>
      <View style={styles.headerRow}>
        <SectionHeader>Espacios</SectionHeader>
        <Button title="Añadir" icon="plus" variant="plain" size="compact" onPress={() => open("new")} />
      </View>

      {error ? (
        <Txt variant="subhead" tone="danger">
          {error}
        </Txt>
      ) : null}

      {gyms.length === 0 ? (
        <Card rule={false}>
          <Txt variant="subhead" tone="secondary">
            Añade los sitios donde entrenas. En máquinas y poleas, el peso sugerido saldrá de lo que hayas
            hecho en cada uno.
          </Txt>
        </Card>
      ) : (
        <Section rule={false}>
          {gyms.map((gym) => (
            <Row key={gym.id} title={gym.name} onPress={() => open(gym)} />
          ))}
        </Section>
      )}

      <Sheet
        visible={editing !== null}
        title={editing === "new" ? "Nuevo espacio" : "Editar espacio"}
        onClose={() => setEditing(null)}
      >
        <View style={styles.form}>
          <TextField
            placeholder="Nombre del espacio"
            value={name}
            onChangeText={setName}
            maxLength={MAX_NAME}
            autoFocus
            editable={!saving}
            returnKeyType="done"
            onSubmitEditing={handleSave}
            accessibilityLabel="Nombre del espacio"
          />
          {formError ? (
            <Txt variant="subhead" tone="danger">
              {formError}
            </Txt>
          ) : null}
          <Button
            title={saving ? "Guardando..." : "Guardar"}
            variant="filled"
            size="large"
            fullWidth
            disabled={saving}
            onPress={handleSave}
          />
          {editing !== null && editing !== "new" ? (
            <Button
              title="Borrar espacio"
              variant="plainDestructive"
              disabled={saving}
              onPress={() => confirmDelete(editing)}
            />
          ) : null}
        </View>
      </Sheet>
    </View>
  );
}
