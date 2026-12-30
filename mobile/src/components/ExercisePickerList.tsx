import { ReactNode, useRef, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, ScrollView, ScrollViewInstance, View } from "react-native";

import { createExercise, updateExercise } from "../api/exercises";
import { SCRIM, TOUCH, makeStyles, sheetSurface, space, useTheme } from "../theme/theme";
import { Exercise, WeightUnit } from "../types/exercise";
import { findSimilar } from "../utils/exerciseMatch";
import { EQUIPMENT, Equipment, usefulFilters, withEquipment } from "../utils/equipment";
import { MUSCLE_GROUP_ORDER, filterExercises, groupExercisesByMuscle } from "../utils/exercisePicker";
import { relatedAreas, relatedInjuries } from "../utils/injuryMap";
import { useActiveInjuries } from "../utils/useActiveInjuries";
import { useKeyboardVisible } from "../utils/useKeyboardVisible";
import MuscleButton from "./MuscleButton";
import Button from "./ui/Button";
import Chip from "./ui/Chip";
import CreateButton from "./ui/CreateButton";
import Icon from "./ui/Icon";
import PressableScale from "./ui/PressableScale";
import TextField from "./ui/TextField";
import Txt from "./ui/Txt";

type Props = {
  exercises: Exercise[];
  query: string;
  onQueryChange: (text: string) => void;
  // Cómo se renderiza una fila concreta -- el <TouchableOpacity> con su
  // estilo/onPress/estado seleccionado sigue siendo responsabilidad de cada
  // pantalla (single-select en Rutinas, multi-select con checkmarks en los
  // pickers de super-serie), este componente solo decide QUÉ ejercicios se
  // muestran y en qué sección, no cómo reacciona el toque.
  renderItem: (exercise: Exercise) => ReactNode;
  // Tras un POST /exercises 201. El padre mete el ejercicio en su lista para
  // que el otro picker de la misma pantalla (si hay dos) también lo vea.
  // Llega con el formulario ya cerrado: el padre puede cerrar aquí su hoja.
  onCreated?: (exercise: Exercise) => void;
  onUpdated?: (exercise: Exercise) => void;
};

function emptyForm() {
  return {
    name: "",
    unit: "kg" as WeightUnit,
    equipment: null as Equipment | null,
    primary: "" as string,
    secondary: [] as string[],
  };
}

function formFromExercise(exercise: Exercise) {
  return {
    name: exercise.name,
    unit: exercise.unit,
    equipment: exercise.equipment ?? null,
    primary: exercise.muscle_group_primary ?? "",
    secondary: exercise.muscle_group_secondary ?? [],
  };
}

const UNITS: [WeightUnit, string][] = [
  ["kg", "kg"],
  ["lb", "lb"],
  ["bw", "PC"],
];

const useStyles = makeStyles(({ colors }) => ({
  // flexShrink: 1 es necesario explícitamente -- a diferencia de la web, el
  // valor por defecto de Yoga (el motor de layout de RN) es flexShrink: 0.
  // Sin esto, este ScrollView no respeta la altura acotada que le da el
  // contenedor del modal (ver comentario "avoider" en cada pantalla que usa
  // este componente) y el sobrante queda cortado en vez de poder desplazarse.
  list: { flexShrink: 1 },
  sectionHeader: { marginTop: space.lg, marginBottom: space.xs },
  exerciseRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
  exerciseSelection: { flex: 1 },
  editBox: { width: TOUCH, height: TOUCH, marginRight: -space.md, alignItems: "center", justifyContent: "center" },
  topActions: { gap: space.lg, marginBottom: space.xs },
  // De lado a lado de la hoja: el último asoma cortado y se ve que hay más.
  muscles: { marginHorizontal: -space.xxl, flexGrow: 0 },
  equipmentContent: { paddingHorizontal: space.xxl, gap: space.sm },
  musclesContent: { paddingHorizontal: space.xxl, gap: space.md },
  backdrop: { flex: 1, backgroundColor: SCRIM, justifyContent: "flex-end" },
  avoider: { maxHeight: "92%" },
  sheet: {
    ...sheetSurface(colors),
    paddingTop: space.xl,
    paddingHorizontal: space.xxl,
    paddingBottom: space.xxl,
    gap: space.md,
    flexShrink: 1,
  },
  formScroll: { flexShrink: 1 },
  formContent: { gap: space.md, paddingBottom: space.sm },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  chipRow: { flexDirection: "row", gap: space.sm },
  // Los botones van FUERA del scroll para que "Guardar" esté siempre a la vista,
  // aunque haya que desplazar el formulario o esté el teclado abierto.
  actions: { flexDirection: "row", gap: space.md },
}));

// Buscador + agrupación por músculo principal, compartido entre los modales
// de selección de ejercicio. "Nuevo ejercicio" y "Editar" abren una hoja propia
// con el formulario y los botones fijos abajo (antes el formulario salía arriba
// de la lista, fuera de vista al editar un ejercicio lejano, y "Guardar" era un
// enlace pequeño al final de un formulario largo).
export default function ExercisePickerList({
  exercises,
  query,
  onQueryChange,
  renderItem,
  onCreated,
  onUpdated,
}: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [muscle, setMuscle] = useState<string | null>(null);
  const [equipment, setEquipment] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  // Ejercicio creado, a la espera de que el formulario termine de cerrarse. Si el
  // padre cierra su hoja a la vez, iOS solo cierra el formulario y deja la hoja
  // vacía encima de la pantalla, invisible y comiéndose los toques.
  const listRef = useRef<ScrollViewInstance>(null);
  const createdRef = useRef<Exercise | null>(null);
  // Aviso no bloqueante: las lesiones activas se leen una vez al abrir el picker.
  const injuries = useActiveInjuries();
  // Con el teclado abierto la hoja queda muy baja: se ocultan los elementos
  // secundarios para que los resultados de la búsqueda tengan sitio.
  const keyboardVisible = useKeyboardVisible();

  const filters = usefulFilters(exercises);
  // Si el último de ese equipo cambia, el filtro deja de existir: no vacía la lista.
  const kind = equipment !== null && filters.includes(equipment) ? equipment : null;
  const offered = withEquipment(exercises, kind);
  const filtered = filterExercises(offered, query);
  const typed = query.trim();
  const allGroups = groupExercisesByMuscle(offered);
  // Escribir manda sobre el músculo elegido.
  const byMuscle = typed === "" ? allGroups.filter((g) => g.label === muscle) : [];
  const groups = byMuscle.length > 0 ? byMuscle : groupExercisesByMuscle(filtered);
  // Parecidos que la búsqueda exacta no ha encontrado.
  const found = new Set(filtered.map((e) => e.id));
  const suggestions = findSimilar(offered, query).filter((e) => !found.has(e.id));
  // En el formulario de alta: avisa antes de crear un duplicado.
  const lookalikes = formOpen && editingId === null ? findSimilar(exercises, form.name) : [];
  const exactExists = exercises.some((e) => e.name.toLowerCase() === typed.toLowerCase());
  // Cabecera solo si alguna lesión activa se relaciona con algún ejercicio del catálogo
  // (p. ej. una lesión "otro" no genera avisos).
  const hasRelated = exercises.some((e) => relatedInjuries(e, injuries).length > 0);

  function openCreate(name = "") {
    setFormError(null);
    // Con un músculo elegido, el nuevo ya viene con él.
    setForm({ ...emptyForm(), name, primary: name === "" && muscle && MUSCLE_GROUP_ORDER.includes(muscle) ? muscle : "" });
    setEditingId(null);
    setFormOpen(true);
  }

  function openEdit(exercise: Exercise) {
    setFormError(null);
    setForm(formFromExercise(exercise));
    setEditingId(exercise.id);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditingId(null);
    setFormError(null);
    setForm(emptyForm());
  }

  function notifyCreated() {
    const exercise = createdRef.current;
    createdRef.current = null;
    if (exercise) {
      onCreated?.(exercise);
    }
  }

  function toggleSecondary(group: string) {
    setForm((prev) => ({
      ...prev,
      secondary: prev.secondary.includes(group)
        ? prev.secondary.filter((g) => g !== group)
        : [...prev.secondary, group],
    }));
  }

  function handleSave() {
    const name = form.name.trim();
    if (!name) {
      setFormError("Ponle un nombre al ejercicio.");
      return;
    }
    if (!form.primary) {
      setFormError("Elige un grupo muscular principal.");
      return;
    }

    setSaving(true);
    setFormError(null);
    const payload = {
      name,
      unit: form.unit,
      equipment: form.equipment,
      muscle_group_primary: form.primary,
      muscle_group_secondary: form.secondary.filter((g) => g !== form.primary),
    };
    const request =
      editingId === null ? createExercise(payload) : updateExercise(editingId, payload);

    request
      .then((exercise) => {
        const wasCreate = editingId === null;
        closeForm();
        onQueryChange("");
        if (wasCreate) {
          createdRef.current = exercise;
          // Modal.onDismiss solo es fiable en iOS; en el resto no hace falta esperar.
          if (Platform.OS !== "ios") {
            notifyCreated();
          }
        } else {
          onUpdated?.(exercise);
        }
      })
      .catch((error: Error) => {
        setFormError(error.message);
      })
      .finally(() => {
        setSaving(false);
      });
  }

  function renderRow(exercise: Exercise) {
    const areas = relatedAreas(exercise, injuries);
    return (
      <View key={exercise.id}>
        <View style={styles.exerciseRow}>
          <View style={styles.exerciseSelection}>{renderItem(exercise)}</View>
          <PressableScale
            onPress={() => openEdit(exercise)}
            accessibilityRole="button"
            accessibilityLabel={`Editar ${exercise.name}`}
            boxStyle={styles.editBox}
          >
            <Icon name="edit" size={16} color={colors.labelSecondary} />
          </PressableScale>
        </View>
        {areas.length > 0 ? (
          <Txt variant="caption" tone="warning" style={{ marginTop: -space.xs, marginBottom: space.xs }}>
            Podría cargar tu zona lesionada ({areas.join(", ")}). Ve con cuidado y, si
            dudas, consúltalo con un profesional.
          </Txt>
        ) : null}
      </View>
    );
  }

  return (
    <>
      <View style={styles.topActions}>
        <TextField
          placeholder="Buscar ejercicio"
          value={query}
          onChangeText={(text) => {
            setMuscle(null);
            // Al escribir, la fila de equipo no se ve: se busca en todos.
            setEquipment(null);
            onQueryChange(text);
          }}
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel="Buscar ejercicio"
        />
        {keyboardVisible || typed !== "" || allGroups.length < 2 ? null : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.muscles}
            contentContainerStyle={styles.musclesContent}
          >
            {allGroups.map((group) => (
              <MuscleButton
                key={group.label}
                muscle={group.label}
                count={group.exercises.length}
                chosen={group.label === muscle}
                size={56}
                color={colors.label}
                onChoose={(next) => {
                  setMuscle(next);
                  // La lista nueva se lee desde el principio.
                  listRef.current?.scrollTo({ y: 0, animated: false });
                }}
              />
            ))}
          </ScrollView>
        )}
        {keyboardVisible || filters.length === 0 ? null : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.muscles}
            contentContainerStyle={styles.equipmentContent}
          >
            {filters.map((label) => (
              <Chip
                key={label}
                label={label}
                selected={label === kind}
                onPress={() => {
                  setEquipment(label === kind ? null : label);
                  listRef.current?.scrollTo({ y: 0, animated: false });
                }}
              />
            ))}
          </ScrollView>
        )}
        {hasRelated && !keyboardVisible ? (
          <Txt variant="footnote" tone="warning">
            Tienes una lesión activa. Los ejercicios marcados podrían cargar esa zona; es solo una
            aproximación, no un diagnóstico. Que un ejercicio no tenga aviso no significa que sea
            seguro.
          </Txt>
        ) : null}
      </View>

      <ScrollView
        ref={listRef}
        style={styles.list}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {groups.length === 0 && suggestions.length === 0 ? (
          <Txt variant="subhead" tone="secondary" style={{ textAlign: "center", marginTop: space.md }}>
            Sin resultados.
          </Txt>
        ) : null}

        {groups.map((group) => (
          <View key={group.label}>
            <View style={styles.sectionHeader}>
              <Txt variant="title3" accessibilityRole="header">
                {group.label}
              </Txt>
            </View>
            {group.exercises.map(renderRow)}
          </View>
        ))}

        {suggestions.length > 0 ? (
          <View>
            <View style={styles.sectionHeader}>
              <Txt variant="title3" accessibilityRole="header">
                ¿Querías decir…?
              </Txt>
            </View>
            {suggestions.map(renderRow)}
          </View>
        ) : null}

        {typed !== "" && !exactExists ? (
          <Button title={`Crear «${typed}»`} icon="plus" variant="plain" onPress={() => openCreate(typed)} />
        ) : null}
        {typed === "" ? (
          <CreateButton title="Nuevo ejercicio" empty={exercises.length === 0} onPress={() => openCreate()} />
        ) : null}
      </ScrollView>

      <Modal
        visible={formOpen}
        transparent
        animationType="slide"
        onRequestClose={closeForm}
        onDismiss={notifyCreated}
      >
        <View style={styles.backdrop}>
          <KeyboardAvoidingView
            style={styles.avoider}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            keyboardVerticalOffset={0}
          >
            <View style={styles.sheet}>
              <Txt variant="title3">
                {editingId === null ? "Nuevo ejercicio" : "Editar ejercicio"}
              </Txt>

              <ScrollView
                style={styles.formScroll}
                contentContainerStyle={styles.formContent}
                keyboardShouldPersistTaps="handled"
              >
                <TextField
                  placeholder="Nombre"
                  value={form.name}
                  onChangeText={(name) => setForm((prev) => ({ ...prev, name }))}
                  autoCapitalize="sentences"
                  editable={!saving}
                  accessibilityLabel="Nombre del ejercicio"
                />

                {lookalikes.length > 0 ? (
                  <View style={{ gap: space.xs }}>
                    <Txt variant="footnote" tone="warning">
                      Ya tienes parecidos. Si es uno de estos, tócalo; si es otra variante, sigue.
                    </Txt>
                    <View style={styles.chipWrap}>
                      {lookalikes.map((exercise) => (
                        <Chip
                          key={exercise.id}
                          label={exercise.name}
                          selected={false}
                          disabled={saving}
                          onPress={() => {
                            closeForm();
                            onQueryChange(exercise.name);
                          }}
                        />
                      ))}
                    </View>
                  </View>
                ) : null}

                <Txt variant="footnote" tone="secondary" weight="600">
                  Unidad
                </Txt>
                <View style={styles.chipRow}>
                  {UNITS.map(([value, label]) => (
                    <Chip
                      key={value}
                      label={label}
                      selected={form.unit === value}
                      disabled={saving}
                      onPress={() => setForm((prev) => ({ ...prev, unit: value }))}
                    />
                  ))}
                </View>

                <Txt variant="footnote" tone="secondary" weight="600">
                  Lo haces casi siempre con (opcional)
                </Txt>
                <View style={styles.chipWrap}>
                  {EQUIPMENT.map(({ value, label }) => (
                    <Chip
                      key={value}
                      label={label}
                      selected={form.equipment === value}
                      disabled={saving}
                      onPress={() =>
                        setForm((prev) => ({ ...prev, equipment: prev.equipment === value ? null : value }))
                      }
                    />
                  ))}
                </View>
                {form.equipment === "dumbbells" ? (
                  <Txt variant="footnote" tone="secondary">
                    {editingId === null
                      ? "Apunta lo que pone en una; el volumen cuenta las dos."
                      : "Apunta lo que pone en una; el volumen cuenta las dos. Lo apuntado sin equipo se toma como la suma."}
                  </Txt>
                ) : null}

                <Txt variant="footnote" tone="secondary" weight="600">
                  Grupo principal
                </Txt>
                <View style={styles.chipWrap}>
                  {MUSCLE_GROUP_ORDER.map((group) => (
                    <Chip
                      key={group}
                      label={group}
                      selected={form.primary === group}
                      disabled={saving}
                      onPress={() =>
                        setForm((prev) => ({
                          ...prev,
                          primary: group,
                          secondary: prev.secondary.filter((g) => g !== group),
                        }))
                      }
                    />
                  ))}
                </View>

                <Txt variant="footnote" tone="secondary" weight="600">
                  Secundarios (opcional)
                </Txt>
                <View style={styles.chipWrap}>
                  {MUSCLE_GROUP_ORDER.filter((g) => g !== form.primary).map((group) => (
                    <Chip
                      key={group}
                      label={group}
                      selected={form.secondary.includes(group)}
                      disabled={saving}
                      onPress={() => toggleSecondary(group)}
                    />
                  ))}
                </View>

                {formError ? (
                  <Txt variant="subhead" tone="danger">
                    {formError}
                  </Txt>
                ) : null}
              </ScrollView>

              <View style={styles.actions}>
                <View style={{ flex: 1 }}>
                  <Button
                    title="Cancelar"
                    variant="tinted"
                    size="large"
                    fullWidth
                    disabled={saving}
                    onPress={closeForm}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Button
                    title={saving ? "Guardando..." : "Guardar"}
                    variant="filled"
                    size="large"
                    fullWidth
                    disabled={saving}
                    onPress={handleSave}
                  />
                </View>
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </>
  );
}
