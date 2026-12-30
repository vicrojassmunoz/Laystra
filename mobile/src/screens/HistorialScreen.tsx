import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { fetchBodyMetrics } from "../api/bodyMetrics";
import { fetchGyms } from "../api/gyms";
import { fetchExercises } from "../api/exercises";
import { fetchRoutines } from "../api/routines";
import { dateLabel, dayLabel, formatVolume } from "../utils/format";
import { formatDuration } from "../utils/duration";
import { deleteWorkout, exportWorkoutsCsv, fetchWorkouts, updateWorkout } from "../api/workouts";
import ExercisePickerList from "../components/ExercisePickerList";
import PickerOption from "../components/ui/PickerOption";
import Sheet, { SheetActions } from "../components/ui/Sheet";
import ExerciseBands from "../components/ExerciseBands";
import GymChips from "../components/GymChips";
import MonthCalendar from "../components/MonthCalendar";
import SupersetBlock from "../components/SupersetBlock";
import SupersetForm from "../components/SupersetForm";
import { Scene, sceneGround } from "../components/Figures";
import Ornament from "../components/Ornament";
import SetRow from "../components/SetRow";
import Button from "../components/ui/Button";
import FadeInView from "../components/ui/FadeInView";
import { Card } from "../components/ui/Card";
import { ScreenError, ScreenLoading } from "../components/ui/Screen";
import TextField from "../components/ui/TextField";
import Txt from "../components/ui/Txt";
import EquipmentLine from "../components/EquipmentLine";
import ExerciseMenu from "../components/ExerciseMenu";
import { BodyMetric } from "../types/bodyMetric";
import { Exercise } from "../types/exercise";
import { Gym } from "../types/gym";
import { Routine } from "../types/routine";
import { Workout, WorkoutSetCreate } from "../types/workout";
import { parseDecimalInput } from "../utils/number";
import { workoutLabel } from "../utils/workoutName";
import { secondaryHint } from "../utils/exercisePicker";
import { Setup, loadOf, setupFields, usualSetup } from "../utils/setup";
import { groupBySuperset, linkSuperset, validSupersetGroups } from "../utils/superset";
import {
  EditExerciseGroup,
  EditSetDraft,
  bodyWeightOn,
  buildEditGroups,
  withSetup,
} from "../utils/editGroups";
import { useOfflineStatus } from "../offline/status";
import { showAlert } from "../utils/alert";
import { shareCsv } from "../utils/shareCsv";
import {
  summarizeByExercise,
  weightRecords,
  workoutStats,
} from "../utils/workoutSummary";
import { dropSets, inheritedDrops, newDrop } from "../utils/drops";
import { planFields } from "../utils/plan";
import { lastWorkingExtra, lastWorkingWeight, setLabels, setMarks } from "../utils/warmup";
import { makeStyles, pigment, space } from "../theme/theme";

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | {
      status: "ready";
      workouts: Workout[];
      exercises: Exercise[];
      routines: Routine[];
      bodyMetrics: BodyMetric[];
      gyms: Gym[];
    };

export default function HistorialScreen() {
  const styles = useStyles();
  const [state, setState] = useState<State>({ status: "loading" });
  const hasDataRef = useRef(false);

  // Solo una tarjeta puede estar en modo edición a la vez -- null significa que
  // todas las tarjetas están en modo lectura.
  const [editingWorkoutId, setEditingWorkoutId] = useState<number | null>(null);
  const [editRows, setEditRows] = useState<EditExerciseGroup[]>([]);
  const [editError, setEditError] = useState<string | null>(null);
  // Sensaciones del entreno en edición (ROADMAP #6). Un PUT sin `notes` las borra,
  // así que se reenvían siempre, también cuando no se tocan.
  const [editNotes, setEditNotes] = useState("");
  const [editGymId, setEditGymId] = useState<number | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  // Error de borrado, separado de editError porque no está atado al formulario
  // de edición (puede pasar sobre cualquier tarjeta, esté o no en modo edición).
  const [actionError, setActionError] = useState<string | null>(null);
  // Evita doble-tap mientras la petición de borrado está en curso.
  const [deletingWorkoutId, setDeletingWorkoutId] = useState<number | null>(null);
  const [addExercisePickerVisible, setAddExercisePickerVisible] = useState(false);
  const [addExerciseQuery, setAddExerciseQuery] = useState("");
  const [exporting, setExporting] = useState(false);
  // Día abierto en el calendario; null = el último con entreno.
  const [chosenDate, setChosenDate] = useState<string | null>(null);

  // Contador compartido para ids de fila de serie en el formulario de edición,
  // igual que nextSetIdRef en TodayScreen -- da a cada fila una key estable.
  const nextEditIdRef = useRef(1);
  function nextEditId(): number {
    return nextEditIdRef.current++;
  }

  const load = useCallback(() => {
    if (!hasDataRef.current) {
      setState({ status: "loading" });
    }

    Promise.all([
      fetchWorkouts(),
      fetchExercises(),
      fetchRoutines(),
      // Solo para rellenar el peso de las series PC: sin él, Historial carga igual.
      fetchBodyMetrics().catch(() => []),
      fetchGyms().catch(() => []),
    ])
      .then(([workouts, exercises, routines, bodyMetrics, gyms]) => {
        hasDataRef.current = true;
        setState({ status: "ready", workouts, exercises, routines, bodyMetrics, gyms });
        // Una recarga exitosa deja la pantalla al día con el backend -- si había
        // un actionError de un borrado fallido anterior, ya no aplica.
        setActionError(null);
      })
      .catch((error: Error) => {
        if (!hasDataRef.current) {
          setState({ status: "error", message: error.message });
        }
      });
  }, []);

  // Corre cada vez que la pestaña "Historial" gana foco (no solo al montar),
  // para reflejar entrenos guardados desde la pestaña "Hoy".
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  // Recarga cuando la cola sin conexión sube algo con la pantalla abierta.
  const { synced } = useOfflineStatus();
  useEffect(() => {
    if (synced > 0) {
      load();
    }
  }, [synced, load]);

  function startEdit(workout: Workout) {
    const exerciseById =
      state.status === "ready"
        ? new Map(state.exercises.map((exercise) => [exercise.id, exercise]))
        : new Map<number, Exercise>();
    setEditingWorkoutId(workout.id);
    setEditRows(buildEditGroups(workout.sets, nextEditId, exerciseById));
    setEditNotes(workout.notes ?? "");
    setEditGymId(workout.gym_id ?? null);
    setEditError(null);
    setAddExercisePickerVisible(false);
  }

  function cancelEdit() {
    setEditingWorkoutId(null);
    setEditRows([]);
    setEditNotes("");
    setEditError(null);
    setAddExercisePickerVisible(false);
  }

  function appendCreatedExercise(exercise: Exercise) {
    setState((prev) => {
      if (prev.status !== "ready") {
        return prev;
      }
      if (prev.exercises.some((e) => e.id === exercise.id)) {
        return prev;
      }
      return { ...prev, exercises: [...prev.exercises, exercise] };
    });
  }

  function replaceUpdatedExercise(exercise: Exercise) {
    setState((prev) =>
      prev.status === "ready"
        ? {
            ...prev,
            exercises: prev.exercises.map((item) =>
              item.id === exercise.id ? exercise : item
            ),
          }
        : prev
    );

    fetchWorkouts()
      .then((workouts) => {
        setState((prev) =>
          prev.status === "ready" ? { ...prev, workouts } : prev
        );
      })
      .catch((error: Error) => {
        setActionError(error.message);
      });
  }

  function addExerciseToEdit(exercise: Exercise) {
    appendCreatedExercise(exercise);
    const editing =
      state.status === "ready" ? state.workouts.find((w) => w.id === editingWorkoutId) : undefined;
    // Como la última vez en ese espacio; se cambia en su hoja.
    const setup =
      state.status === "ready"
        ? usualSetup(exercise, state.workouts, editGymId)
        : { unit: exercise.unit, equipment: exercise.equipment ?? null };
    const bodyKg =
      setup.unit === "bw" && editing && state.status === "ready"
        ? bodyWeightOn(state.bodyMetrics, editing.date)
        : null;
    const bodyWeight = bodyKg != null ? String(bodyKg) : "";
    setEditRows((prev) => [
      ...prev,
      {
        exerciseId: exercise.id,
        supersetGroup: null,
        ...setup,
        sets: [{ id: nextEditId(), weight: bodyWeight, reps: "" }],
      },
    ]);
    setAddExercisePickerVisible(false);
    setAddExerciseQuery("");
  }

  async function handleExportCsv() {
    setExporting(true);
    setActionError(null);
    try {
      await shareCsv(await exportWorkoutsCsv(), "laystra-workouts.csv", "Exportar entrenos");
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "No se pudo exportar el CSV.");
    } finally {
      setExporting(false);
    }
  }

  function confirmDelete(workout: Workout, title: string) {
    showAlert(
      "¿Borrar entreno?",
      `Se borrará el entreno de "${title}" del ${dateLabel(workout.date)} permanentemente.`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Borrar",
          style: "destructive",
          onPress: () => handleDelete(workout.id),
        },
      ]
    );
  }

  function handleDelete(id: number) {
    setActionError(null);
    setDeletingWorkoutId(id);
    deleteWorkout(id)
      .then(() => {
        if (editingWorkoutId === id) {
          cancelEdit();
        }
        load();
      })
      .catch((error: Error) => {
        setActionError(error.message);
        // Si el borrado falló porque el workout ya no existe (p.ej. 404, borrado
        // desde otro sitio), la tarjeta se queda "fantasma" en pantalla y cada
        // reintento repite el mismo error hasta cambiar de pestaña -- se recarga
        // la lista para reconciliar la UI con el estado real del backend.
        load();
      })
      .finally(() => {
        setDeletingWorkoutId(null);
      });
  }

  function updateEditSet(groupIndex: number, setIndex: number, patch: Partial<EditSetDraft>) {
    setEditRows((prev) =>
      prev.map((group, i) =>
        i === groupIndex
          ? {
              ...group,
              sets: group.sets.map((s, j) => (j === setIndex ? { ...s, ...patch } : s)),
            }
          : group
      )
    );
  }

  function addEditSet(groupIndex: number) {
    setEditRows((prev) =>
      prev.map((group, i) => {
        if (i !== groupIndex) {
          return group;
        }
        // La fila nueva hereda el peso de la última serie existente, igual que
        // en TodayScreen -- el mismo ejercicio suele pesar lo mismo en todas
        // sus series.
        const lastWeight = lastWorkingWeight(group.sets);
        // Lo que se buscaba aquel día no pasa a una serie nueva.
        const { drops } = inheritedDrops(group.sets, nextEditId);
        const extra = lastWorkingExtra(group.sets);
        return {
          ...group,
          sets: [
            ...group.sets,
            { id: nextEditId(), weight: lastWeight, reps: "", ...(extra ? { extra } : {}), ...(drops ? { drops: drops.map(({ target: _, ...d }) => d) } : {}) },
          ],
        };
      })
    );
  }

  function changeEditSetup(groupIndex: number, setup: Setup, bodyKg: number | null) {
    setEditRows((prev) =>
      prev.map((group, i) => (i === groupIndex ? withSetup(group, setup, bodyKg) : group))
    );
  }

  function removeEditSet(groupIndex: number, setIndex: number) {
    setEditRows((prev) =>
      prev.map((group, i) =>
        i === groupIndex ? { ...group, sets: group.sets.filter((_, j) => j !== setIndex) } : group
      )
    );
  }

  // Variantes de addEditSet/removeEditSet para un bloque de super-serie:
  // añaden/quitan la misma "ronda" (posición de serie) en todos los grupos
  // del bloque a la vez -- groupIndices son las posiciones dentro de
  // editRows de los miembros de ese bloque. Mismo patrón que
  // addRoundToGroup/removeRoundFromGroup en TodayScreen.
  function addEditRoundToGroup(groupIndices: number[]) {
    for (const index of groupIndices) {
      addEditSet(index);
    }
  }

  function removeEditRoundFromGroup(groupIndices: number[], roundIndex: number) {
    setEditRows((prev) =>
      prev.map((group, i) =>
        groupIndices.includes(i)
          ? { ...group, sets: group.sets.filter((_, j) => j !== roundIndex) }
          : group
      )
    );
  }

  // Para agrupar lo que se apuntó suelto (igual que en Sesión).
  function editSuperset(groupIndex: number, nameOf: (id: number) => string) {
    const own = editRows[groupIndex].exerciseId;
    const options = editRows.flatMap((group, index) =>
      group.supersetGroup == null && group.exerciseId !== own ? [{ index, name: nameOf(group.exerciseId) }] : []
    );
    if (options.length === 0) return undefined;
    return {
      form: (close: () => void) => (
        <SupersetForm
          options={options}
          onCancel={close}
          onDone={(others) =>
            setEditRows((prev) =>
              linkSuperset(
                prev,
                [groupIndex, ...others],
                (group) => group.supersetGroup,
                (group, supersetGroup) => ({ ...group, supersetGroup }),
                // Lo hecho ya está hecho: aquí no se añaden rondas vacías.
                () => [],
                (group) => group,
                () => null
              )
            )
          }
        />
      ),
    };
  }

  function separateEditSuperset(groupId: number) {
    setEditRows((prev) =>
      prev.map((group) => (group.supersetGroup === groupId ? { ...group, supersetGroup: null } : group))
    );
  }

  function handleSaveEdit(workout: Workout, exerciseById: Map<number, Exercise>) {
    setEditError(null);

    // Red de seguridad: un bloque puede llegar aquí ya con miembros de
    // distinta longitud (así se guardó el workout originalmente), y "Quitar
    // ronda" (que opera sobre todos los miembros del bloque a la vez) puede
    // dejar a uno con 0 series. Cualquier superset_group que en este momento
    // cubra menos de 2 exercise_id distintos se anula a null en vez de dejar
    // que el backend lo rechace con un 400 -- mismo patrón que en
    // TodayScreen.handleSave.
    const validGroups = validSupersetGroups(
      editRows.map((group) => ({
        exerciseId: group.exerciseId,
        group: group.supersetGroup,
        hasSets: group.sets.length > 0,
      }))
    );

    const sets: WorkoutSetCreate[] = [];
    let order = 0;

    for (const group of editRows) {
      // Un ejercicio puede quedarse sin series si se quitan todas -- se ignora
      // en vez de bloquear el guardado, igual que en TodayScreen.
      if (group.sets.length === 0) {
        continue;
      }

      const exerciseName = exerciseById.get(group.exerciseId)?.name ?? `Ejercicio #${group.exerciseId}`;

      for (let i = 0; i < group.sets.length; i++) {
        const draft = group.sets[i];
        const bodyKg = parseDecimalInput(draft.weight); // en peso corporal, el de aquel día
        const weight = loadOf(draft, group.unit, bodyKg) ?? (group.unit === "bw" ? 0 : null);
        const reps = Number(draft.reps);

        if (weight === null) {
          setEditError(`Peso inválido en "${exerciseName}", ${setLabels(group.sets)[i]}.`);
          return;
        }

        if (draft.reps.trim() === "" || !Number.isInteger(reps) || reps < 0) {
          setEditError(`Reps inválidas en "${exerciseName}", ${setLabels(group.sets)[i]}.`);
          return;
        }

        const supersetGroup = group.supersetGroup;

        const main: WorkoutSetCreate = {
          exercise_id: group.exerciseId,
          weight,
          reps,
          order: order++,
          ...setupFields(draft, group),
          rest_seconds: draft.restSeconds ?? null,
          effort: draft.warmup ? null : (draft.effort ?? null),
          ...planFields(draft, group.unit),
          is_warmup: draft.warmup ?? false,
          superset_group:
            supersetGroup != null && validGroups.has(supersetGroup) ? supersetGroup : null,
        };
        // En PC, la bajada lleva el mismo peso corporal que su serie.
        const drops = dropSets(draft, main, bodyKg);
        if (drops === null) {
          setEditError(`Bajada inválida en "${exerciseName}", ${setLabels(group.sets)[i]}.`);
          return;
        }
        sets.push(main, ...drops);
        order += drops.length;
      }
    }

    if (sets.length === 0) {
      setEditError("El entreno debe tener al menos una serie.");
      return;
    }

    setEditSaving(true);
    const trimmedNotes = editNotes.trim();
    updateWorkout(workout.id, {
      date: workout.date,
      routine_id: workout.routine_id,
      notes: trimmedNotes === "" ? null : trimmedNotes,
      // PUT = reemplazo total: sin reenviarla, la duración guardada se borraría.
      duration_seconds: workout.duration_seconds ?? null,
      gym_id: editGymId,
      sets,
    })
      .then(() => {
        setEditingWorkoutId(null);
        setEditRows([]);
        load();
      })
      .catch((error: Error) => {
        setEditError(error.message);
      })
      .finally(() => {
        setEditSaving(false);
      });
  }

  if (state.status === "loading") {
    return <ScreenLoading />;
  }

  if (state.status === "error") {
    return <ScreenError message={state.message} onRetry={load} />;
  }

  const { workouts, exercises, routines, gyms } = state;
  const exerciseById = new Map(exercises.map((e) => [e.id, e]));

  // Un mes cada vez, solo los que tienen entrenos (ya vienen de más nuevo a más viejo).
  // Todo sale de la fecha elegida: si su entreno se borra, se abre el último de ese mes.
  const months = [...new Set(workouts.map((w) => w.date.slice(0, 7)))];
  const chosenMonth = chosenDate?.slice(0, 7);
  const month = chosenMonth && months.includes(chosenMonth) ? chosenMonth : months[0];
  const monthIndex = months.indexOf(month);
  const ofMonth = workouts.filter((w) => w.date.startsWith(month));
  const openDate = ofMonth.some((w) => w.date === chosenDate) ? chosenDate : ofMonth[0]?.date;
  const monthVolumeKg = ofMonth.reduce((sum, w) => sum + workoutStats(w).volumeKg, 0);
  const labelOf = (workout: Workout) => workoutLabel(workout, routines, exerciseById);
  const lastOf = (key: string | undefined) => workouts.find((w) => key && w.date.startsWith(key))?.date;
  const goTo = (key: string | undefined) => (key ? () => setChosenDate(lastOf(key) ?? null) : undefined);

  const busy = editingWorkoutId !== null || deletingWorkoutId !== null;

  return (
    <SafeAreaView style={styles.container} edges={["bottom"]}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={0}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {workouts.length === 0 ? (
            <Card rule={false} style={styles.empty}>
              <Txt variant="title3">Aún no hay entrenos</Txt>
              <Txt variant="subhead" tone="secondary">
                Cuando guardes tu primera sesión aparecerá aquí, agrupada por mes.
              </Txt>
            </Card>
          ) : (
            <MonthCalendar
              month={month}
              summary={`${ofMonth.length} ${ofMonth.length === 1 ? "entreno" : "entrenos"}, ${formatVolume(monthVolumeKg)}`}
              days={ofMonth.map((w) => {
                const { title, figure } = labelOf(w);
                return { date: w.date, name: title, figure };
              })}
              selected={openDate ?? null}
              disabled={busy}
              onSelect={setChosenDate}
              onOlder={goTo(months[monthIndex + 1])}
              onNewer={goTo(months[monthIndex - 1])}
            />
          )}

          {actionError ? (
            <Txt variant="subhead" tone="danger">
              {actionError}
            </Txt>
          ) : null}

          {ofMonth
            .filter((workout) => workout.date === openDate)
            .map((workout) => {
                const { title, free, figure } = labelOf(workout);
                const isEditing = editingWorkoutId === workout.id;
                const stats = workoutStats(workout);
                const ground = sceneGround(figure);
                const text = ground === pigment.gold ? pigment.ink : pigment.ivory;

                if (isEditing) {
                  // Edición: una tarjeta por ejercicio / super-serie (mismo formato
                  // que Sesión), sin tarjetas anidadas dentro de la del entreno.
                  return (
                    <View key={workout.id} style={styles.editBlock}>
                      <View style={styles.editHeader}>
                        <Txt variant="title2" style={{ flex: 1 }}>
                          {title}
                        </Txt>
                        <Txt variant="subhead" tone="secondary" numeric>
                          {dayLabel(workout.date)}
                        </Txt>
                      </View>
                      <GymChips gyms={gyms} value={editGymId} onChange={setEditGymId} disabled={editSaving} />

                      {groupBySuperset(
                        editRows.map((group, index) => ({ group, index })),
                        (entry) => entry.group.supersetGroup
                      ).map((entry) => {
                        if (entry.type === "single") {
                          const { group, index: groupIndex } = entry.item;
                          const exercise = exerciseById.get(group.exerciseId);
                          const name = exercise?.name ?? `Ejercicio #${group.exerciseId}`;
                          return (
                            // buildEditGroups agrupa por tramos contiguos del mismo
                            // ejercicio -- un entreno con el mismo ejercicio en dos
                            // tramos separados (ej. superserie A-B-A) genera dos
                            // grupos con el mismo exerciseId, así que hace falta
                            // combinarlo con el índice del tramo para que la key
                            // sea única.
                            <Card key={`${group.exerciseId}-${groupIndex}`}>
                              <View style={styles.exerciseHeader}>
                                <View style={{ flex: 1 }}>
                                  <Txt variant="title3">{name}</Txt>
                                  <EquipmentLine unit={group.unit} equipment={group.equipment} />
                                </View>
                                <ExerciseMenu
                                  name={name}
                                  unit={group.unit}
                                  equipment={group.equipment}
                                  onChangeSetup={(setup) =>
                                    changeEditSetup(groupIndex, setup, bodyWeightOn(state.bodyMetrics, workout.date))
                                  }
                                  superset={editSuperset(
                                    groupIndex,
                                    (id) => exerciseById.get(id)?.name ?? `Ejercicio #${id}`
                                  )}
                                  disabled={editSaving}
                                />
                              </View>

                              {group.sets.map((setDraft, setIndex) => (
                                <SetRow
                                  key={setDraft.id}
                                  label={setLabels(group.sets)[setIndex]}
                                  mark={setMarks(group.sets)[setIndex]}
                                  warmup={setDraft.warmup}
                                  onToggleWarmup={() =>
                                    updateEditSet(groupIndex, setIndex, { warmup: !setDraft.warmup })
                                  }
                                  unit={group.unit}
                                  equipment={group.equipment}
                                  weight={setDraft.weight}
                                  extra={setDraft.extra}
                                  reps={setDraft.reps}
                                  bodyWeightKg={parseDecimalInput(setDraft.weight)}
                                  editable={!editSaving}
                                  onChangeWeight={(text) =>
                                    updateEditSet(groupIndex, setIndex, { weight: text })
                                  }
                                  onChangeExtra={(extra) => updateEditSet(groupIndex, setIndex, { extra })}
                                  onChangeReps={(text) =>
                                    updateEditSet(groupIndex, setIndex, { reps: text })
                                  }
                                  onRemove={() => removeEditSet(groupIndex, setIndex)}
                                  restSeconds={setDraft.restSeconds}
                                  showEmptyRest
                                  onChangeRest={(restSeconds) =>
                                    updateEditSet(groupIndex, setIndex, { restSeconds })
                                  }
                                  effort={setDraft.effort}
                                  showEmptyEffort
                                  onChangeEffort={(effort) => updateEditSet(groupIndex, setIndex, { effort })}
                                  drops={setDraft.drops}
                                  onChangeDrops={(drops) => updateEditSet(groupIndex, setIndex, { drops })}
                                  newDrop={() => newDrop(group.sets, setIndex, nextEditId, false)}
                                />
                              ))}

                              <Button
                                title="Añadir serie"
                                icon="plus"
                                variant="tinted"
                                fullWidth
                                disabled={editSaving}
                                onPress={() => addEditSet(groupIndex)}
                              />
                            </Card>
                          );
                        }

                        const indices = entry.items.map((it) => it.index);
                        const members = entry.items.map((it) => {
                          const exercise = exerciseById.get(it.group.exerciseId);
                          return {
                            key: `${it.group.exerciseId}-${it.index}`,
                            exerciseId: it.group.exerciseId,
                            name: exercise?.name ?? `Ejercicio #${it.group.exerciseId}`,
                            unit: it.group.unit,
                            equipment: it.group.equipment,
                            sets: it.group.sets,
                          };
                        });

                        return (
                          <SupersetBlock
                            key={`group-${entry.groupId}`}
                            showEmptyRest
                            nextId={nextEditId}
                            editEverySet
                            members={members}
                            disabled={editSaving}
                            bodyKgOf={(set) => parseDecimalInput(set.weight)}
                            onChangeSetup={(memberIndex, setup) =>
                              changeEditSetup(indices[memberIndex], setup, bodyWeightOn(state.bodyMetrics, workout.date))
                            }
                            onChangeSet={(memberIndex, roundIndex, patch) =>
                              updateEditSet(indices[memberIndex], roundIndex, patch)
                            }
                            onSeparate={() => separateEditSuperset(entry.groupId)}
                            onAddRound={() => addEditRoundToGroup(indices)}
                            onRemoveRound={(roundIndex) =>
                              removeEditRoundFromGroup(indices, roundIndex)
                            }
                          />
                        );
                      })}

                      <Card>
                        <Txt variant="title3">Sensaciones</Txt>
                        <TextField
                          multiline
                          placeholder="¿Cómo te sentiste? (opcional)"
                          value={editNotes}
                          editable={!editSaving}
                          maxLength={2000}
                          onChangeText={setEditNotes}
                        />
                      </Card>

                      {editError ? (
                        <Txt variant="subhead" tone="danger" style={{ textAlign: "center" }}>
                          {editError}
                        </Txt>
                      ) : null}

                      <Button
                        title="Añadir ejercicio"
                        icon="plus"
                        variant="tinted"
                        fullWidth
                        disabled={editSaving}
                        onPress={() => {
                          setAddExerciseQuery("");
                          setAddExercisePickerVisible(true);
                        }}
                      />

                      <View style={styles.editActions}>
                        <View style={{ flex: 1 }}>
                          <Button
                            title="Cancelar"
                            variant="tinted"
                            size="large"
                            fullWidth
                            disabled={editSaving}
                            onPress={cancelEdit}
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Button
                            title={editSaving ? "Guardando..." : "Guardar"}
                            variant="filled"
                            size="large"
                            fullWidth
                            disabled={editSaving}
                            onPress={() => handleSaveEdit(workout, exerciseById)}
                          />
                        </View>
                      </View>
                    </View>
                  );
                }

                return (
                  <FadeInView key={workout.id} style={styles.workout}>
                    <Ornament kind="meander" />
                    <View style={[styles.title, { backgroundColor: ground }]} accessible>
                      <Txt variant="title1" style={{ color: text }}>
                        {title}
                      </Txt>
                      {free ? (
                        <Txt variant="subhead" weight="700" style={{ color: text }}>
                          {free}
                        </Txt>
                      ) : null}
                      <Txt variant="subhead" numeric style={{ color: text }}>
                        {[
                          dayLabel(workout.date),
                          gyms.find((g) => g.id === workout.gym_id)?.name,
                          formatDuration(workout.duration_seconds),
                          `${stats.sets} ${stats.sets === 1 ? "serie" : "series"}`,
                          formatVolume(stats.volumeKg),
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </Txt>
                    </View>
                    <View style={styles.scene}>
                      <Scene figure={figure} framed={false} />
                    </View>
                    <Ornament kind="meander" />
                    <ExerciseBands
                      exercises={summarizeByExercise(workout.sets, exerciseById)}
                      records={weightRecords(workout, workouts, exerciseById)}
                    />

                    {workout.notes ? <Txt style={styles.notes}>{workout.notes}</Txt> : null}


                        <View style={styles.actions}>
                          <Button
                            title="Editar"
                            variant="tinted"
                            size="compact"
                            disabled={busy}
                            onPress={() => startEdit(workout)}
                          />
                          <Button
                            title={deletingWorkoutId === workout.id ? "Borrando..." : "Borrar"}
                            variant="plainDestructive"
                            size="compact"
                            disabled={busy}
                            onPress={() => confirmDelete(workout, title)}
                          />
                        </View>
                  </FadeInView>
                );
            })}

          {workouts.length > 0 ? (
            <Button
              title={exporting ? "Exportando..." : "Exportar CSV"}
              variant="plain"
              disabled={exporting}
              onPress={handleExportCsv}
            />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <Sheet
        visible={addExercisePickerVisible}
        title="Añadir ejercicio"
        onClose={() => setAddExercisePickerVisible(false)}
      >
        {state.status === "ready" && (
          <ExercisePickerList
            exercises={state.exercises}
            query={addExerciseQuery}
            onQueryChange={setAddExerciseQuery}
            onCreated={appendCreatedExercise}
            onUpdated={replaceUpdatedExercise}
            renderItem={(exercise) => (
              <PickerOption
                title={exercise.name}
                hint={secondaryHint(exercise)}
                onPress={() => addExerciseToEdit(exercise)}
              />
            )}
          />
        )}
        <SheetActions onCancel={() => setAddExercisePickerVisible(false)} />
      </Sheet>
    </SafeAreaView>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  // Pegado al calendario: el entreno es el cuerpo de la vasija.
  workout: { marginTop: -space.xxxl },
  title: { marginHorizontal: -space.xxl, paddingHorizontal: space.xxl, paddingTop: space.lg, paddingBottom: space.sm },
  scene: { marginHorizontal: -space.xxl },
  notes: { marginTop: space.xl },
  empty: { paddingTop: space.lg },
  actions: { marginTop: space.xl, flexDirection: "row", justifyContent: "flex-end", gap: space.lg },
  editBlock: { gap: space.md },
  exerciseHeader: { flexDirection: "row", alignItems: "center", gap: space.md },
  editHeader: { flexDirection: "row", alignItems: "baseline", gap: space.sm },
  editActions: { flexDirection: "row", gap: space.md },
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    paddingHorizontal: space.xxl,
    paddingBottom: space.xxxl * 2,
    gap: space.xxxl,
  },
}));
