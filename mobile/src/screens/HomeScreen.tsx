import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { ReactNode, useCallback, useRef, useState } from "react";
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { fetchGoals } from "../api/goals";
import { fetchHabitsToday } from "../api/habits";
import { fetchRoutines } from "../api/routines";
import { fetchSchedule } from "../api/schedule";
import { fetchToday, todayIsoDate } from "../api/today";
import { fetchWaterDay } from "../api/water";
import { fetchWorkouts } from "../api/workouts";
import { fetchExercises } from "../api/exercises";
import DaySheet from "../components/DaySheet";
import { RestMedallion, Medallion, Scene } from "../components/Figures";
import Frieze from "../components/Frieze";
import OfflineBanner from "../components/OfflineBanner";
import Avatar from "../components/profile/Avatar";
import SessionClock from "../components/SessionClock";
import UpdateBanner from "../components/UpdateBanner";
import OctagonMark from "../components/ui/OctagonMark";
import PressableScale from "../components/ui/PressableScale";
import Amphora from "../components/Amphora";
import WingedBoot from "../components/WingedBoot";
import ProgressBar from "../components/ui/ProgressBar";
import { ScreenError, ScreenLoading } from "../components/ui/Screen";
import Seal from "../components/ui/Seal";
import Tile from "../components/ui/Tile";
import Txt from "../components/ui/Txt";
import { haptic } from "../motion/motion";
import { orNull } from "../offline/net";
import { useOfflineStatus } from "../offline/status";
import { SessionChoice, useSession } from "../session/SessionContext";
import { TOUCH, makeStyles, pigment, space } from "../theme/theme";
import { Exercise } from "../types/exercise";
import { Goal } from "../types/goal";
import { HabitKind, HabitProgress } from "../types/habit";
import { Routine } from "../types/routine";
import { ScheduleEntry } from "../types/schedule";
import { WaterDay } from "../types/water";
import { Workout } from "../types/workout";
import { countdownLabel, daysUntil, nextEvent } from "../utils/events";
import { figureFor } from "../utils/figure";
import { syncHabitReminders } from "../utils/habitReminders";
import { WeekDay, buildWeek } from "../utils/homeWeek";
import { loadProfileName, loadProfilePhotoUri } from "../utils/profilePhoto";
import { formatSteps, stepsGoalFrom } from "../utils/steps";
import { useOnNewDay } from "../utils/useOnNewDay";
import { useSteps } from "../utils/useSteps";
import { num } from "../utils/format";
import { formatMl } from "../utils/water";
import { workoutLabel } from "../utils/workoutName";
import { workoutStats } from "../utils/workoutSummary";

const DAY_LABELS = ["L", "M", "X", "J", "V", "S", "D"];
const DAY_NAMES = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
const STATUS_NAMES = { done: "entrenado", planned: "preparado", empty: "sin entreno" } as const;

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | {
      status: "ready";
      schedule: ScheduleEntry[];
      workouts: Workout[];
      water: WaterDay | null;
      routines: Routine[];
      todayRoutineId: number | null;
      habits: HabitProgress[] | null;
      goals: Goal[] | null;
      exercises: Exercise[];
    };

const useStyles = makeStyles(({ colors }) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  top: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: space.xxl,
    minHeight: TOUCH,
  },
  profile: { minHeight: TOUCH, justifyContent: "center" },
  banners: { paddingHorizontal: space.lg, gap: space.sm },
  head: { marginHorizontal: space.lg, marginTop: space.sm, marginBottom: space.lg },
  headFace: { flexDirection: "row", alignItems: "center", gap: space.md, padding: space.lg },
  headText: { flex: 1 },
  cta: {
    minHeight: 60,
    paddingHorizontal: space.xxl,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.label,
  },
  another: { marginHorizontal: space.lg, marginTop: space.lg },
  anotherFace: { minHeight: 48, alignItems: "center", justifyContent: "center" },
  picks: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    paddingHorizontal: space.md,
    paddingTop: space.xl,
    rowGap: space.lg,
  },
  // Cinco por fila.
  pick: { width: "20%" },
  pickBox: { alignItems: "center", gap: space.xs, paddingHorizontal: 2 },
  center: { textAlign: "center" },
  weekBox: { marginHorizontal: space.lg, marginTop: space.xxxl },
  week: { flexDirection: "row", paddingHorizontal: space.sm, paddingTop: space.xl, paddingBottom: space.sm },
  // A caballo del borde, como un sello.
  weekSeal: { position: "absolute", top: -16, right: space.md },
  day: { flex: 1 },
  dayBox: { alignItems: "center", gap: space.xs },
  dayLabel: { color: pigment.ivory },
  today: { borderBottomWidth: 3, borderBottomColor: pigment.gold },
  notToday: { borderBottomWidth: 3, borderBottomColor: "transparent" },
  stats: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.xl,
  },
  // Dos por fila; si queda una suelta, la ocupa entera.
  stat: { flexBasis: "45%", flexGrow: 1 },
  statFace: { padding: space.md, minHeight: 104, justifyContent: "space-between", gap: space.sm },
  statFigure: { position: "absolute", right: space.md, top: 0, bottom: 0, justifyContent: "center" },
  statFigureTop: { justifyContent: "flex-start", paddingTop: space.md },
  statFoot: { gap: space.sm },
  // El ancho del ánfora: "de 3 L" baja de línea antes que pisarla.
  besideFigure: { paddingRight: 46 },
  statValue: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: space.xs },
  add: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  marks: { flexDirection: "row", gap: space.xs },
  pressed: { opacity: 0.6 },
}));

function shortDate(d: Date): string {
  const text = `${DAY_NAMES[(d.getDay() + 6) % 7]} ${d.getDate()}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const ratio = (n: number, goal: number) => (goal > 0 ? n / goal : 0);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// Dato de hoy: nombre, cifra y cuánto falta. Dos por fila.
function Stat({
  title,
  value,
  goal,
  accessibilityLabel,
  onPress,
  figure,
  figureOnTop = false,
  children,
}: {
  title: string;
  value?: string;
  goal?: string;
  accessibilityLabel?: string;
  onPress?: () => void;
  // A la derecha, a toda la altura: el ánfora del agua.
  figure?: ReactNode;
  // Arriba, junto al título: la bota de los pasos, ancha por el ala y fina por el pie.
  figureOnTop?: boolean;
  children?: ReactNode;
}) {
  const styles = useStyles();
  return (
    <Tile
      onPress={onPress}
      accessibilityLabel={accessibilityLabel ?? [title, value, goal].filter(Boolean).join(" ")}
      style={styles.stat}
      faceStyle={styles.statFace}
    >
      {figure ? <View style={[styles.statFigure, figureOnTop && styles.statFigureTop]}>{figure}</View> : null}
      <Txt weight="700" numberOfLines={2}>
        {title}
      </Txt>
      <View style={[styles.statFoot, figure && !figureOnTop ? styles.besideFigure : null]}>
        {value ? (
          <View style={styles.statValue}>
            <Txt variant="title2" numeric>
              {value}
            </Txt>
            {goal ? (
              <Txt variant="subhead" tone="secondary">
                {goal}
              </Txt>
            ) : null}
          </View>
        ) : null}
        {children}
      </View>
    </Tile>
  );
}

// Nada que enseñar todavía: la pieza invita a crear el primero.
function Add() {
  const styles = useStyles();
  return (
    <View style={styles.add}>
      <Txt variant="title2">Añadir</Txt>
      <Seal icon="plus" />
    </View>
  );
}

// La semana en una sola pieza. Tocar un día por hacer abre su hoja; uno pasado o ya
// entrenado, el sello o el marco abren Semana.
function WeekPiece({
  days,
  onDay,
  onOpen,
}: {
  days: WeekDay[];
  onDay: (day: WeekDay) => void;
  onOpen: () => void;
}) {
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const size = Math.min(56, Math.floor((width - 2 * (space.lg + space.sm) - 3) / 7) - 4);
  return (
    <View style={styles.weekBox}>
      <Tile tone="glaze" onPress={onOpen} accessible={false} faceStyle={styles.week}>
        {days.map((d) => (
          <PressableScale
            key={d.day}
            onPress={() => onDay(d)}
            accessibilityRole="button"
            accessibilityLabel={`${DAY_NAMES[d.day]}, ${STATUS_NAMES[d.status]}`}
            hitSlop={0}
            scaleTo={0.92}
            style={styles.day}
            boxStyle={styles.dayBox}
          >
            {d.figure ? (
              <Medallion figure={d.figure} size={size} opacity={d.status === "planned" ? 0.62 : 1} onInk />
            ) : (
              <RestMedallion size={size} onInk />
            )}
            <View style={d.isToday ? styles.today : styles.notToday}>
              <Txt variant="subhead" weight="700" maxFontSizeMultiplier={1.3} style={styles.dayLabel}>
                {DAY_LABELS[d.day]}
              </Txt>
            </View>
          </PressableScale>
        ))}
      </Tile>
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel="Planificar la semana"
        hitSlop={8}
        style={({ pressed }) => [styles.weekSeal, pressed && styles.pressed]}
      >
        <Seal icon="edit" gold />
      </Pressable>
    </View>
  );
}

export default function HomeScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { active, hydrated, startedAt, pausedAt, prepareSession, choice, formTarget } = useSession();
  const [state, setState] = useState<State>({ status: "loading" });
  // "Hacer otro entreno": enseña las opciones aunque hoy ya haya algo.
  const [choosing, setChoosing] = useState(false);
  // Día de la semana cuya hoja está abierta.
  const [profile, setProfile] = useState<{ uri: string | null; name: string }>({ uri: null, name: "" });
  const [planningDay, setPlanningDay] = useState<number | null>(null);
  const hasDataRef = useRef(false);
  const { pending, synced } = useOfflineStatus();
  const steps = useSteps();

  const load = useCallback(() => {
    if (!hasDataRef.current) {
      setState({ status: "loading" });
    }
    const todayIso = todayIsoDate();

    // Agua, hábitos y eventos son opcionales: si fallan, Home sigue usable.
    Promise.all([
      fetchSchedule(),
      fetchWorkouts(),
      orNull(fetchWaterDay(todayIso)),
      fetchRoutines(),
      fetchToday().catch(() => null),
      orNull(fetchHabitsToday(todayIso)),
      orNull(fetchGoals()),
      // Para nombrar los entrenos libres; sin ella salen como "Entreno libre".
      orNull(fetchExercises()),
    ])
      .then(([schedule, workouts, water, routines, today, habits, goals, exercises]) => {
        hasDataRef.current = true;
        setState({
          status: "ready",
          schedule,
          workouts,
          water,
          routines,
          todayRoutineId: today?.routine_id ?? null,
          habits,
          goals,
          exercises: exercises ?? [],
        });
        // El agua o los pasos pueden haber cumplido un hábito: cancela el aviso de hoy.
        void syncHabitReminders();
      })
      .catch((error: Error) => {
        if (!hasDataRef.current) {
          setState({ status: "error", message: error.message });
        }
      });
  }, [synced]);

  // Corre cada vez que Home gana foco (no solo al montar), para reflejar
  // workouts logueados o cambios de calendario hechos en otras pantallas.
  useFocusEffect(
    useCallback(() => {
      setChoosing(false);
      load();
      Promise.all([loadProfilePhotoUri(), loadProfileName()])
        .then(([uri, name]) => setProfile({ uri, name }))
        .catch(() => {});
    }, [load])
  );
  useOnNewDay(load);

  // Abre Sesión con el entreno elegido, o vuelve a la que ya está abierta.
  function start(next?: SessionChoice) {
    // Antes de hidratar aún no se sabe si hay un borrador guardado que restaurar.
    if (!hydrated) {
      return;
    }
    if (!active) {
      haptic.light();
      prepareSession(next);
    }
    navigation.navigate("Sesion");
  }

  const cta = (title: string, onPress: () => void) => (
    <PressableScale
      onPress={onPress}
      disabled={!hydrated}
      accessibilityRole="button"
      scaleTo={0.99}
      boxStyle={styles.cta}
    >
      <Txt variant="title3" tone="onTint">
        {title}
      </Txt>
    </PressableScale>
  );
  if (state.status !== "ready") {
    return (
      <View style={styles.root}>
        {state.status === "loading" ? (
          <ScreenLoading />
        ) : (
          <ScreenError message={state.message} onRetry={load} />
        )}
        {/* Sin datos también se puede volver a un entreno a medias. */}
        {active ? (
          <View style={{ paddingBottom: insets.bottom }}>
            {cta("Volver a la sesión", () => start())}
          </View>
        ) : null}
      </View>
    );
  }

  const { schedule, water, routines, habits, goals } = state;
  const now = new Date();
  const todayIso = todayIsoDate();
  // Los entrenos pendientes de subir también cuentan.
  const workouts: Workout[] = [
    ...state.workouts,
    ...pending.map((w, i) => ({
      ...w,
      id: -i - 1,
      sets: w.sets.map((s, j) => ({ ...s, id: -j - 1, workout_id: -i - 1 })),
    })),
  ];
  const routineById = (id: number | null | undefined) => routines.find((r) => r.id === id) ?? null;
  const exerciseById = new Map(state.exercises.map((e) => [e.id, e]));
  const labelOf = (workout: Workout) => workoutLabel(workout, routines, exerciseById);
  const doneToday = workouts.filter((w) => w.date === todayIso);
  const lastDone = doneToday.find((w) => w.routine_id !== null) ?? doneToday[0];
  const planned = routineById(state.todayRoutineId);
  const stepsGoal = stepsGoalFrom(habits);
  // Un hábito integrado desactivado tampoco sale aquí. Sin datos, se enseña.
  const tracks = (kind: HabitKind) => habits === null || habits.some((h) => h.habit.kind === kind);
  const habitsDone = habits?.filter((h) => h.done).length ?? 0;
  const event = goals ? nextEvent(goals, todayIso) : null;

  const another = (
    <Tile onPress={() => setChoosing(true)} style={styles.another} faceStyle={styles.anotherFace}>
      <Txt weight="700">Hacer otro entreno</Txt>
    </Tile>
  );
  // El día es la puerta a Hoy. Con entreno, su nombre manda y la fecha va encima.
  const head = (title?: string, detail?: ReactNode) => (
    <Tile
      onPress={() => navigation.navigate("Hoy")}
      accessibilityLabel={[shortDate(now), title, typeof detail === "string" ? detail : null, "Abrir el día"]
        .filter(Boolean)
        .join(". ")}
      style={styles.head}
      faceStyle={styles.headFace}
    >
      <View style={styles.headText}>
        {title ? <Txt weight="700">{shortDate(now)}</Txt> : null}
        <Txt variant="title1">{title ?? shortDate(now)}</Txt>
        {typeof detail === "string" ? <Txt>{detail}</Txt> : detail}
      </View>
      <Seal icon="chevron" size={40} />
    </Tile>
  );

  let hero: ReactNode;
  if (active) {
    // Recién elegida, puede que Sesión aún no la haya cargado.
    const routine = routineById(choice ? choice.routineId : formTarget?.routineId);
    hero = (
      <>
        {head(
          routine?.name ?? (choice ? null : formTarget?.routineName) ?? "Entreno libre",
          startedAt === null ? (
            "Sesión preparada"
          ) : (
            <View style={{ flexDirection: "row", gap: space.sm }}>
              <Txt>{pausedAt !== null ? "En pausa" : "En marcha"}</Txt>
              <SessionClock startedAt={startedAt} pausedAt={pausedAt} variant="body" />
            </View>
          )
        )}
        <Scene figure={figureFor(routine)} />
        {cta("Volver a la sesión", () => start())}
      </>
    );
  } else if (lastDone && !choosing) {
    const { title, free, figure } = labelOf(lastDone);
    const stats = workoutStats(lastDone);
    hero = (
      <>
        {head(
          title,
          `${free ? "Libre, hecho hoy" : "Hecho hoy"}: ${plural(stats.sets, "serie", "series")}, ${num(stats.volumeKg, 0)} kg`
        )}
        <Scene figure={figure} />
        {another}
      </>
    );
  } else if (planned && !choosing) {
    const sets = planned.exercises.reduce((sum, e) => sum + e.target_sets, 0);
    hero = (
      <>
        {head(
          planned.name,
          `${plural(planned.exercises.length, "ejercicio", "ejercicios")}, ${plural(sets, "serie", "series")}`
        )}
        <Scene figure={figureFor(planned)} />
        {cta("Empezar sesión", () => start({ routineId: planned.id }))}
        {another}
      </>
    );
  } else {
    hero = (
      <>
        {head()}
        <Scene figure="corredor" />
        <View style={styles.picks}>
          {[...routines, null].map((routine) => (
            <PressableScale
              key={routine?.id ?? "libre"}
              onPress={() => start({ routineId: routine?.id ?? null })}
              disabled={!hydrated}
              accessibilityRole="button"
              accessibilityLabel={routine ? `Empezar ${routine.name}` : "Empezar entreno libre"}
              style={styles.pick}
              boxStyle={styles.pickBox}
            >
              <Medallion figure={figureFor(routine)} size={56} />
              <Txt variant="footnote" weight="700" numberOfLines={3} style={styles.center}>
                {routine?.name ?? "Libre"}
              </Txt>
            </PressableScale>
          ))}
        </View>
      </>
    );
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.top}>
        <Txt variant="title2">Laystra</Txt>
        <Pressable
          onPress={() => navigation.navigate("User")}
          accessibilityRole="button"
          accessibilityLabel="Perfil"
          hitSlop={8}
          style={({ pressed }) => [styles.profile, pressed && styles.pressed]}
        >
          <Avatar uri={profile.uri} name={profile.name} size={40} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + space.xxxl }}>
        <View style={styles.banners}>
          <UpdateBanner />
          <OfflineBanner />
        </View>
        {hero}
        <WeekPiece
          days={buildWeek(now, schedule, workouts, routines, (w) => labelOf(w).figure)}
          onOpen={() => navigation.navigate("Semana")}
          onDay={(d) =>
            d.date < todayIso || d.status === "done" ? navigation.navigate("Semana") : setPlanningDay(d.day)
          }
        />
        <View style={styles.stats}>
          {tracks("water") ? (
            <Stat
              title="Agua"
              value={water ? formatMl(water.total_ml) : undefined}
              goal={water ? `de ${formatMl(water.goal_ml)}` : undefined}
              onPress={() => navigation.navigate("Agua")}
              figure={water ? <Amphora level={ratio(water.total_ml, water.goal_ml)} height={68} /> : null}
            />
          ) : null}
          {!tracks("steps") ? null : steps.permission === "granted" ? (
            <Stat
              title="Pasos"
              value={formatSteps(steps.today ?? 0)}
              goal={`de ${formatSteps(stepsGoal)}`}
              figure={<WingedBoot level={ratio(steps.today ?? 0, stepsGoal)} height={48} />}
              figureOnTop
            />
          ) : steps.permission === "denied" || steps.permission === "undetermined" ? (
            <Stat title="Pasos del iPhone" value="Activar" onPress={steps.activate} />
          ) : null}
          <Stat
            title="Hábitos"
            value={habits && habits.length > 0 ? String(habitsDone) : undefined}
            goal={habits && habits.length > 0 ? `de ${habits.length}` : undefined}
            onPress={() => navigation.navigate("Habitos")}
          >
            {!habits ? null : habits.length === 0 ? (
              <Add />
            ) : habits.length <= 5 ? (
              // Una casilla por hábito: se ve cuáles faltan.
              <View style={styles.marks}>
                {habits.map((h) => (
                  <OctagonMark key={h.habit.id} filled={h.done} size={22} />
                ))}
              </View>
            ) : (
              <ProgressBar value={ratio(habitsDone, habits.length)} height={12} />
            )}
          </Stat>
          <Stat
            title={event ? event.text : "Eventos"}
            value={event?.target_date ? countdownLabel(daysUntil(event.target_date, todayIso)) : undefined}
            onPress={() => navigation.navigate("Eventos")}
          >
            {event ? null : <Add />}
          </Stat>
        </View>
        <Frieze onOpen={(to) => navigation.navigate(to)} />
      </ScrollView>
      <DaySheet
        day={planningDay}
        schedule={schedule}
        routines={routines}
        onClose={() => setPlanningDay(null)}
        // Recarga: si es hoy, cambian también el título y la escena.
        onSaved={load}
      />
    </View>
  );
}
