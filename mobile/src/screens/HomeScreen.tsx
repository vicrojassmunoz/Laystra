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
import DaySheet from "../components/DaySheet";
import { EmptyMedallion, Medallion, Scene } from "../components/Figures";
import Frieze from "../components/Frieze";
import OfflineBanner from "../components/OfflineBanner";
import SessionClock from "../components/SessionClock";
import UpdateBanner from "../components/UpdateBanner";
import PressableScale from "../components/ui/PressableScale";
import ProgressBar from "../components/ui/ProgressBar";
import { ScreenError, ScreenLoading } from "../components/ui/Screen";
import Txt from "../components/ui/Txt";
import { haptic } from "../motion/motion";
import { orNull } from "../offline/net";
import { useOfflineStatus } from "../offline/status";
import { SessionChoice, useSession } from "../session/SessionContext";
import { TOUCH, makeStyles, space } from "../theme/theme";
import { Goal } from "../types/goal";
import { HabitProgress } from "../types/habit";
import { Routine } from "../types/routine";
import { ScheduleEntry } from "../types/schedule";
import { WaterDay } from "../types/water";
import { Workout } from "../types/workout";
import { countdownLabel, daysUntil, nextEvent } from "../utils/events";
import { figureFor } from "../utils/figure";
import { syncHabitReminders } from "../utils/habitReminders";
import { WeekDay, buildWeek } from "../utils/homeWeek";
import { formatSteps, stepsGoalFrom } from "../utils/steps";
import { useOnNewDay } from "../utils/useOnNewDay";
import { useSteps } from "../utils/useSteps";
import { num } from "../utils/format";
import { formatMl } from "../utils/water";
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
  head: { paddingHorizontal: space.xxl, paddingTop: space.sm, paddingBottom: space.lg, gap: space.xs },
  cta: {
    minHeight: 60,
    paddingHorizontal: space.xxl,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.label,
  },
  link: { minHeight: TOUCH, alignItems: "center", justifyContent: "center" },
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
  block: { paddingTop: space.xxl },
  dayBlock: { paddingBottom: space.xxl },
  blockHead: {
    minHeight: TOUCH,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.md,
    paddingHorizontal: space.xxl,
  },
  week: { flexDirection: "row", paddingHorizontal: space.md, paddingTop: space.xs },
  day: { flex: 1 },
  dayBox: { alignItems: "center", gap: space.xs },
  today: { borderBottomWidth: 3, borderBottomColor: colors.tint },
  notToday: { borderBottomWidth: 3, borderBottomColor: "transparent" },
  line: {
    minHeight: 50,
    justifyContent: "center",
    gap: space.sm,
    paddingVertical: space.md,
    marginHorizontal: space.xxl,
  },
  lineRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.md },
  lineText: { flexShrink: 1 },
  pressed: { opacity: 0.6 },
}));

function shortDate(d: Date): string {
  const text = `${DAY_NAMES[(d.getDay() + 6) % 7]} ${d.getDate()}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const ratio = (n: number, goal: number) => (goal > 0 ? n / goal : 0);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// Título de bloque con su enlace: dice qué hay detrás de lo que viene debajo.
function BlockHead({ title, action, onPress }: { title: string; action: string; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${action}`}
      style={({ pressed }) => [styles.blockHead, pressed && styles.pressed]}
    >
      <Txt variant="title2" style={styles.lineText}>
        {title}
      </Txt>
      <Txt weight="700">{action}</Txt>
    </Pressable>
  );
}

// Lo de hoy: nombre, dato y, si tiene objetivo, la barra que se va llenando.
function Line({
  label,
  value,
  progress,
  onPress,
}: {
  label: string;
  value?: string;
  progress?: number;
  onPress?: () => void;
}) {
  const styles = useStyles();
  const content = (
    <>
      <View style={styles.lineRow}>
        <Txt variant="title3" style={styles.lineText}>
          {label}
        </Txt>
        {value ? (
          <Txt weight="700" numeric style={styles.lineText}>
            {value}
          </Txt>
        ) : null}
      </View>
      {progress !== undefined ? <ProgressBar value={progress} height={12} /> : null}
    </>
  );
  if (!onPress) {
    return <View style={styles.line}>{content}</View>;
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}, ${value}` : label}
      style={({ pressed }) => [styles.line, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
}

// Tocar un día que aún se puede cambiar abre su hoja; uno pasado o ya entrenado, Semana.
function WeekStrip({ days, onDay }: { days: WeekDay[]; onDay: (day: WeekDay) => void }) {
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const size = Math.min(56, Math.floor((width - 2 * space.md) / 7) - 4);
  return (
    <View style={styles.week}>
      {days.map((d) => (
        <PressableScale
          key={d.day}
          onPress={() => onDay(d)}
          accessibilityRole="button"
          accessibilityLabel={`${DAY_NAMES[d.day]}, ${STATUS_NAMES[d.status]}`}
          hitSlop={0}
          style={styles.day}
          boxStyle={styles.dayBox}
        >
          {d.figure ? (
            <Medallion figure={d.figure} size={size} opacity={d.status === "planned" ? 0.62 : 1} />
          ) : (
            <EmptyMedallion size={size} />
          )}
          <View style={d.isToday ? styles.today : styles.notToday}>
            <Txt variant="subhead" weight="700" maxFontSizeMultiplier={1.3}>
              {DAY_LABELS[d.day]}
            </Txt>
          </View>
        </PressableScale>
      ))}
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
    ])
      .then(([schedule, workouts, water, routines, today, habits, goals]) => {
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
  const doneToday = workouts.filter((w) => w.date === todayIso);
  const lastDone = doneToday.find((w) => w.routine_id !== null) ?? doneToday[0];
  const planned = routineById(state.todayRoutineId);
  const stepsGoal = stepsGoalFrom(habits);
  const habitsDone = habits?.filter((h) => h.done).length ?? 0;
  const event = goals ? nextEvent(goals, todayIso) : null;

  const link = (title: string, onPress: () => void) => (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.link, pressed && styles.pressed]}
    >
      <Txt weight="700">{title}</Txt>
    </Pressable>
  );
  const head = (title: string, detail?: ReactNode) => (
    <View style={styles.head}>
      <Txt variant="largeTitle" accessibilityRole="header">
        {title}
      </Txt>
      {typeof detail === "string" ? <Txt>{detail}</Txt> : detail}
    </View>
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
    const routine = routineById(lastDone.routine_id);
    const stats = workoutStats(lastDone);
    hero = (
      <>
        {head(
          routine?.name ?? "Entreno libre",
          `Hecho hoy: ${plural(stats.sets, "serie", "series")}, ${num(stats.volumeKg, 0)} kg`
        )}
        <Scene figure={figureFor(routine)} />
        {link("Hacer otro entreno", () => setChoosing(true))}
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
        {link("Hacer otro entreno", () => setChoosing(true))}
      </>
    );
  } else {
    hero = (
      <>
        {head("¿Qué entrenas hoy?")}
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
          hitSlop={8}
          style={({ pressed }) => [styles.profile, pressed && styles.pressed]}
        >
          <Txt weight="700">Perfil</Txt>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + space.xxxl }}>
        <View style={styles.banners}>
          <UpdateBanner />
          <OfflineBanner />
        </View>
        {hero}
        <View style={styles.block}>
          <BlockHead title="Semana" action="Planificar" onPress={() => navigation.navigate("Semana")} />
          <WeekStrip
            days={buildWeek(now, schedule, workouts, routines)}
            onDay={(d) =>
              d.date < todayIso || d.status === "done" ? navigation.navigate("Semana") : setPlanningDay(d.day)
            }
          />
        </View>
        <View style={[styles.block, styles.dayBlock]}>
          <BlockHead
            title={shortDate(now)}
            action={doneToday.length > 0 ? plural(doneToday.length, "entreno", "entrenos") : "Ver el día"}
            onPress={() => navigation.navigate("Hoy")}
          />
          <Line
            label="Agua"
            value={water ? `${formatMl(water.total_ml)} de ${formatMl(water.goal_ml)}` : undefined}
            progress={water ? ratio(water.total_ml, water.goal_ml) : undefined}
            onPress={() => navigation.navigate("Agua")}
          />
          {steps.permission === "granted" ? (
            <Line
              label="Pasos del iPhone"
              value={`${formatSteps(steps.today ?? 0)} de ${formatSteps(stepsGoal)}`}
              progress={ratio(steps.today ?? 0, stepsGoal)}
            />
          ) : steps.permission === "denied" || steps.permission === "undetermined" ? (
            <Line label="Pasos del iPhone" value="Activar" onPress={steps.activate} />
          ) : null}
          <Line
            label="Hábitos"
            value={habits ? `${habitsDone} de ${habits.length}` : undefined}
            progress={habits ? ratio(habitsDone, habits.length) : undefined}
            onPress={() => navigation.navigate("Habitos")}
          />
          <Line
            label={event ? event.text : "Eventos"}
            value={event?.target_date ? countdownLabel(daysUntil(event.target_date, todayIso)) : undefined}
            onPress={() => navigation.navigate("Eventos")}
          />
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
