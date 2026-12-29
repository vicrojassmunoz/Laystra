import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useRef, useState } from "react";
import { Pressable, View } from "react-native";

import { createGoal, deleteGoal, fetchGoals, updateGoal } from "../api/goals";
import { todayIsoDate } from "../api/today";
import EventScene from "../components/EventScene";
import { Medallion } from "../components/Figures";
import Ornament from "../components/Ornament";
import PickerField from "../components/PickerField";
import Button from "../components/ui/Button";
import CreateButton from "../components/ui/CreateButton";
import { Card } from "../components/ui/Card";
import OctagonMark from "../components/ui/OctagonMark";
import Screen, { ScreenError, ScreenLoading } from "../components/ui/Screen";
import TextField from "../components/ui/TextField";
import Txt from "../components/ui/Txt";
import { haptic } from "../motion/motion";
import { makeStyles, pigment, space } from "../theme/theme";
import { Goal } from "../types/goal";
import { showAlert } from "../utils/alert";
import { dateLabel, num } from "../utils/format";
import { daysLabel, daysUntil, nextEvent } from "../utils/events";
import { parseDecimalInput } from "../utils/number";

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; goals: Goal[] };

// Eventos (antes Objetivos; mismos Goal del backend): CRUD manual, mismo patrón de formulario alta/edición que
// RoutinesScreen (editingId null = alta, no-null = edición). El backend tiene
// PUT de reemplazo total, así que el toggle de "hecho" reutiliza el mismo
// updateGoal que editar texto/objetivo -- ver toggleDone.
export default function EventosScreen() {
  const styles = useStyles();
  const [state, setState] = useState<State>({ status: "loading" });
  const hasDataRef = useRef(false);

  const [text, setText] = useState("");
  const [targetValue, setTargetValue] = useState("");
  const [targetDate, setTargetDate] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // null = formulario en modo "Nuevo evento"; si tiene un id, está editando
  // ese objetivo (PUT en vez de POST al guardar), igual que en RoutinesScreen.
  const [editingId, setEditingId] = useState<number | null>(null);
  // El formulario solo se muestra al crear (botón "Nuevo evento") o al editar.
  const [creating, setCreating] = useState(false);
  const formOpen = creating || editingId !== null;

  const load = useCallback(() => {
    if (!hasDataRef.current) {
      setState({ status: "loading" });
    }

    fetchGoals()
      .then((goals) => {
        hasDataRef.current = true;
        setState({ status: "ready", goals });
      })
      .catch((error: Error) => {
        if (!hasDataRef.current) {
          setState({ status: "error", message: error.message });
        }
      });
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  function resetForm() {
    setEditingId(null);
    setCreating(false);
    setText("");
    setTargetValue("");
    setTargetDate(null);
    setFormError(null);
  }

  function startEdit(goal: Goal) {
    setEditingId(goal.id);
    setText(goal.text);
    setTargetValue(goal.target_value !== null ? String(goal.target_value) : "");
    setTargetDate(goal.target_date);
    setFormError(null);
  }

  function confirmDelete(goal: Goal) {
    showAlert("¿Borrar evento?", `Se borrará "${goal.text}" permanentemente.`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Borrar",
        style: "destructive",
        onPress: () => handleDelete(goal.id),
      },
    ]);
  }

  function handleDelete(id: number) {
    setActionError(null);
    deleteGoal(id)
      .then(() => {
        if (editingId === id) {
          resetForm();
        }
        load();
      })
      .catch((error: Error) => setActionError(error.message));
  }

  // Toggle de "hecho": reusa el mismo PUT de reemplazo total que editar
  // texto/objetivo, solo cambiando el campo done.
  function toggleDone(goal: Goal) {
    setActionError(null);
    updateGoal(goal.id, {
      text: goal.text,
      target_value: goal.target_value,
      target_date: goal.target_date,
      done: !goal.done,
    })
      .then(() => {
        if (!goal.done) {
          haptic.success();
        }
        load();
      })
      .catch((error: Error) => setActionError(error.message));
  }

  function handleSave() {
    setFormError(null);

    if (!text.trim()) {
      setFormError("Ponle un título al evento.");
      return;
    }

    let targetValueParsed: number | null = null;
    if (targetValue.trim() !== "") {
      targetValueParsed = parseDecimalInput(targetValue);
      if (targetValueParsed === null) {
        setFormError("Valor objetivo inválido.");
        return;
      }
    }

    const targetDateValue = targetDate;
    // Opcional -- solo se valida el formato si el usuario escribió algo.
    if (targetDateValue !== null && !/^\d{4}-\d{2}-\d{2}$/.test(targetDateValue)) {
      setFormError("Fecha inválida. Usa el formato AAAA-MM-DD.");
      return;
    }

    setSaving(true);
    const promise =
      editingId !== null
        ? updateGoal(editingId, {
            text: text.trim(),
            target_value: targetValueParsed,
            target_date: targetDateValue,
            done: state.status === "ready"
              ? state.goals.find((g) => g.id === editingId)?.done ?? false
              : false,
          })
        : createGoal({
            text: text.trim(),
            target_value: targetValueParsed,
            target_date: targetDateValue,
          });

    promise
      .then(() => {
        resetForm();
        load();
      })
      .catch((error: Error) => setFormError(error.message))
      .finally(() => setSaving(false));
  }

  if (state.status === "loading") {
    return <ScreenLoading />;
  }
  if (state.status === "error") {
    return <ScreenError message={state.message} onRetry={load} />;
  }

  const { goals } = state;
  // Con fecha primero (la más cercana arriba); sin fecha al final.
  const pending = goals
    .filter((g) => !g.done)
    .sort((a, b) =>
      a.target_date === b.target_date
        ? a.id - b.id
        : a.target_date === null
          ? 1
          : b.target_date === null
            ? -1
            : a.target_date.localeCompare(b.target_date)
    );
  const done = goals.filter((g) => g.done);
  const today = todayIsoDate();

  // Lo próximo lo cuenta la escena; en la lista, el resto.
  const next = nextEvent(goals, today);
  const rest = pending.filter((g) => g !== next);
  const daysOf = (goal: Goal) => (goal.target_date ? daysUntil(goal.target_date, today) : null);
  const detailOf = (goal: Goal) =>
    [
      goal.target_date ? dateLabel(goal.target_date) : null,
      goal.target_value !== null ? `objetivo ${num(goal.target_value)}` : null,
    ]
      .filter(Boolean)
      .join(", ");

  // Casilla para cumplirlo (o deshacerlo) y, al tocar el resto de la fila, editarlo.
  function renderGoal(goal: Goal, ink?: string) {
    const days = daysOf(goal);
    const detail = detailOf(goal);
    const color = ink ? { color: ink } : undefined;
    return (
      <View key={goal.id} style={styles.goalRow}>
        <Pressable
          onPress={() => toggleDone(goal)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: goal.done }}
          accessibilityLabel={`${goal.text}, cumplido`}
          style={styles.toggle}
        >
          <OctagonMark filled={goal.done} size={32} color={ink} />
        </Pressable>
        <Pressable
          onPress={() => startEdit(goal)}
          accessibilityRole="button"
          accessibilityHint="Editar el evento"
          style={({ pressed }) => [styles.goal, pressed && styles.pressed]}
        >
          <View style={styles.goalText}>
            <Txt weight="700" style={color}>
              {goal.text}
            </Txt>
            {detail ? (
              <Txt variant="footnote" tone="secondary" numeric style={color}>
                {detail}
              </Txt>
            ) : null}
          </View>
          {days !== null && !goal.done ? (
            <Txt variant="title3" numeric style={color}>
              {daysLabel(days)}
            </Txt>
          ) : null}
        </Pressable>
      </View>
    );
  }

  return (
    <Screen contentStyle={formOpen ? undefined : styles.content}>
      {formOpen ? (
        <Card rule={false}>
          <Txt variant="title3">{editingId !== null ? "Editar evento" : "Nuevo evento"}</Txt>
          <TextField
            placeholder="Título del evento"
            value={text}
            onChangeText={setText}
            accessibilityLabel="Título del evento"
          />
          <TextField
            placeholder="Valor objetivo (opcional)"
            keyboardType="decimal-pad"
            value={targetValue}
            onChangeText={setTargetValue}
            accessibilityLabel="Valor objetivo"
          />
          <PickerField mode="date" label="Fecha" value={targetDate} onChange={setTargetDate} />

          {formError ? (
            <Txt variant="subhead" tone="danger">
              {formError}
            </Txt>
          ) : null}

          <Button
            title={saving ? "Guardando..." : editingId !== null ? "Guardar cambios" : "Guardar evento"}
            variant="filled"
            size="large"
            fullWidth
            onPress={handleSave}
            disabled={saving}
          />
          <Button
            title={editingId !== null ? "Cancelar edición" : "Cancelar"}
            variant="plain"
            fullWidth
            onPress={resetForm}
            disabled={saving}
          />
          {editingId !== null ? (
            <Button
              title="Borrar evento"
              variant="destructive"
              fullWidth
              disabled={saving}
              onPress={() => {
                const goal = goals.find((g) => g.id === editingId);
                if (goal) confirmDelete(goal);
              }}
            />
          ) : null}
        </Card>
      ) : null}

      {actionError ? (
        <Txt variant="subhead" tone="danger">
          {actionError}
        </Txt>
      ) : null}

      {/* Con el formulario abierto no se enseña la lista: se edita sin buscarlo. */}
      {!formOpen ? (
        <EventScene>
          {next ? (
            <>
              <View accessible>
                <Txt variant="subhead" style={styles.ivory}>
                  Lo próximo
                </Txt>
                <Txt variant="largeTitle" numeric maxFontSizeMultiplier={1.3} style={styles.gold}>
                  {daysLabel(daysOf(next) ?? 0)}
                </Txt>
                <Txt weight="700" style={styles.ivory}>
                  {next.text}
                </Txt>
                <Txt variant="subhead" numeric style={styles.ivory}>
                  {detailOf(next)}
                </Txt>
              </View>
              <View style={styles.sceneActions}>
                <Button title="Cumplido" size="compact" color={pigment.ivory} onPress={() => toggleDone(next)} />
                <Button title="Editar" variant="plain" size="compact" color={pigment.ivory} onPress={() => startEdit(next)} />
              </View>
            </>
          ) : (
            <>
              <Txt variant="title2" style={styles.gold}>
                Nada a la vista
              </Txt>
              <Txt variant="subhead" style={styles.ivory}>
                Una carrera, un viaje, un peso para una fecha.
              </Txt>
            </>
          )}
        </EventScene>
      ) : null}

      {!formOpen && rest.length > 0 ? (
        <View style={styles.list}>
          <Txt variant="title2" accessibilityRole="header">
            Pendientes
          </Txt>
          {rest.map((goal) => renderGoal(goal))}
        </View>
      ) : null}

      {!formOpen ? (
        <CreateButton title="Nuevo evento" empty={pending.length === 0} onPress={() => setCreating(true)} />
      ) : null}

      {!formOpen && done.length > 0 ? (
        <View>
          <View style={styles.done}>
            <View style={styles.doneHead}>
              {/* Nike, la victoria: guarda lo cumplido, como los récords en Análisis. */}
              <Medallion figure="nike" size={72} onInk />
              <Txt variant="title2" accessibilityRole="header" style={styles.ink}>
                {done.length === 1 ? "Cumplido" : "Cumplidos"}
              </Txt>
            </View>
            {done.map((goal) => renderGoal(goal, pigment.ink))}
          </View>
          <Ornament kind="rays" />
        </View>
      ) : null}
    </Screen>
  );
}

const useStyles = makeStyles(() => ({
  // La escena toca la cabecera.
  content: { paddingTop: 0, gap: space.block },
  ivory: { color: pigment.ivory },
  gold: { color: pigment.gold },
  ink: { color: pigment.ink },
  sceneActions: { flexDirection: "row", alignItems: "center", gap: space.lg, marginTop: space.sm },
  list: { gap: space.md },
  goalRow: { flexDirection: "row", alignItems: "center", gap: space.md },
  goal: { flex: 1, minHeight: 50, flexDirection: "row", alignItems: "center", gap: space.md },
  goalText: { flex: 1, gap: 1 },
  pressed: { opacity: 0.6 },
  done: {
    marginHorizontal: -space.xxl,
    paddingHorizontal: space.xxl,
    paddingVertical: space.xxl,
    gap: space.md,
    backgroundColor: pigment.gold,
  },
  doneHead: { flexDirection: "row", alignItems: "center", gap: space.lg },
  toggle: { width: 44, height: 44, alignItems: "center", justifyContent: "center", marginLeft: -space.sm },
}));
