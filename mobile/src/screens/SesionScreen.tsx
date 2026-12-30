import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { fetchBodyMetrics } from "../api/bodyMetrics";
import { fetchGyms } from "../api/gyms";
import { fetchExercises } from "../api/exercises";
import { fetchProgressMany } from "../api/progress";
import { createRoutine, fetchRoutines } from "../api/routines";
import { createWorkout, fetchWorkouts, newClientId } from "../api/workouts";
import OfflineBanner from "../components/OfflineBanner";
import { fetchToday, TodayExercise, TodayResponse } from "../api/today";
import GymChips from "../components/GymChips";
import ExercisePickerList from "../components/ExercisePickerList";
import PickerOption from "../components/ui/PickerOption";
import Sheet, { SheetActions } from "../components/ui/Sheet";
import SetRow from "../components/SetRow";
import Button from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import Icon from "../components/ui/Icon";
import { ScreenError, ScreenLoading } from "../components/ui/Screen";
import TextField from "../components/ui/TextField";
import Txt from "../components/ui/Txt";
import SessionBar from "../components/SessionBar";
import SupersetBlock, { SetDraft } from "../components/SupersetBlock";
import EquipmentLine from "../components/EquipmentLine";
import ExerciseMenu, { ExercisePlan, ExerciseSuperset } from "../components/ExerciseMenu";
import PlanForm from "../components/PlanForm";
import SupersetForm from "../components/SupersetForm";
import { ExerciseDraft, FormTarget, useSession } from "../session/SessionContext";
import { findNextSet } from "../liveActivity/content";
import { haptic } from "../motion/motion";
import { SCRIM, TOUCH, makeStyles, sheetSurface, space, useTheme } from "../theme/theme";
import { Exercise } from "../types/exercise";
import { Routine, RoutineExerciseCreate } from "../types/routine";
import { Gym } from "../types/gym";
import { Workout, WorkoutSetCreate } from "../types/workout";
import { applySetPatch } from "../utils/autofill";
import { keepsStartDay, sessionEnd } from "../utils/sessionDay";
import { relatedAreas } from "../utils/injuryMap";
import { Plan, applyPlan, clearPlan, planDraft, planFields, planOf, planSummary } from "../utils/plan";
import { DoneSet, Suggestion, buildSuggestHistory, suggest, suggestPlan } from "../utils/suggest";
import { useTrainingGoal } from "../utils/trainingGoal";
import { useActiveInjuries } from "../utils/useActiveInjuries";
import { secondaryHint } from "../utils/exercisePicker";
import { num } from "../utils/format";
import { parseDecimalInput } from "../utils/number";
import { BestMark, NO_PR, PrFlags, bestMarks, computePrFlags, parseReps } from "../utils/pr";
import { Setup, convertDraft, kindKey, loadOf, mapDrafts, setupFields, splitForSetup, withUsualSetups } from "../utils/setup";
import { restBefore } from "../utils/rest";
import { getRestSeconds } from "../utils/restTimer";
import { Closing, closingRecords } from "../utils/closing";
import { workoutLabel } from "../utils/workoutName";
import { workoutStats } from "../utils/workoutSummary";
import { equalizeSupersetRounds, groupBySuperset, inRounds, linkSuperset, validSupersetGroups } from "../utils/superset";
import { showAlert } from "../utils/alert";
import { useOnNewDay } from "../utils/useOnNewDay";
import {
  dropJustDone,
  dropSets,
  hasDoneDrops,
  inheritedDrops,
  lastDoneIndex,
  newDrop,
  withSuggested,
} from "../utils/drops";
import { lastWorkingExtra, lastWorkingWeight, setLabels, setMarks } from "../utils/warmup";

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | {
      status: "ready";
      data: TodayResponse;
      routines: Routine[];
      exercises: Exercise[];
      latestBodyWeight: number | null;
      // Mejor peso histórico por ejercicio y manera (kindKey -> peso), precargado
      // solo para los ejercicios del día -- ver comentario en load() sobre
      // por qué no cubre destinos elegidos luego vía "Loguear otro entreno".
      bestWeights: Map<string, BestMark>;
    };

// ExerciseDraft / FormTarget / SavedSummary viven en session/SessionContext (el
// borrador sobrevive a la navegación mientras la sesión está en curso).

// `nextId` es un contador compartido (no uno distinto por ejercicio) que la
// pantalla pasa desde un useRef, igual que `nextRowIdRef` en RoutinesScreen.
// Da a cada fila de serie un id estable para usar como key en vez del índice
// -- así, al quitar una fila del medio, React no reutiliza por error el
// TextInput enfocado para otra serie distinta.
function buildDraft(
  exercises: TodayExercise[],
  nextId: () => number
): ExerciseDraft[] {
  const drafts = exercises.map((exercise) => ({
    exercise,
    // Pre-rellena con `target_sets` filas vacías (el número de series objetivo
    // de la rutina); "+ añadir serie"/"Quitar" siguen disponibles por si un día
    // se hacen más o menos series de las planeadas.
    sets: Array.from({ length: exercise.target_sets }, () => ({
      id: nextId(),
      weight: "",
      reps: "",
    })),
  }));

  // Si esta rutina agrupa ejercicios con distinto target_sets en el mismo
  // bloque de super-serie, iguala las rondas al nacer -- ver comentario en
  // equalizeSupersetRounds.
  return equalizeSupersetRounds(
    drafts,
    (d) => d.exercise.superset_group,
    (d) => d.sets,
    (d, sets) => ({ ...d, sets }),
    () => ({ id: nextId(), weight: "", reps: "" })
  );
}

// Convierte los ejercicios de una rutina cualquiera (no necesariamente la de
// hoy) al mismo shape que usa /today, para poder reusar buildDraft. Routine
// solo trae exercise_id -- el nombre/unidad hay que resolverlos aparte con la
// lista completa de ejercicios.
function routineToExercises(routine: Routine, exerciseById: Map<number, Exercise>): TodayExercise[] {
  return routine.exercises
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((re) => {
      const exercise = exerciseById.get(re.exercise_id);
      return {
        exercise_id: re.exercise_id,
        exercise_name: exercise?.name ?? `Ejercicio #${re.exercise_id}`,
        unit: exercise?.unit ?? "kg",
        target_sets: re.target_sets,
        order: re.order,
        superset_group: re.superset_group,
      };
    });
}

// Reordena los ids elegidos para un entreno libre de forma que los miembros
// de un mismo bloque de super-serie queden contiguos -- necesario porque el
// usuario puede haber elegido los ejercicios sueltos primero y agruparlos
// después (o al revés), y tanto el render (groupBySuperset) como el backend
// asumen que un bloque es un tramo contiguo, no ids salpicados.
function buildOrderedFreeExerciseIds(
  freeSelection: number[],
  blocks: { groupId: number; exerciseIds: number[] }[]
): number[] {
  const groupOf = new Map<number, number>();
  for (const block of blocks) {
    for (const id of block.exerciseIds) {
      groupOf.set(id, block.groupId);
    }
  }

  const emitted = new Set<number>();
  const ordered: number[] = [];

  for (const id of freeSelection) {
    if (emitted.has(id)) {
      continue;
    }

    const groupId = groupOf.get(id);
    if (groupId === undefined) {
      ordered.push(id);
      emitted.add(id);
      continue;
    }

    const block = blocks.find((b) => b.groupId === groupId)!;
    for (const memberId of block.exerciseIds) {
      if (!emitted.has(memberId)) {
        ordered.push(memberId);
        emitted.add(memberId);
      }
    }
  }

  return ordered;
}

// Para un entreno libre no hay rutina que fije target_sets, así que se parte
// de 1 serie por ejercicio elegido -- "+ añadir serie" cubre el resto.
// `groupByExerciseId` viene de los bloques de super-serie armados en el
// picker de "entreno libre" (ver confirmFreeSuperset) -- ninguno si no se
// usó "+ Super-serie".
function freeExercisesToDraftExercises(
  selected: Exercise[],
  groupByExerciseId: Map<number, number>
): TodayExercise[] {
  return selected.map((exercise, index) => ({
    exercise_id: exercise.id,
    exercise_name: exercise.name,
    unit: exercise.unit,
    target_sets: 1,
    order: index,
    superset_group: groupByExerciseId.get(exercise.id) ?? null,
  }));
}

// Ejercicios para POST /routines a partir de un entreno hecho: target_sets = series
// efectivas con reps por ejercicio (los que no tienen ninguna se omiten). Respeta el
// superset_group solo si sigue cubriendo 2+ ejercicios distintos (el backend
// rechaza grupos de uno).
function buildRoutineExercises(rows: ExerciseDraft[]): RoutineExerciseCreate[] {
  const included = rows
    .map((row) => ({ row, n: row.sets.filter((s) => !s.warmup && s.reps.trim() !== "").length }))
    .filter((entry) => entry.n > 0);
  const valid = validSupersetGroups(
    included.map(({ row }) => ({
      exerciseId: row.exercise.exercise_id,
      group: row.exercise.superset_group,
      hasSets: true,
    }))
  );
  return included.map(({ row, n }, order) => {
    const group = row.exercise.superset_group;
    return {
      exercise_id: row.exercise.exercise_id,
      target_sets: n,
      order,
      superset_group: group != null && valid.has(group) ? group : null,
    };
  });
}

// Título que se muestra arriba del formulario: mientras no se ha elegido nada
// (formTarget null, primer entreno del día) refleja la rutina de /today; en
// cuanto el usuario elige otra rutina o "entreno libre" con "Loguear otro
// entreno", tiene que reflejar ESO en vez de seguir mostrando la rutina de hoy.
function headerRoutineName(formTarget: FormTarget | null, data: TodayResponse): string {
  if (formTarget) {
    return formTarget.routineId === null ? "Entreno libre" : formTarget.routineName ?? "Rutina";
  }
  return data.routine_name ?? "Día de descanso";
}

const PICKER_TITLES = {
  target: "¿Qué vas a entrenar?",
  exercises: "Elige ejercicios",
  add: "Añadir ejercicio",
  plan: "¿Qué vas a hacer?",
  "free-superset": "Elige ejercicios para la super-serie",
  "add-superset": "Elige ejercicios para la super-serie",
} as const;

export default function SesionScreen() {
  const [state, setState] = useState<State>({ status: "loading" });
  // Recuerda si ya tenemos datos en pantalla para no tapar la vista con un
  // spinner cada vez que el usuario vuelve a esta pestaña.
  const hasDataRef = useRef(false);

  const navigation = useNavigation();
  const styles = useStyles();
  const { colors } = useTheme();
  // Sesión + borrador viven en el provider (SessionContext): al salir de esta
  // pantalla a otra parte de la app el entreno a medias y los cronómetros
  // siguen ahí hasta "Terminar sesión".
  const {
    hydrated,
    choice,
    clearChoice,
    startedAt: sessionStartedAt,
    startSession,
    lastSetAt,
    setLastSetAt,
    restEndAt,
    startRest,
    adjustRest,
    skipRest,
    setRestDuration,
    pausedAt,
    pauseSession,
    resumeSession,
    stopSession,
    touch,
    formTarget,
    setFormTarget,
    formRows,
    setFormRows,
    formError,
    setFormError,
    submitted,
    setSubmitted,
    skipped,
    setSkipped,
    savedSummaries,
    setSavedSummaries,
    routineSaved,
    setRoutineSaved,
    clientId,
    setClientId,
    gymId: lastGymId,
    setGymId,
    persistNow,
    expandedAfterSave,
    setExpandedAfterSave,
    notes,
    setNotes,
    draftKeyRef,
    snapshotRef: lastSubmittedSnapshotRef,
    segmentStartRef,
    nextSetId,
  } = useSession();
  const [saving, setSaving] = useState(false);
  // Entrenos anteriores, para las sugerencias. Vacío mientras carga o si falla: sin ellas.
  const [pastWorkouts, setPastWorkouts] = useState<Workout[]>([]);
  // null = aún sin cargar.
  const [gyms, setGyms] = useState<Gym[] | null>(null);
  // Un espacio borrado deja de contar.
  const gymId = gyms === null || gyms.some((g) => g.id === lastGymId) ? lastGymId : null;
  const [trainingGoal] = useTrainingGoal();
  const injuries = useActiveInjuries();
  // Además del estado: un segundo toque puede llegar antes de que React repinte.
  const savingRef = useRef(false);
  // Cierre del último entreno guardado sin terminar la sesión.
  const lastClosingRef = useRef<Closing | null>(null);

  // Mientras se guarda no se puede salir: la respuesta abre el cierre o la hoja de rutina.
  useEffect(() => {
    navigation.setOptions({ gestureEnabled: !saving, headerBackVisible: !saving });
  }, [navigation, saving]);
  // "Guardar como rutina" (tras un entreno libre guardado). `routinePrompt` es la
  // hoja con el nombre; `onClose` (solo al terminar la sesión) continúa el cierre
  // tanto si se guarda como si se declina.
  const [routinePrompt, setRoutinePrompt] = useState<{
    exercises: RoutineExerciseCreate[];
    onClose?: () => void;
  } | null>(null);
  const [routineName, setRoutineName] = useState("Rutina libre");
  const [routineSaving, setRoutineSaving] = useState(false);
  const [routineError, setRoutineError] = useState<string | null>(null);
  // Referencia al prompt abierto: hace idempotente el cierre (onClose una sola vez).
  const routinePromptRef = useRef<typeof routinePrompt>(null);
  // El usuario descartó el entreno pre-rellenado de hoy (rutina asignada, o el
  // que dejó abierto "Loguear otro entreno") sin llegar a guardarlo -- no
  // quiere loguear nada ahora mismo, ni ese ni ningún otro por el momento.
  // Distinto de "Cancelar" (que solo aplica si ya hay algo guardado hoy al
  // que volver): esto es para el caso en que todavía no se ha guardado nada.
  // Entrenos ya guardados hoy en esta pantalla (el de /today más los que se
  // vayan añadiendo con "Loguear otro entreno"), para mostrarlos de forma
  // resumida mientras se rellena el siguiente. Se reinicia cuando cambia el
  // día (ver el useEffect de más abajo).
  // Tras guardar, las tarjetas nacen colapsadas. Las keys de este Set son las
  // que el usuario ha reexpandido (tap). Vacío = todo colapsado. Mientras
  // submitted es false se ignora y las tarjetas se muestran abiertas.


  // Picker de dos pasos para "Loguear otro entreno": "target" (elegir otra
  // rutina o "entreno libre") y "exercises" (solo para entreno libre, elegir
  // qué ejercicios sueltos). Es un único estado de "paso" en vez de dos
  // booleanos de dos <Modal> hermanos -- montar un segundo Modal en el mismo
  // tick en que se cierra el primero (setTargetPickerVisible(false) +
  // setExercisePickerVisible(true) juntos) es un patrón conocido por dar
  // glitches en iOS/RN (el segundo modal no aparece, o queda el backdrop del
  // primero). Con un solo <Modal visible={pickerStep !== null}> solo hay uno
  // montado/desmontado a la vez; lo que cambia es el contenido de dentro.
  // "free-superset" es un tercer paso anidado dentro de "exercises": desde
  // ahí se elige qué ejercicios (de los que existen, no necesariamente ya
  // marcados) forman un bloque de super-serie para el entreno libre. Al
  // confirmar, vuelve a "exercises" (no cierra todo el picker).
  const [pickerStep, setPickerStep] = useState<
    "target" | "exercises" | "free-superset" | "add" | "add-superset" | "plan" | null
  >(null);
  // Ejercicios recién añadidos (posición en formRows) a los que falta preguntar qué se va a
  // hacer. Ya están en el formulario: cerrar la hoja los deja sin objetivo.
  const [planQueue, setPlanQueue] = useState<number[]>([]);
  const [addExerciseQuery, setAddExerciseQuery] = useState("");
  const [freeSelection, setFreeSelection] = useState<number[]>([]);
  // Búsqueda del picker de ejercicios de entreno libre, aparte de la del
  // picker de super-serie anidado -- cada uno se resetea al abrirse, no al
  // cerrarse, para no perder lo escrito si el usuario cierra sin querer.
  const [freeExerciseQuery, setFreeExerciseQuery] = useState("");
  const [freeSupersetQuery, setFreeSupersetQuery] = useState("");
  // Bloques de super-serie armados para el entreno libre en curso -- viven
  // aparte de freeSelection porque un ejercicio puede estar "seleccionado"
  // sin pertenecer a ningún bloque (ejercicio suelto). Local a este picker,
  // se resetea cada vez que se vuelve a abrir "Entreno libre".
  const [freeSupersetBlocks, setFreeSupersetBlocks] = useState<
    { groupId: number; exerciseIds: number[] }[]
  >([]);
  const [freeSupersetSelection, setFreeSupersetSelection] = useState<number[]>([]);
  const nextFreeGroupIdRef = useRef(1);

  // Instantánea de formTarget/formRows justo tras el último guardado exitoso,
  // para poder volver a ella si el usuario pulsa "Loguear otro entreno", elige
  // un destino, y luego se arrepiente -- sin esto no había forma de salir de
  // ese formulario en blanco salvo guardarlo o cambiar de pestaña.

  // Identifica qué se está logueando (fecha + rutina + firma de ejercicios/sets/reps
  // objetivo). Mientras esta clave no cambie, el formulario no se reconstruye en
  // cada focus -- si no, volver de "Historial" a "Hoy" borraría lo ya escrito (o,
  // peor, invitaría a re-guardar un entreno ya guardado como si fuera nuevo).
  // Contador compartido para los ids de fila de serie (ver comentario en
  // buildDraft). Empieza en 1 y nunca se resetea entre reconstrucciones del
  // draft -- no hace falta, solo importa que cada id sea único dentro de la
  // vida de la pantalla.
  // (nextSetId, draftKeyRef y la instantánea del último guardado vienen del provider.)

  // Cada formulario nuevo parte sin notas y con el descanso a cero. El cronómetro
  // de la SESIÓN no se toca: una sesión puede abarcar varios entrenos.
  function resetSession() {
    setNotes("");
    setLastSetAt(null);
    setRoutineSaved(false);
    setClientId(null);
  }

  // Cierra la sesión y vuelve a Hoy.
  // Reset en vez de navigate("Hoy"): si se llegó a Sesión desde otra pantalla
  // (la píldora flotante), navigate empujaba un Hoy NUEVO encima y el back
  // rebotaba entre Hoy y una Sesión ya vacía. Así el stack queda Home → Hoy.
  function finishSession() {
    haptic.medium();
    lastClosingRef.current = null;
    stopSession();
    navigation.reset({ index: 1, routes: [{ name: "Home" }, { name: "Hoy" }] });
  }

  // "Guardar": guarda lo que llevas y termina la sesión. Si el entreno está a
  // medias (p. ej. solo hiciste la mitad del pecho) avisa y guarda SOLO las series
  // con reps; si no hay nada hecho, ofrece terminar sin guardar.
  // another: en vez de terminar, abre el selector para encadenar otro entreno.
  function handleComplete(another = false) {
    if (state.status !== "ready" || savingRef.current) {
      return;
    }

    // Ya guardado (o descartado): solo queda cerrar la sesión.
    if (submitted || skipped || !formTarget) {
      const closing = lastClosingRef.current;
      if (submitted && closing) {
        showClosing(closing);
      } else {
        finishSession();
      }
      return;
    }

    const filledOf = (row: ExerciseDraft) => row.sets.filter((s) => s.reps.trim() !== "").length;
    const total = formRows.reduce((n, row) => n + row.sets.length, 0);
    const filled = formRows.reduce((n, row) => n + filledOf(row), 0);
    const exercisesTotal = formRows.filter((row) => row.sets.length > 0).length;
    const exercisesTouched = formRows.filter((row) => filledOf(row) > 0).length;

    if (filled === 0) {
      showAlert(
        "No hay nada que guardar",
        "Todavía no has registrado ninguna serie. ¿Terminar la sesión sin guardar?",
        [
          { text: "Seguir", style: "cancel" },
          { text: "Terminar sin guardar", style: "destructive", onPress: finishSession },
        ]
      );
      return;
    }

    if (filled < total) {
      showAlert(
        "Entreno incompleto",
        `Has hecho ${filled} de ${total} series (${exercisesTouched} de ${exercisesTotal} ejercicios). Se guardará solo lo que llevas${another ? "" : " y la sesión terminará"}.`,
        [
          { text: "Seguir entrenando", style: "cancel" },
          {
            text: another ? "Guardar" : "Guardar y terminar",
            onPress: () => handleSave({ partial: true, finishAfter: !another }),
          },
        ]
      );
      return;
    }

    handleSave({ finishAfter: !another });
  }

  function showClosing(closing: Closing) {
    lastClosingRef.current = null;
    stopSession();
    navigation.reset({ index: 1, routes: [{ name: "Home" }, { name: "Cierre", params: closing }] });
  }

  function handleStopSession() {
    // Con un guardado en vuelo, su respuesta escribiría sobre una sesión ya cerrada.
    if (savingRef.current) {
      return;
    }

    const hasUnsaved =
      !submitted &&
      !skipped &&
      formRows.some((row) =>
        row.sets.some((s) => s.reps.trim() !== "" || s.weight.trim() !== "")
      );

    const finish = finishSession;

    if (!hasUnsaved) {
      finish();
      return;
    }

    showAlert(
      "Terminar sesión",
      "Tienes un entreno sin guardar. Si terminas la sesión se descarta.",
      [
        { text: "Seguir", style: "cancel" },
        { text: "Terminar y descartar", style: "destructive", onPress: finish },
      ]
    );
  }

  function isCollapsedAfterSave(key: string): boolean {
    return submitted && !expandedAfterSave.has(key);
  }

  function toggleAfterSave(key: string) {
    if (!submitted) {
      return;
    }
    setExpandedAfterSave((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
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
  }

  const load = useCallback(() => {
    if (!hasDataRef.current) {
      setState({ status: "loading" });
    }

    // Se piden rutinas y ejercicios junto con /today -- no solo para el
    // formulario de hoy, sino porque "Loguear otro entreno" necesita elegir
    // entre todas las rutinas (no solo la de hoy) o ejercicios sueltos.
    Promise.all([
      fetchToday(),
      fetchRoutines(),
      fetchExercises(),
      // Prefill de ejercicios bw; si falla, Hoy sigue usable con el peso vacío.
      fetchBodyMetrics().catch(() => []),
    ])
      .then(([data, routines, exercises, bodyMetrics]) => {
        hasDataRef.current = true;
        // La pantalla pasa a "ready" en cuanto today/routines/exercises resuelven,
        // con bestWeights vacío -- el spinner ya no depende de precargar los
        // PR (ver más abajo). Antes, /today+/routines+/exercises resueltas no
        // bastaban: la pantalla seguía en "loading" hasta que TODAS las
        // llamadas a /progress (una por ejercicio del día, encadenadas antes
        // de este setState) también resolvían, y fetch no tiene timeout -- una
        // sola colgada dejaba la pantalla principal cargando indefinidamente
        // aunque /today ya hubiera respondido.
        setState({
          status: "ready",
          data,
          routines,
          exercises,
          latestBodyWeight: bodyMetrics[0]?.weight ?? null,
          bestWeights: new Map(),
        });
      })
      .catch((error: Error) => {
        // Si ya había datos visibles, los dejamos y simplemente no se refrescan
        // esta vez, en vez de reemplazar una pantalla buena por un error.
        if (!hasDataRef.current) {
          setState({ status: "error", message: error.message });
        }
      });
  }, []);

  // useFocusEffect (de @react-navigation/native) corre cada vez que esta pantalla
  // gana el foco dentro del Tab.Navigator, no solo al montarse. Un Tab.Navigator
  // mantiene las pantallas montadas al cambiar de pestaña, así que un useEffect
  // normal solo se ejecutaría una vez y nunca vería datos creados en otra pestaña.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );
  useOnNewDay(load);

  // /today se vuelve a pedir en cada focus (ver useFocusEffect de arriba), pero eso
  // NO debe implicar reconstruir el formulario en cada focus: si lo hiciera, entrar
  // a "Historial" a comprobar algo y volver a "Hoy" borraría lo que el usuario ya
  // había escrito (o, tras guardar, el formulario "olvidaría" que ya se guardó y
  // dejaría loguear el mismo día dos veces -- el backend no bloquea duplicados).
  // En vez de eso, el draft solo se reconstruye cuando cambia lo que realmente se
  // está logueando: la fecha, la rutina asignada, o la propia rutina (ejercicios
  // o series objetivo editados desde la pestaña "Rutinas"/"Semana").
  useEffect(() => {
    // Espera a haber restaurado el borrador guardado (SessionContext): si se
    // recalculara antes, o con draftKeyRef sin sembrar, machacaría lo restaurado.
    if (state.status !== "ready" || !hydrated) {
      return;
    }

    const key = [
      state.data.date,
      state.data.routine_id,
      // superset_group entra en la firma para que agrupar/desagrupar
      // ejercicios ya existentes desde "Rutinas" (sin tocar ejercicios ni
      // sets) también invalide el draft cacheado -- si no, volver a "Hoy"
      // seguía mostrando la agrupación vieja, y guardar así persistía el
      // entreno con esa agrupación desactualizada en silencio.
      ...state.data.exercises.map(
        (e) => `${e.exercise_id}:${e.target_sets}:${e.superset_group}`
      ),
    ].join("|");

    // Un único camino decide qué formulario toca: el elegido al abrir la sesión
    // (libre o una rutina) o el de hoy. La elección se consume una vez.
    const quick = choice !== null && choice.routineId === null;
    const chosen = state.routines.find((r) => r.id === choice?.routineId);
    if (choice !== null) {
      clearChoice();
    }
    const hasWork = formRows.some((r) =>
      r.sets.some((s) => s.reps.trim() !== "" || s.weight.trim() !== "")
    );

    // Con series escritas y sin guardar no se reconstruye: editar la rutina de
    // hoy (o cruzar la medianoche) a mitad de entreno borraría lo hecho.
    const keepWork = hasWork && !submitted && !skipped;

    // Entreno con series hechas que cruza la medianoche: conserva la clave (y con
    // ella la fecha) del día en que se empezó.
    const hasReps = formRows.some((r) => r.sets.some((s) => s.reps.trim() !== ""));
    const previousDay = draftKeyRef.current?.split("|")[0];
    const crossedMidnight =
      !submitted && !skipped && keepsStartDay(previousDay, state.data.date, hasReps);
    const keyChanged = !crossedMidnight && draftKeyRef.current !== key;

    if (keyChanged) {
      const dayChanged = previousDay !== state.data.date;
      // Cambió el día (o la rutina de hoy): salvo que haya trabajo sin guardar, se
      // reconstruye y se olvidan los resúmenes de entrenos guardados.
      draftKeyRef.current = key;
      // El tramo del entreno vuelve a empezar ahora: si la sesión quedó abierta de
      // un día para otro, duration_seconds no debe incluir la noche. En pausa se
      // ancla al instante de pausa (resumeSession lo desplazará lo que dure).
      if (sessionStartedAt !== null && (dayChanged || !keepWork)) {
        segmentStartRef.current = pausedAt ?? Date.now();
      }
    }

    if (quick && !hasWork && savedSummaries.length === 0) {
      // Sesión libre desde el primer momento (sin rutina, aunque hoy toque una):
      // si se cancela el selector se queda así, con el botón "Elegir ejercicios o
      // una rutina". Si ya hay un entreno a medias se sigue con él.
      setFormTarget({ routineId: null, routineName: null, exercises: [] });
      setFormRows([]);
      setFormError(null);
      setSubmitted(false);
      setSkipped(false);
      if (keyChanged) {
        setSavedSummaries([]);
        resetSession();
      }
      chooseFreeForAnother();
      return;
    }

    if (chosen && !keepWork) {
      if (keyChanged) {
        setSavedSummaries([]);
      }
      chooseRoutineForAnother(chosen);
      return;
    }

    if (!keyChanged || keepWork) {
      // Mismo día, misma rutina: conserva lo que haya en pantalla, tanto si
      // el usuario sigue rellenando como si ya se guardó (submitted=true).
      return;
    }

    setFormTarget({
      routineId: state.data.routine_id,
      routineName: state.data.routine_name,
      exercises: state.data.exercises,
    });
    setFormRows(buildDraft(state.data.exercises, nextSetId));
    setFormError(null);
    setSubmitted(false);
    setSkipped(false);
    setSavedSummaries([]);
    resetSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, hydrated, choice]);

  // Mejores marcas de los ejercicios del formulario (no solo los de hoy), para
  // señalar récords. No bloquea la pantalla: si falla, no hay etiqueta de récord.
  const today = state.status === "ready" ? state.data : null;
  const markIds = [...new Set(formRows.map((row) => row.exercise.exercise_id))]
    .sort((a, b) => a - b)
    .join(",");
  useEffect(() => {
    if (today === null || markIds === "" || submitted) {
      return;
    }
    // Con un entreno ya guardado en esta sesión, las marcas de antes no valen.
    if (savedSummaries.length > 0) {
      setState((prev) => (prev.status === "ready" ? { ...prev, bestWeights: new Map() } : prev));
    }
    // Descarta la respuesta si entretanto cambian los datos o los ejercicios.
    let stale = false;
    fetchProgressMany(markIds.split(",").map(Number))
      .then((progresses) => {
        if (!stale) {
          const bestWeights = bestMarks(progresses);
          setState((prev) => (prev.status === "ready" ? { ...prev, bestWeights } : prev));
        }
      })
      .catch(() => {});
    return () => {
      stale = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today, markIds, submitted]);

  // También tras guardar un entreno y encadenar otro.
  useFocusEffect(
    useCallback(() => {
      let stale = false;
      fetchWorkouts()
        .then((workouts) => {
          if (!stale) setPastWorkouts(workouts);
        })
        .catch(() => {});
      fetchGyms()
        .then((list) => {
          if (!stale) setGyms(list);
        })
        .catch(() => {});
      return () => {
        stale = true;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [savedSummaries.length])
  );

  const catalog = state.status === "ready" ? state.exercises : null;
  const exerciseById = useMemo(() => new Map((catalog ?? []).map((e) => [e.id, e])), [catalog]);
  const suggestHistory = useMemo(
    () => buildSuggestHistory(pastWorkouts, exerciseById),
    [pastWorkouts, exerciseById]
  );

  // Con qué se hace cada ejercicio: lo de la última vez aquí, mientras no se empiece ni se
  // elija otra cosa.
  useEffect(() => {
    if (catalog !== null && !submitted) {
      setFormRows((prev) => withUsualSetups(prev, exerciseById, pastWorkouts, gymId));
    }
  }, [catalog, submitted, formRows, exerciseById, pastWorkouts, gymId, setFormRows]);

  // Sugerencia para la primera serie sin hacer de cada ejercicio (set.id -> sugerencia);
  // con objetivo, para todas las que queden.
  function buildHints(): Map<number, Suggestion> {
    const hints = new Map<number, Suggestion>();
    if (state.status !== "ready" || submitted || skipped) {
      return hints;
    }
    const bodyKg = state.latestBodyWeight;
    const gymNames = new Map((gyms ?? []).map((g) => [g.id, g.name]));
    // En el orden en que se hacen: las super-series alternan sus ejercicios.
    const inOrder = inRounds(
      formRows.flatMap(({ exercise, sets }) => sets.map((set) => ({ exercise, set }))),
      (item) => item.exercise.superset_group,
      (item) => item.exercise.exercise_id,
      () => false
    );
    const done: DoneSet[] = inOrder.flatMap(({ set: { exercise, set }, partner }) => {
        const reps = parseReps(set.reps);
        const weight = loadOf(set, exercise.unit, bodyKg);
        const dropSets = (set.drops ?? []).flatMap((d) => {
          const [w, r] = [loadOf(d, exercise.unit, bodyKg), parseReps(d.reps)];
          return w && r ? [{ weight: w, reps: r }] : [];
        });
        return set.warmup || !reps || weight === null
          ? []
          : [{
              exerciseId: exercise.exercise_id,
              weight,
              unit: exercise.unit,
              equipment: exercise.equipment,
              ...(exercise.unit === "bw" && set.extra ? { extra: set.extra } : {}),
              reps,
              effort: set.effort ?? null,
              drops: set.drops?.filter((d) => d.reps.trim() !== "").length ?? 0,
              dropSets,
              rest: set.restSeconds ?? null,
              target: set.target,
              partner,
            }];
    });
    const seen = new Set<string>();
    for (const [index, { exercise: planned, sets }] of formRows.entries()) {
      const before = formRows[index - 1]?.exercise;
      const linked = planned.superset_group != null && before?.superset_group === planned.superset_group;
      const exercise = exerciseById.get(planned.exercise_id);
      const next = sets.find((s) => !s.warmup && s.reps.trim() === "");
      const hasPlan = sets.some((s) => !s.warmup && s.target !== undefined);
      const key = kindKey(planned.exercise_id, planned.unit, planned.equipment);
      if (!exercise || (!next && !hasPlan) || seen.has(key)) continue;
      seen.add(key);
      const input = {
        exercise: { ...exercise, equipment: planned.equipment },
        unit: planned.unit,
        history: suggestHistory,
        exerciseById,
        done,
        goal: trainingGoal,
        bodyKg,
        today: state.data.date,
        restSeconds: getRestSeconds(),
        injuredAreas: relatedAreas(exercise, injuries),
        partner: linked ? before.exercise_id : null,
        gymId,
        gymNames,
      };
      if (hasPlan) {
        const typed = (draft: { weight: string; reps: string; extra?: number }) => ({
          weight: loadOf(draft, planned.unit, bodyKg),
          reps: parseReps(draft.reps),
        });
        const planHints = suggestPlan(
          input,
          sets
            .filter((s) => !s.warmup)
            .map((s) => ({
              id: s.id,
              target: s.target,
              ...typed(s),
              drops: (s.drops ?? []).map((d) => ({ target: d.target, ...typed(d) })),
            }))
        );
        planHints.forEach((hint, id) => hints.set(id, hint));
        continue;
      }
      const hint = suggest(input);
      if (hint && next) hints.set(next.id, hint);
    }
    return hints;
  }
  const hints = buildHints();
  const planRow: ExerciseDraft | undefined = formRows[planQueue[0]];

  function updateSet(exerciseIndex: number, setIndex: number, patch: Partial<SetDraft>) {
    // Asistencia en sesión: cualquier edición cuenta como actividad (reprograma
    // el aviso de inactividad), y el descanso se reinicia cuando una serie pasa
    // de sin reps a con reps.
    if (!submitted) {
      touch();
    }
    setFormError(null);
    const prevReps = formRows[exerciseIndex]?.sets[setIndex]?.reps ?? "";
    if (patch.reps !== undefined && prevReps.trim() === "" && patch.reps.trim() !== "") {
      // Sin peso escrito, vale el sugerido que se está viendo en gris.
      const current = formRows[exerciseIndex]?.sets[setIndex];
      const hint = current && hints.get(current.id);
      if (hint && hint.unit !== "bw" && current.weight.trim() === "") {
        patch = { ...patch, weight: num(hint.weight) };
      }
      if (hint?.extra && hint.unit === "bw" && current.extra === undefined) {
        patch = { ...patch, extra: hint.extra };
      }
      // Se apunta ahora: con la serie hecha, la sugerencia ya es otra.
      if (hint && hint.unit !== "bw") {
        patch = { ...patch, suggested: hint.weight };
      }
      // Primera serie completada de una sesión "preparada": aquí arranca el
      // cronómetro (y con él la duración y el aviso de inactividad).
      if (sessionStartedAt === null) {
        startSession();
      }
      // Se mide una vez: borrar las reps y reescribirlas no cambia el descanso.
      if (formRows[exerciseIndex]?.sets[setIndex]?.restSeconds === undefined) {
        patch = { ...patch, restSeconds: restBefore(lastSetAt, pausedAt ?? Date.now()) };
      }
      setLastSetAt(Date.now());
      // Cuenta atrás de descanso (y su notificación); reinicia la anterior si la había.
      startRest();
    }
    if (patch.drops) {
      const current = formRows[exerciseIndex]?.sets[setIndex];
      const offered = current && hints.get(current.id);
      if (offered && offered.unit !== "bw") {
        patch = { ...patch, drops: withSuggested(current.drops, patch.drops, offered.drops) };
      }
    }
    // Dropset: el descanso cuenta desde la última bajada.
    if (dropJustDone(formRows[exerciseIndex]?.sets[setIndex]?.drops, patch.drops)) {
      setLastSetAt(Date.now());
      startRest();
    }

    setFormRows((prev) =>
      prev.map((row, i) =>
        i === exerciseIndex ? { ...row, sets: applySetPatch(row.sets, setIndex, patch) } : row
      )
    );
  }

  function addSet(exerciseIndex: number) {
    touch();
    setFormRows((prev) =>
      prev.map((row, i) => {
        if (i !== exerciseIndex) {
          return row;
        }

        // La fila nueva hereda el peso de la última serie efectiva (si la
        // hay y no está vacía) -- el mismo ejercicio suele pesar lo mismo en
        // todas sus series, así que ahorra tener que volver a escribirlo.
        // Con objetivo hereda las reps que se buscan, y el peso sale de la sugerencia.
        const target = [...row.sets].reverse().find((s) => !s.warmup)?.target;
        const lastWeight = target === undefined ? lastWorkingWeight(row.sets) : "";
        const extra = target === undefined ? lastWorkingExtra(row.sets) : undefined;
        const { drops } = inheritedDrops(row.sets, nextSetId);

        return {
          ...row,
          sets: [
            ...row.sets,
            {
              id: nextSetId(),
              weight: lastWeight,
              reps: "",
              ...(extra === undefined ? {} : { extra }),
              ...(target === undefined ? {} : { target }),
              ...(drops ? { drops: target === undefined ? drops : drops.map((d) => ({ ...d, weight: "" })) } : {}),
            },
          ],
        };
      })
    );
  }

  // null = sin objetivo. En una super-serie se igualan las rondas de los demás.
  function setPlan(exerciseIndex: number, plan: Plan | null) {
    touch();
    setFormRows((prev) =>
      equalizeSupersetRounds(
        prev.map((row, i) =>
          i === exerciseIndex
            ? { ...row, sets: plan ? applyPlan(row.sets, plan, nextSetId) : clearPlan(row.sets) }
            : row
        ),
        (row) => row.exercise.superset_group,
        (row) => row.sets,
        (row, sets) => ({ ...row, sets }),
        () => ({ id: nextSetId(), weight: "", reps: "" })
      )
    );
  }

  const neverDone = ({ exercise_id, unit, equipment }: TodayExercise) =>
    !suggestHistory.sessions.has(kindKey(exercise_id, unit, equipment));

  // Objetivo en los tres puntos del ejercicio.
  function exercisePlan(exerciseIndex: number): ExercisePlan {
    const { exercise, sets } = formRows[exerciseIndex];
    const plan = planOf(sets);
    return {
      summary: plan ? planSummary(plan) : null,
      form: (close) => (
        <PlanForm
          initial={planDraft(sets)}
          firstTime={neverDone(exercise)}
          skipLabel={plan ? "Quitar objetivo" : "Cancelar"}
          onSkip={() => {
            if (plan) setPlan(exerciseIndex, null);
            close();
          }}
          onDone={(next) => {
            setPlan(exerciseIndex, next);
            close();
          }}
        />
      ),
    };
  }

  const linkRows = (rows: ExerciseDraft[], indices: number[]) =>
    linkSuperset(
      rows,
      indices,
      (row) => row.exercise.superset_group,
      (row, group) => ({ ...row, exercise: { ...row.exercise, superset_group: group } }),
      (row) => row.sets,
      (row, sets) => ({ ...row, sets }),
      () => ({ id: nextSetId(), weight: "", reps: "" })
    );

  // Agruparlo con otros ejercicios sueltos del entreno. undefined = no hay con cuál.
  function exerciseSuperset(exerciseIndex: number): ExerciseSuperset | undefined {
    const own = formRows[exerciseIndex].exercise.exercise_id;
    const options = formRows.flatMap(({ exercise }, index) =>
      exercise.superset_group == null && exercise.exercise_id !== own ? [{ index, name: exercise.exercise_name }] : []
    );
    if (options.length === 0) return undefined;
    return {
      form: (close) => (
        <SupersetForm
          options={options}
          onCancel={close}
          onDone={(others) => {
            touch();
            haptic.tick();
            setFormRows((prev) => linkRows(prev, [exerciseIndex, ...others]));
          }}
        />
      ),
    };
  }

  function separateSuperset(group: number) {
    touch();
    setFormRows((prev) =>
      prev.map((row) =>
        row.exercise.superset_group === group
          ? { ...row, exercise: { ...row.exercise, superset_group: null } }
          : row
      )
    );
  }

  // Pregunta qué se va a hacer con cada ejercicio recién añadido, uno detrás de otro.
  function askPlans(indices: number[]) {
    setPlanQueue(indices);
    setPickerStep(indices.length > 0 ? "plan" : null);
  }

  function removeSet(exerciseIndex: number, setIndex: number) {
    touch();
    setFormRows((prev) =>
      prev.map((row, i) =>
        i === exerciseIndex ? { ...row, sets: row.sets.filter((_, j) => j !== setIndex) } : row
      )
    );
  }

  // Con series hechas se pregunta: puede ser corregirlas o seguir con otra cosa (la máquina
  // está ocupada), y no es lo mismo. La hoja sigue abierta debajo: iOS se traga un aviso
  // lanzado mientras se cierra un Modal.
  function askRowSetup(exerciseIndex: number, setup: Setup, close?: () => void) {
    const { exercise, sets } = formRows[exerciseIndex];
    const sameWay = kindKey(0, exercise.unit, exercise.equipment) === kindKey(0, setup.unit, setup.equipment);
    if (sameWay || !sets.some((s) => s.reps.trim() !== "")) {
      changeRowSetup(exerciseIndex, setup);
      return;
    }
    // Una super-serie no se parte: sus rondas van a la par.
    const canSplit = exercise.superset_group == null;
    showAlert("Ya tienes series hechas", canSplit ? "¿Desde cuándo lo haces así?" : "El cambio vale para todas sus series.", [
      { text: "Cancelar", style: "cancel" },
      ...(canSplit
        ? [
            {
              text: "Desde la siguiente",
              onPress: () => {
                touch();
                close?.();
                setFormRows((prev) =>
                  prev.flatMap((row, i) => (i === exerciseIndex ? splitForSetup(row, setup, nextSetId) : [row]))
                );
              },
            },
          ]
        : []),
      { text: canSplit ? "Desde el principio" : "Cambiar todas", onPress: () => changeRowSetup(exerciseIndex, setup) },
    ]);
  }

  function changeRowSetup(exerciseIndex: number, setup: Setup) {
    touch();
    setFormRows((prev) =>
      prev.map((row, i) => {
        if (i !== exerciseIndex) return row;
        const from: Setup = { unit: row.exercise.unit, equipment: row.exercise.equipment ?? null };
        return {
          ...row,
          exercise: { ...row.exercise, ...setup, chosen: true },
          sets: row.sets.map((set) => mapDrafts(set, convertDraft(from, setup))),
        };
      })
    );
  }

  // Variantes de addSet/removeSet para un bloque de super-serie: en vez de
  // tocar un solo ejercicio, añaden/quitan la misma "ronda" (posición de
  // serie) en TODOS los ejercicios del bloque a la vez -- exerciseIndices son
  // las posiciones dentro de formRows de los miembros de ese bloque.
  function addRoundToGroup(exerciseIndices: number[]) {
    for (const index of exerciseIndices) {
      addSet(index);
    }
  }

  function removeRoundFromGroup(exerciseIndices: number[], roundIndex: number) {
    setFormRows((prev) =>
      prev.map((row, i) =>
        exerciseIndices.includes(i)
          ? { ...row, sets: row.sets.filter((_, j) => j !== roundIndex) }
          : row
      )
    );
  }

  // "Loguear otro entreno" ya no reutiliza directamente la rutina de hoy --
  // abre el picker para elegir otra rutina o un entreno libre. El formulario
  // solo se reconstruye cuando el usuario termina de elegir (ver
  // chooseRoutineForAnother / confirmFreeSelection).
  function handleLogAnother() {
    setPickerStep("target");
  }

  function chooseRoutineForAnother(routine: Routine) {
    if (state.status !== "ready") {
      return;
    }

    const exerciseById = new Map(state.exercises.map((e) => [e.id, e]));
    const exercises = routineToExercises(routine, exerciseById);

    setFormTarget({ routineId: routine.id, routineName: routine.name, exercises });
    setFormRows(buildDraft(exercises, nextSetId));
    setFormError(null);
    setSubmitted(false);
    setSkipped(false);
    resetSession();
    setPickerStep(null);
  }

  // Añade UN ejercicio al formulario en curso (con la sesión ya empezada o aún
  // preparada). Entra con 1 serie vacía; "Añadir serie" cubre el resto.
  function openAddExercise() {
    setAddExerciseQuery("");
    setPickerStep("add");
  }

  function newRows(exercises: Exercise[]): ExerciseDraft[] {
    const order = formRows.reduce((max, r) => Math.max(max, r.exercise.order + 1), 0);
    return buildDraft(
      freeExercisesToDraftExercises(exercises, new Map()).map((item, i) => ({ ...item, order: order + i })),
      nextSetId
    );
  }

  function addExerciseToForm(exercise: Exercise) {
    if (state.status !== "ready") {
      return;
    }
    touch();
    // formRows es la fuente de verdad del formulario: formTarget.exercises no se toca.
    setFormRows((prev) => [...prev, ...newRows([exercise])]);
    askPlans([formRows.length]);
  }

  // Super-serie a mitad de entreno. Un elegido que ya estaba suelto en el formulario se
  // agrupa con sus series; los demás se añaden.
  function confirmAddSuperset() {
    if (state.status !== "ready" || freeSupersetSelection.length < 2) {
      return;
    }
    const loose = (id: number) =>
      formRows.findIndex((r) => r.exercise.superset_group == null && r.exercise.exercise_id === id);
    const missing = freeSupersetSelection.filter((id) => loose(id) === -1);
    const added = newRows(missing.flatMap((id) => exerciseById.get(id) ?? []));
    const rows = [...formRows, ...added];
    const present = freeSupersetSelection.map(loose).filter((i) => i !== -1);
    const next = linkRows(rows, [...present, ...added.map((_, i) => formRows.length + i)]);
    touch();
    setFormRows(next);
    const isNew = new Set(added.map((row) => row.sets[0].id));
    askPlans(next.flatMap((row, i) => (isNew.has(row.sets[0]?.id) ? [i] : [])));
  }

  // Quita un ejercicio entero del formulario (no de superseries: ahí se quitan rondas).
  function removeExercise(exerciseIndex: number) {
    const row = formRows[exerciseIndex];
    const doRemove = () => {
      touch();
      setFormRows((prev) => prev.filter((_, i) => i !== exerciseIndex));
    };
    if (row && row.sets.some((s) => s.reps.trim() !== "")) {
      showAlert(
        "Quitar ejercicio",
        `"${row.exercise.exercise_name}" tiene series con reps. Si lo quitas se pierden.`,
        [
          { text: "Cancelar", style: "cancel" },
          { text: "Quitar", style: "destructive", onPress: doRemove },
        ]
      );
      return;
    }
    doRemove();
  }

  // Key estable por tarjeta: el id de su primera serie (único y no depende de la
  // posición), para no perder el foco al quitar otro ejercicio.
  function rowKey(row: ExerciseDraft, index: number): string {
    return row.sets.length > 0
      ? `ex-${row.sets[0].id}`
      : `ex-${row.exercise.exercise_id}-empty-${index}`;
  }

  // En el paso "add", un ejercicio recién creado entra al catálogo y al formulario.
  function handleCreatedInAdd(exercise: Exercise) {
    appendCreatedExercise(exercise);
    if (!formRows.some((r) => r.exercise.exercise_id === exercise.id)) {
      addExerciseToForm(exercise);
    }
  }

  function chooseFreeForAnother() {
    setFreeSelection([]);
    setFreeSupersetBlocks([]);
    setFreeExerciseQuery("");
    setPickerStep("exercises");
  }

  // Si el ejercicio que se desmarca pertenecía a un bloque, se le quita del
  // bloque; si eso deja el bloque con menos de 2 miembros, se disuelve del
  // todo (el miembro que quede, si queda uno, pasa a suelto sin más pasos --
  // no hace falta "desagruparlo" a mano porque ya no hay bloque que lo
  // referencie). Al marcar un ejercicio (no desmarcarlo) esto no tiene efecto,
  // ya que un ejercicio recién marcado nunca pertenece todavía a ningún bloque.
  function toggleFreeExercise(id: number) {
    setFreeSelection((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    setFreeSupersetBlocks((prev) =>
      prev
        .map((block) =>
          block.exerciseIds.includes(id)
            ? { ...block, exerciseIds: block.exerciseIds.filter((x) => x !== id) }
            : block
        )
        .filter((block) => block.exerciseIds.length >= 2)
    );
  }

  function openFreeSupersetPicker() {
    setFreeSupersetSelection([]);
    setFreeSupersetQuery("");
    setPickerStep("free-superset");
  }

  function openAddSupersetPicker() {
    setFreeSupersetSelection([]);
    setFreeSupersetQuery("");
    // Los bloques del selector inicial no cuentan aquí.
    setFreeSupersetBlocks([]);
    setPickerStep("add-superset");
  }

  // Ids que ya pertenecen a un bloque de super-serie armado anteriormente en
  // este entreno libre -- no pueden volver a elegirse para un bloque nuevo.
  // Sin esto, elegir un ejercicio ya agrupado para un segundo bloque
  // sobrescribía a qué grupo pertenecía (el Map de abajo se construye por
  // ejercicio, no por bloque) y dejaba el bloque viejo con un solo miembro,
  // que el backend rechaza con 400 al guardar.
  function alreadyGroupedFreeExerciseIds(): Set<number> {
    const ids = new Set<number>();
    for (const block of freeSupersetBlocks) {
      for (const id of block.exerciseIds) {
        ids.add(id);
      }
    }
    return ids;
  }

  function toggleFreeSupersetExercise(id: number) {
    if (alreadyGroupedFreeExerciseIds().has(id)) {
      return;
    }
    setFreeSupersetSelection((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  // Confirma un bloque de super-serie para el entreno libre: los ejercicios
  // elegidos aquí se añaden también a freeSelection si no lo estaban ya --
  // agruparlos implica que forman parte del entreno, igual que en Rutinas.
  function confirmFreeSuperset() {
    if (freeSupersetSelection.length < 2) {
      return;
    }

    const groupId = nextFreeGroupIdRef.current++;
    setFreeSupersetBlocks((prev) => [...prev, { groupId, exerciseIds: freeSupersetSelection }]);
    setFreeSelection((prev) => {
      const merged = new Set(prev);
      for (const id of freeSupersetSelection) {
        merged.add(id);
      }
      return Array.from(merged);
    });
    setPickerStep("exercises");
  }

  function confirmFreeSelection() {
    if (state.status !== "ready" || freeSelection.length === 0) {
      return;
    }

    const exerciseById = new Map(state.exercises.map((e) => [e.id, e]));
    const orderedIds = buildOrderedFreeExerciseIds(freeSelection, freeSupersetBlocks);
    const selected = orderedIds
      .map((id) => exerciseById.get(id))
      .filter((e): e is Exercise => e !== undefined);

    const groupByExerciseId = new Map<number, number>();
    for (const block of freeSupersetBlocks) {
      for (const id of block.exerciseIds) {
        groupByExerciseId.set(id, block.groupId);
      }
    }

    const exercises = freeExercisesToDraftExercises(selected, groupByExerciseId);

    setFormTarget({ routineId: null, routineName: null, exercises });
    setFormRows(buildDraft(exercises, nextSetId));
    setFormError(null);
    setSubmitted(false);
    setSkipped(false);
    resetSession();
    askPlans(exercises.map((_, i) => i));
  }

  // Descarta el entreno pre-rellenado de hoy (o el que se estuviera montando
  // tras "Loguear otro entreno") sin haberlo guardado -- para cuando el
  // usuario no quiere loguear nada ahora mismo, ni siquiera lo que ya había en
  // pantalla. Deja la puerta abierta a elegir algo después con el mismo picker
  // que usa "Loguear otro entreno" (reutiliza handleLogAnother).
  function handleSkipToday() {
    confirmDiscard(() => {
      setSkipped(true);
      setFormError(null);
    });
  }

  // Descartar el formulario con series hechas no tiene vuelta atrás: se confirma.
  function confirmDiscard(discard: () => void) {
    if (!formRows.some((r) => r.sets.some((s) => s.reps.trim() !== ""))) {
      discard();
      return;
    }
    showAlert("¿Descartar las series?", "Las series con reps sin guardar se pierden.", [
      { text: "Seguir", style: "cancel" },
      { text: "Descartar", style: "destructive", onPress: discard },
    ]);
  }

  // Abandona el formulario en blanco abierto tras "Loguear otro entreno" y
  // vuelve a mostrar el último entreno guardado como si no se hubiera pulsado
  // ese botón. Solo tiene sentido si ya hay una instantánea previa (siempre la
  // hay en cuanto savedSummaries no está vacío, ver dónde se guarda el ref).
  function handleCancelAnother() {
    const snapshot = lastSubmittedSnapshotRef.current;
    if (!snapshot) {
      return;
    }

    confirmDiscard(() => {
      setFormTarget(snapshot.formTarget);
      setFormRows(snapshot.formRows);
      setNotes(snapshot.notes);
      setFormError(null);
      setSubmitted(true);
      setExpandedAfterSave(new Set());
    });
  }

  function openRoutinePrompt(exercises: RoutineExerciseCreate[], onClose?: () => void) {
    setRoutineName("Rutina libre");
    setRoutineError(null);
    const prompt = { exercises, onClose };
    routinePromptRef.current = prompt;
    setRoutinePrompt(prompt);
  }

  // Cierra la hoja y, si venía de "Guardar", continúa el cierre de la sesión.
  function closeRoutinePrompt() {
    const prompt = routinePromptRef.current;
    if (prompt === null) {
      return;
    }
    routinePromptRef.current = null;
    setRoutinePrompt(null);
    prompt.onClose?.();
  }

  // Cierre iniciado por el usuario (fondo / botón atrás / "Ahora no"): se ignora
  // mientras se guarda la rutina, para no cerrar la sesión con la petición en vuelo.
  function dismissRoutinePrompt() {
    if (routineSaving) {
      return;
    }
    closeRoutinePrompt();
  }

  function confirmSaveRoutine() {
    if (!routinePrompt || routineSaving) {
      return;
    }
    const name = routineName.trim();
    if (name === "") {
      setRoutineError("Ponle un nombre a la rutina.");
      return;
    }
    setRoutineSaving(true);
    setRoutineError(null);
    createRoutine({ name, exercises: routinePrompt.exercises })
      .then(() => {
        haptic.success();
        setRoutineSaved(true);
        closeRoutinePrompt();
      })
      .catch((error: Error) => {
        setRoutineError(error.message);
      })
      .finally(() => {
        setRoutineSaving(false);
      });
  }

  // partial: ignora las series sin reps en vez de dar error (guardar a medias).
  // finishAfter: tras guardar con éxito, cierra la sesión y enseña el cierre.
  function handleSave(opts: { partial?: boolean; finishAfter?: boolean } = {}) {
    if (state.status !== "ready" || !formTarget || savingRef.current) {
      return;
    }

    setFormError(null);

    const rows = opts.partial
      ? formRows.map((row) => ({
          ...row,
          // Con bajadas hechas y la serie sin reps se avisa, no se pierden.
          sets: row.sets.filter((s) => s.reps.trim() !== "" || hasDoneDrops(s)),
        }))
      : formRows;

    // Red de seguridad: pese a equalizeSupersetRounds (en buildDraft) y al
    // picker de super-serie de entreno libre bloqueando solapes, cualquier
    // superset_group que en este momento cubra menos de 2 exercise_id
    // distintos (entre las filas que de verdad van a mandar series) se anula
    // a null aquí en vez de dejar que el backend lo rechace con un 400 que el
    // usuario no sabría interpretar.
    const validGroups = validSupersetGroups(
      rows.map((row) => ({
        exerciseId: row.exercise.exercise_id,
        group: row.exercise.superset_group,
        hasSets: row.sets.length > 0,
      }))
    );

    const sets: WorkoutSetCreate[] = [];
    let order = 0;

    for (const row of rows) {
      // Un ejercicio se puede saltar del todo (máquina ocupada, etc.) quitando
      // todas sus series -- si no quedó ninguna, no hay nada que validar ni
      // que mandar por este ejercicio.
      if (row.sets.length === 0) {
        continue;
      }

      for (let i = 0; i < row.sets.length; i++) {
        const draft = row.sets[i];
        const unit = row.exercise.unit;
        const weight = loadOf(draft, unit, state.latestBodyWeight) ?? (unit === "bw" ? 0 : null);
        const reps = Number(draft.reps);

        if (weight === null) {
          setFormError(
            `Peso inválido en "${row.exercise.exercise_name}", ${setLabels(row.sets)[i]}.`
          );
          return;
        }

        if (draft.reps.trim() === "" || !Number.isInteger(reps) || reps < 0) {
          setFormError(
            `Reps inválidas en "${row.exercise.exercise_name}", ${setLabels(row.sets)[i]}.`
          );
          return;
        }

        const group = row.exercise.superset_group;

        const main: WorkoutSetCreate = {
          exercise_id: row.exercise.exercise_id,
          weight,
          reps,
          order: order++,
          ...setupFields(draft, row.exercise),
          rest_seconds: draft.restSeconds ?? null,
          effort: draft.warmup ? null : (draft.effort ?? null),
          ...planFields(draft, unit),
          is_warmup: draft.warmup ?? false,
          superset_group: group != null && validGroups.has(group) ? group : null,
        };
        const drops = dropSets(draft, main, state.latestBodyWeight);
        if (drops === null) {
          setFormError(
            `Bajada inválida en "${row.exercise.exercise_name}", ${setLabels(row.sets)[i]}.`
          );
          return;
        }
        sets.push(main, ...drops);
        order += drops.length;
      }
    }

    if (sets.length === 0) {
      setFormError("Añade al menos una serie antes de guardar.");
      return;
    }

    savingRef.current = true;
    setSaving(true);
    // Se usa la fecha que ya devolvió /today (no se recalcula "hoy" en el momento
    // de guardar) para que fecha y rutina no puedan desincronizarse si la app
    // queda abierta justo a caballo de medianoche. El routine_id, en cambio, sale
    // de formTarget -- puede ser distinto al de /today si esto es un "otro entreno".
    touch();
    const trimmedNotes = notes.trim();
    // Duración de ESTE entreno: desde que empezó la sesión o desde el guardado
    // anterior, no desde el inicio de la sesión entera. segmentStartRef ya
    // descuenta las pausas (se desplaza al reanudar); si ahora mismo está en
    // pausa, el final es el instante de la pausa.
    const segmentStart = segmentStartRef.current ?? sessionStartedAt;
    const endAt = pausedAt ?? sessionEnd(Date.now(), lastSetAt);
    const durationSeconds =
      segmentStart === null ? null : Math.max(0, Math.round((endAt - segmentStart) / 1000));
    // Para "Guardar como rutina": series hechas por ejercicio (las que tienen reps).
    const routineExercises = buildRoutineExercises(rows);
    const wasFree = formTarget.routineId === null;
    // El mismo id en cada reintento de este entreno (se guarda con el borrador).
    const saveId = clientId ?? newClientId();
    if (clientId === null) {
      persistNow();
      setClientId(saveId);
    }
    createWorkout({
      client_id: saveId,
      date: draftKeyRef.current?.split("|")[0] ?? state.data.date,
      routine_id: formTarget.routineId,
      notes: trimmedNotes === "" ? null : trimmedNotes,
      duration_seconds: durationSeconds,
      gym_id: gymId,
      sets,
    })
      .then((workout) => {
        haptic.success();
        // Escritura inmediata del borrador (ver persistNow en SessionContext).
        persistNow();
        const distinctExercises = new Set(sets.map((s) => s.exercise_id)).size;
        const minutes = durationSeconds === null ? 0 : Math.round(durationSeconds / 60);
        segmentStartRef.current = endAt;
        const named = workoutLabel(workout, state.routines, new Map(state.exercises.map((e) => [e.id, e])));
        // La rutina pudo borrarse a mitad de sesión: su nombre sigue en el formulario.
        const title = formTarget.routineName ?? named.title;
        const label = `${title} — ${distinctExercises} ejercicio${
          distinctExercises === 1 ? "" : "s"
        }${minutes >= 1 ? ` · ${minutes} min` : ""}${workout.pending ? " · pendiente de subir" : ""}`;
        setSavedSummaries((prev) => [...prev, { workoutId: workout.id, label }]);
        setSubmitted(true);
        setClientId(null);
        setExpandedAfterSave(new Set());
        lastSubmittedSnapshotRef.current = { formTarget, formRows, notes: trimmedNotes };

        const { sets: setCount, volumeKg } = workoutStats(workout);
        const closing: Closing = {
          workoutId: workout.id,
          routineId: formTarget.routineId,
          title,
          free: wasFree ? named.free : null,
          figure: named.figure,
          date: workout.date,
          sets: setCount,
          volumeKg,
          durationSeconds,
          pending: workout.pending ?? false,
          records: closingRecords(rows, state.bestWeights, state.latestBodyWeight),
        };

        if (opts.finishAfter) {
          // El háptico de éxito ya sonó; cierra la sesión sin el "medio" de Terminar.
          const close = () => showClosing(closing);
          // Sin conexión no se puede crear la rutina: se cierra sin preguntar.
          if (wasFree && !workout.pending && routineExercises.length > 0) {
            // Entreno libre: antes de cerrar, ofrece guardarlo como rutina
            // (guardar o declinar, ambos continúan el cierre).
            openRoutinePrompt(routineExercises, close);
          } else {
            close();
          }
        } else {
          // Guardar sin terminar: que no suene el aviso de descanso de la última serie.
          skipRest();
          lastClosingRef.current = closing;
          handleLogAnother();
        }
      })
      .catch((error: Error) => {
        setFormError(error.message);
      })
      .finally(() => {
        savingRef.current = false;
        setSaving(false);
      });
  }

  // Badges de PR de toda la sesión a la vez (necesita ver todas las series para
  // marcar solo la mejor por ejercicio, no cada una contra el histórico).
  const prBySetId =
    state.status === "ready"
      ? computePrFlags(
          formRows.map((row) => ({
            exerciseId: row.exercise.exercise_id,
            unit: row.exercise.unit,
            equipment: row.exercise.equipment,
            sets: row.sets,
          })),
          state.bestWeights,
          state.latestBodyWeight
        )
      : new Map<number, PrFlags>();

  // Siguiente serie pendiente, en el orden del formulario (las super-series alternan).
  const editing = state.status === "ready" && !skipped && !submitted;
  const pending = editing ? findNextSet(formRows) : null;
  const nextSet = pending && {
    name: pending.row.exercise.exercise_name,
    detail: pending.warmup ? "Calentamiento" : `Serie ${pending.setNumber} de ${pending.setTotal}`,
  };
  const allDone = editing && pending === null && formRows.some((r) => r.sets.length > 0);

  return (
    <SafeAreaView style={styles.container} edges={["bottom"]}>
      {state.status === "loading" && <ScreenLoading />}

      {state.status === "error" && <ScreenError message={state.message} onRetry={load} />}

      {state.status === "ready" && (
        <KeyboardAvoidingView
          style={styles.container}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          keyboardVerticalOffset={0}
        >
          <SessionBar
            startedAt={sessionStartedAt}
            restEndAt={restEndAt}
            onRestAdjust={adjustRest}
            onRestSkip={skipRest}
            lastSetAt={lastSetAt}
            onRestDuration={setRestDuration}
            pausedAt={pausedAt}
            onTogglePause={() => {
              haptic.light();
              if (pausedAt === null) {
                pauseSession();
              } else {
                resumeSession();
              }
            }}
            onComplete={() => handleComplete()}
            onStop={handleStopSession}
            next={nextSet}
            allDone={allDone}
            settled={submitted || skipped}
          />
          {/* Bajo la barra fija: "Guardar" se pulsa desde cualquier punto de la lista. */}
          {formError && (
            <View style={styles.formError} accessibilityRole="alert">
              <Txt variant="subhead" tone="danger">
                {formError}
              </Txt>
            </View>
          )}
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <OfflineBanner />
            <Txt variant="title1">{headerRoutineName(formTarget, state.data)}</Txt>
            {submitted ? null : (
              <GymChips gyms={gyms ?? []} value={gymId} onChange={setGymId} disabled={saving} />
            )}

            {state.data.exercises.length === 0 && formRows.length === 0 && (
              <Txt variant="subhead" tone="secondary">
                Hoy no toca ninguna rutina.
              </Txt>
            )}

            {/* Día de descanso (o picker cancelado): sin formulario no había forma
                de abrir el selector, así que se ofrece aquí. */}
            {!skipped && formRows.length === 0 && (
              <Card>
                <Button
                  title="Elegir ejercicios o una rutina"
                  variant="filled"
                  size="large"
                  fullWidth
                  onPress={handleLogAnother}
                />
              </Card>
            )}

            {/* Resumen de entrenos ya guardados hoy. Se muestra siempre que haya
                alguno -- también tras guardar el último, no solo mientras se
                rellena el siguiente -- si no, guardar un segundo entreno hacía
                desaparecer de la pantalla la constancia del primero. */}
            {savedSummaries.length > 0 && (
              <Card>
                {savedSummaries.map((s) => (
                  <View key={s.workoutId} style={styles.summaryRow}>
                    <Icon name="check" size={18} color={colors.success} />
                    <Txt variant="subhead" style={{ flex: 1 }}>
                      {s.label}
                    </Txt>
                  </View>
                ))}
              </Card>
            )}

            {/* El usuario descartó explícitamente el entreno pre-rellenado (o el
                que estaba montando) sin guardarlo -- en vez del formulario, solo
                un aviso y la puerta abierta a elegir algo con el mismo picker de
                "Loguear otro entreno". */}
            {skipped && (
              <Card>
                <Txt variant="subhead" tone="secondary">
                  Entreno descartado.
                </Txt>
                <Button
                  title="Elegir un entreno"
                  variant="filled"
                  size="large"
                  fullWidth
                  onPress={handleLogAnother}
                />
              </Card>
            )}

            {!skipped &&
              groupBySuperset(
                formRows.map((row, index) => ({ row, index })),
                (entry) => entry.row.exercise.superset_group
              ).map((entry) => {
                if (entry.type === "single") {
                  const { row, index: exerciseIndex } = entry.item;
                  const rKey = rowKey(row, exerciseIndex);
                  const collapseKey = rKey;
                  const collapsed = isCollapsedAfterSave(collapseKey);
                  return (
                    // Una rutina puede repetir el mismo ejercicio (p.ej. press
                    // banca pesado + press banca ligero), así que exercise_id
                    // solo no es una key única -- se combina con la posición.
                    <Card key={rKey}>
                      <View style={styles.cardHeader}>
                        <Pressable
                          onPress={() => toggleAfterSave(collapseKey)}
                          disabled={!submitted}
                          accessibilityRole={submitted ? "button" : undefined}
                          accessibilityState={submitted ? { expanded: !collapsed } : undefined}
                          style={styles.cardTitle}
                        >
                          <View style={{ flex: 1 }}>
                            <Txt variant="title3">{row.exercise.exercise_name}</Txt>
                            {collapsed ? null : (
                              <EquipmentLine unit={row.exercise.unit} equipment={row.exercise.equipment} />
                            )}
                          </View>
                          {submitted ? (
                            <Icon
                              name={collapsed ? "expand" : "collapse"}
                              size={14}
                              color={colors.labelSecondary}
                            />
                          ) : null}
                        </Pressable>
                        {!collapsed ? (
                          <ExerciseMenu
                            name={row.exercise.exercise_name}
                            unit={row.exercise.unit}
                            equipment={row.exercise.equipment}
                            onChangeSetup={(setup, close) => askRowSetup(exerciseIndex, setup, close)}
                            onRemove={() => removeExercise(exerciseIndex)}
                            plan={exercisePlan(exerciseIndex)}
                            superset={exerciseSuperset(exerciseIndex)}
                            disabled={submitted || saving}
                          />
                        ) : null}
                      </View>

                      {!collapsed && (
                        <>
                          {row.sets.map((setDraft, setIndex) => (
                            <SetRow
                              key={setDraft.id}
                              label={setLabels(row.sets)[setIndex]}
                              mark={setMarks(row.sets)[setIndex]}
                              warmup={setDraft.warmup}
                              onToggleWarmup={() =>
                                updateSet(exerciseIndex, setIndex, { warmup: !setDraft.warmup })
                              }
                              unit={row.exercise.unit}
                              equipment={row.exercise.equipment}
                              weight={setDraft.weight}
                              extra={setDraft.extra}
                              reps={setDraft.reps}
                              bodyWeightKg={state.latestBodyWeight}
                              editable={!submitted && !saving}
                              onChangeWeight={(text) =>
                                updateSet(exerciseIndex, setIndex, { weight: text })
                              }
                              onChangeExtra={(extra) => updateSet(exerciseIndex, setIndex, { extra })}
                              onChangeReps={(text) =>
                                updateSet(exerciseIndex, setIndex, { reps: text })
                              }
                              onRemove={
                                submitted ? undefined : () => removeSet(exerciseIndex, setIndex)
                              }
                              flags={prBySetId.get(setDraft.id) ?? NO_PR}
                              hint={hints.get(setDraft.id)}
                              target={setDraft.target}
                              restSeconds={setDraft.restSeconds}
                              onChangeRest={(restSeconds) =>
                                updateSet(exerciseIndex, setIndex, { restSeconds })
                              }
                              effort={setDraft.effort}
                              askEffort={lastDoneIndex(row.sets) === setIndex}
                              onChangeEffort={(effort) => updateSet(exerciseIndex, setIndex, { effort })}
                              drops={setDraft.drops}
                              onChangeDrops={(drops) => updateSet(exerciseIndex, setIndex, { drops })}
                              newDrop={
                                lastDoneIndex(row.sets) === setIndex
                                  ? () => newDrop(row.sets, setIndex, nextSetId)
                                  : undefined
                              }
                            />
                          ))}

                          {!submitted && (
                            <Button
                              title="Añadir serie"
                              icon="plus"
                              variant="tinted"
                              fullWidth
                              disabled={saving}
                              onPress={() => addSet(exerciseIndex)}
                            />
                          )}
                        </>
                      )}
                    </Card>
                  );
                }

                const indices = entry.items.map((it) => it.index);
                const members = entry.items.map((it) => ({
                  key: rowKey(it.row, it.index),
                  exerciseId: it.row.exercise.exercise_id,
                  name: it.row.exercise.exercise_name,
                  unit: it.row.exercise.unit,
                  equipment: it.row.exercise.equipment,
                  sets: it.row.sets,
                  plan: exercisePlan(it.index),
                }));

                return (
                  <SupersetBlock
                    key={`group-${entry.groupId}`}
                    members={members}
                    disabled={submitted || saving}
                    latestBodyWeight={state.latestBodyWeight}
                    onChangeSetup={(memberIndex, setup) => askRowSetup(indices[memberIndex], setup)}
                    onChangeSet={(memberIndex, roundIndex, patch) =>
                      updateSet(indices[memberIndex], roundIndex, patch)
                    }
                    onSeparate={() => separateSuperset(entry.groupId)}
                    onAddRound={() => addRoundToGroup(indices)}
                    onRemoveRound={(roundIndex) => removeRoundFromGroup(indices, roundIndex)}
                    prBySetId={prBySetId}
                    hints={hints}
                    nextId={nextSetId}
                    collapsed={isCollapsedAfterSave(`group-${entry.groupId}`)}
                    onToggleCollapse={
                      submitted ? () => toggleAfterSave(`group-${entry.groupId}`) : undefined
                    }
                  />
                );
              })}

            {/* Añadir otro ejercicio en cualquier momento mientras se rellena. */}
            {!skipped && !submitted && formRows.length > 0 && (
              <Button
                title="Añadir ejercicio"
                icon="plus"
                variant="tinted"
                size="large"
                fullWidth
                disabled={saving}
                onPress={openAddExercise}
              />
            )}

            {!skipped && formRows.length > 0 && (!submitted || notes.trim() !== "") && (
              <Card>
                <Txt variant="title3">Sensaciones</Txt>
                <TextField
                  multiline
                  placeholder="¿Cómo te sentiste? (opcional)"
                  value={notes}
                  editable={!submitted && !saving}
                  maxLength={2000}
                  onChangeText={setNotes}
                />
              </Card>
            )}


            {!skipped && formRows.length > 0 && (
              <View style={styles.actions}>
                {submitted ? (
                  // El resumen de arriba (savedSummaries) ya deja constancia de que
                  // este entreno se guardó, como último ítem de la lista -- no hace
                  // falta repetirlo aquí también.
                  <>
                    {/* Entreno libre ya guardado: ofrece convertirlo en rutina.
                        Declinar = no tocar nada (no se crea nada). */}
                    {formTarget?.routineId === null &&
                    !routineSaved &&
                    buildRoutineExercises(formRows).length > 0 ? (
                      <Button
                        title="Guardar como rutina"
                        variant="tinted"
                        size="large"
                        fullWidth
                        onPress={() => openRoutinePrompt(buildRoutineExercises(formRows))}
                      />
                    ) : null}
                    {routineSaved ? (
                      <Txt variant="subhead" tone="success" style={{ textAlign: "center" }}>
                        Rutina guardada. Ya puedes asignarla en Semana.
                      </Txt>
                    ) : null}
                    <Button
                      title="Hacer otro entreno"
                      variant="filled"
                      size="large"
                      fullWidth
                      onPress={handleLogAnother}
                    />
                  </>
                ) : (
                  <>
                    <Button
                      title={saving ? "Guardando..." : "Guardar entreno"}
                      variant="filled"
                      size="large"
                      fullWidth
                      onPress={() => handleComplete()}
                      disabled={saving}
                    />
                    <Button
                      title="Guardar y hacer otro"
                      variant="tinted"
                      fullWidth
                      onPress={() => handleComplete(true)}
                      disabled={saving}
                    />
                    {/* "Cancelar" (volver a lo último guardado) solo tiene
                        sentido si ya hay algo guardado hoy a lo que volver;
                        si es el primer entreno del día, en su lugar se ofrece
                        "Quitar" para descartarlo sin más. Mutuamente
                        excluyentes, nunca se muestran los dos a la vez. */}
                    {savedSummaries.length > 0 ? (
                      <Button
                        title="Cancelar"
                        variant="plain"
                        fullWidth
                        onPress={handleCancelAnother}
                        disabled={saving}
                      />
                    ) : (
                      <Button
                        title="Descartar entreno"
                        variant="plainDestructive"
                        fullWidth
                        onPress={handleSkipToday}
                        disabled={saving}
                      />
                    )}
                  </>
                )}
              </View>
            )}
          </ScrollView>

          {/* Un único Modal para todos los pasos de "Loguear otro entreno" -- ver
              comentario en la declaración de pickerStep. */}
          <Sheet
            visible={pickerStep !== null}
            title={
              pickerStep === "plan" && planRow
                ? planRow.exercise.exercise_name
                : pickerStep
                  ? PICKER_TITLES[pickerStep]
                  : ""
            }
            onClose={() =>
              setPickerStep(
                pickerStep === "free-superset" ? "exercises" : pickerStep === "add-superset" ? "add" : null
              )
            }
          >
            {pickerStep === "target" && (
              <>
                <ScrollView style={styles.list}>
                  <PickerOption
                    title="Entreno libre (ejercicios sueltos)"
                    emphasis
                    onPress={chooseFreeForAnother}
                  />
                  {state.routines.map((routine) => (
                    <PickerOption
                      key={routine.id}
                      title={routine.name}
                      onPress={() => chooseRoutineForAnother(routine)}
                    />
                  ))}
                </ScrollView>
                <SheetActions onCancel={() => setPickerStep(null)} />
              </>
            )}

            {pickerStep === "exercises" && (
              <>
                <ExercisePickerList
                  exercises={state.exercises}
                  query={freeExerciseQuery}
                  onQueryChange={setFreeExerciseQuery}
                  onCreated={appendCreatedExercise}
                  onUpdated={replaceUpdatedExercise}
                  renderItem={(exercise) => {
                    // Solo indicativo: ya forma parte de un bloque de super-serie.
                    const inBlock = freeSupersetBlocks.some((b) =>
                      b.exerciseIds.includes(exercise.id)
                    );
                    return (
                      <PickerOption
                        title={inBlock ? `${exercise.name} · Super-serie` : exercise.name}
                        hint={secondaryHint(exercise)}
                        selected={freeSelection.includes(exercise.id)}
                        onPress={() => toggleFreeExercise(exercise.id)}
                      />
                    );
                  }}
                />
                <Button title="Super-serie" icon="plus" variant="plain" onPress={openFreeSupersetPicker} />
                <SheetActions
                  onCancel={() => setPickerStep(null)}
                  done={{ count: freeSelection.length, min: 1, onPress: confirmFreeSelection }}
                />
              </>
            )}

            {pickerStep === "plan" && planRow && (
              <>
                <Txt variant="subhead" tone="secondary" style={{ marginBottom: space.md }}>
                  {PICKER_TITLES.plan}
                  {planQueue.length > 1 ? ` Quedan ${planQueue.length} ejercicios.` : ""}
                </Txt>
                <PlanForm
                  key={planQueue[0]}
                  initial={planDraft(planRow.sets)}
                  firstTime={neverDone(planRow.exercise)}
                  skipLabel="Sin objetivo"
                  onSkip={() => askPlans(planQueue.slice(1))}
                  onDone={(plan) => {
                    setPlan(planQueue[0], plan);
                    askPlans(planQueue.slice(1));
                  }}
                />
              </>
            )}

            {pickerStep === "add" && (
              <>
                <ExercisePickerList
                  exercises={state.exercises}
                  query={addExerciseQuery}
                  onQueryChange={setAddExerciseQuery}
                  onCreated={handleCreatedInAdd}
                  onUpdated={replaceUpdatedExercise}
                  renderItem={(exercise) => (
                    <PickerOption
                      title={exercise.name}
                      hint={secondaryHint(exercise)}
                      onPress={() => addExerciseToForm(exercise)}
                    />
                  )}
                />
                <Button title="Super-serie" icon="plus" variant="plain" onPress={openAddSupersetPicker} />
                <SheetActions onCancel={() => setPickerStep(null)} />
              </>
            )}

            {/* Paso anidado dentro de "exercises" (o de "add", a mitad de entreno): elige, de todos los
                ejercicios, los de un bloque de super-serie. Al confirmar o
                cerrar vuelve a "exercises". */}
            {(pickerStep === "free-superset" || pickerStep === "add-superset") && (
              <>
                <ExercisePickerList
                  exercises={state.exercises}
                  query={freeSupersetQuery}
                  onQueryChange={setFreeSupersetQuery}
                  onCreated={appendCreatedExercise}
                  onUpdated={replaceUpdatedExercise}
                  renderItem={(exercise) => {
                    const selected = freeSupersetSelection.includes(exercise.id);
                    // Uno de un bloque anterior no puede entrar en otro -- ver
                    // alreadyGroupedFreeExerciseIds.
                    const alreadyGrouped =
                      !selected && alreadyGroupedFreeExerciseIds().has(exercise.id);
                    return (
                      <PickerOption
                        title={alreadyGrouped ? `${exercise.name} · ya en otro bloque` : exercise.name}
                        hint={secondaryHint(exercise)}
                        selected={selected}
                        disabled={alreadyGrouped}
                        onPress={() => toggleFreeSupersetExercise(exercise.id)}
                      />
                    );
                  }}
                />
                <SheetActions
                  onCancel={() => setPickerStep(pickerStep === "add-superset" ? "add" : "exercises")}
                  done={{
                    count: freeSupersetSelection.length,
                    min: 2,
                    onPress: pickerStep === "add-superset" ? confirmAddSuperset : confirmFreeSuperset,
                  }}
                />
              </>
            )}
          </Sheet>

          {/* Hoja "Guardar como rutina": nombre editable (por defecto "Rutina
              libre"). Tocar fuera o "Ahora no" declina sin crear nada. Es un
              Modal propio con TextField en vez de Alert.prompt porque ese solo
              existe en iOS (no en Android ni en la vista web). */}
          <Modal
            visible={routinePrompt !== null}
            transparent
            animationType="slide"
            onRequestClose={dismissRoutinePrompt}
          >
            <Pressable accessible={false} style={styles.modalBackdrop} onPress={dismissRoutinePrompt}>
              <KeyboardAvoidingView
                style={styles.avoider}
                behavior={Platform.OS === "ios" ? "padding" : undefined}
                keyboardVerticalOffset={0}
              >
                <Pressable accessible={false} style={[styles.modalCard, { gap: space.md }]} onPress={() => {}}>
                  <Txt variant="title3">
                    Guardar como rutina
                  </Txt>
                  <Txt variant="subhead" tone="secondary">
                    {routinePrompt?.exercises.length ?? 0} ejercicio
                    {routinePrompt?.exercises.length === 1 ? "" : "s"}, con las series que has hecho
                    como objetivo.
                  </Txt>
                  <TextField
                    value={routineName}
                    onChangeText={setRoutineName}
                    placeholder="Nombre de la rutina"
                    maxLength={80}
                    editable={!routineSaving}
                    autoCapitalize="sentences"
                    returnKeyType="done"
                    onSubmitEditing={confirmSaveRoutine}
                  />
                  {routineError ? (
                    <Txt variant="subhead" tone="danger">
                      {routineError}
                    </Txt>
                  ) : null}
                  <Button
                    title={routineSaving ? "Guardando..." : "Guardar rutina"}
                    variant="filled"
                    size="large"
                    fullWidth
                    disabled={routineSaving}
                    onPress={confirmSaveRoutine}
                  />
                  <Button
                    title="Ahora no"
                    variant="plain"
                    fullWidth
                    disabled={routineSaving}
                    onPress={dismissRoutinePrompt}
                  />
                </Pressable>
              </KeyboardAvoidingView>
            </Pressable>
          </Modal>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  formError: {
    paddingHorizontal: space.xxl,
    paddingVertical: space.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.danger,
  },
  content: {
    paddingHorizontal: space.xxl,
    paddingTop: space.lg,
    paddingBottom: space.xxxl * 2,
    gap: space.xxl,
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  cardTitle: { flex: 1, flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: TOUCH },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
  },
  actions: {
    gap: space.sm,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: SCRIM,
    justifyContent: "flex-end",
  },
  // Ver comentario equivalente en RoutinesScreen.tsx: el tope de altura debe
  // vivir en el padre con altura definida (KeyboardAvoidingView, hijo directo
  // de modalBackdrop que sí tiene flex: 1), no en modalCard -- ahí el % nunca
  // se resolvía y la tarjeta crecía sin límite real.
  // 92% (no 70%): con el teclado abierto, KeyboardAvoidingView resta su altura
  // de este tope y con 70% no quedaba sitio para la lista de resultados.
  avoider: {
    maxHeight: "92%",
  },
  modalCard: {
    ...sheetSurface(colors),
    padding: space.xxl,
    flexShrink: 1,
  },
  list: {
    flexShrink: 1,
  },
}));
