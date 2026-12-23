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
import { Lambda, Medallion, Scene } from "../components/Figures";
import OfflineBanner from "../components/OfflineBanner";
import SessionClock from "../components/SessionClock";
import UpdateBanner from "../components/UpdateBanner";
import PressableScale from "../components/ui/PressableScale";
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
  pick: { width: "33.33%" },
  pickBox: { alignItems: "center", gap: space.sm, paddingHorizontal: space.xs },
  center: { textAlign: "center" },
  week: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: space.lg,
    paddingVertical: space.xl,
  },
  day: { flex: 1, alignItems: "center", gap: space.xs },
  dayFigure: { flexGrow: 0, flexShrink: 0 },
  dayMark: { height: 54, justifyContent: "flex-end", paddingBottom: space.xs },
  today: { borderBottomWidth: 3, borderBottomColor: colors.tint },
  notToday: { borderBottomWidth: 3, borderBottomColor: "transparent" },
  line: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.md,
    minHeight: 50,
    paddingVertical: space.sm,
    marginHorizontal: space.xxl,
    borderTopWidth: 1,
    borderTopColor: colors.separator,
  },
  lineText: { flexShrink: 1 },
  pressed: { opacity: 0.6 },
}));

function shortDate(d: Date): string {
  const text = `${DAY_NAMES[(d.getDay() + 6) % 7]} ${d.getDate()}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// Fila de texto con un dato a la derecha, separada por un filete.
function Line({ label, value, onPress }: { label: string; value?: string; onPress?: () => void }) {
  const styles = useStyles();
  const content = (
    <>
      <Txt style={styles.lineText}>{label}</Txt>
      {value ? (
        <Txt weight="700" numeric style={styles.lineText}>
          {value}
        </Txt>
      ) : null}
    </>
  );
  if (!onPress) {
    return <View style={styles.line}>{content}</View>;
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.line, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
}

function WeekStrip({ days, onPress }: { days: WeekDay[]; onPress: () => void }) {
  const styles = useStyles();
  const { width } = useWindowDimensions();
  // 54 pt mientras quepan junto a los días vacíos (24 pt cada uno).
  const filled = days.filter((d) => d.figure).length;
  const slot = Math.min(58, Math.floor((width - 2 * space.lg - (7 - filled) * 24) / Math.max(filled, 1)));
  const summary = days.map((d) => `${DAY_NAMES[d.day]} ${STATUS_NAMES[d.status]}`).join(", ");
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Tu semana: ${summary}. Abrir Semana`}
      scaleTo={0.98}
      boxStyle={styles.week}
    >
      {days.map((d) => (
        // Los días con figura ocupan más: dos entrenos no parecen una semana vacía.
        <View key={d.day} style={[styles.day, d.figure && [styles.dayFigure, { flexBasis: slot }]]}>
          {d.figure ? (
            <Medallion figure={d.figure} size={slot - 4} dimmed={d.status === "planned"} />
          ) : (
            <View style={styles.dayMark}>
              <Lambda size={16} />
            </View>
          )}
          <View style={d.isToday ? styles.today : styles.notToday}>
            <Txt variant="subhead" weight="700" maxFontSizeMultiplier={1.3}>
              {DAY_LABELS[d.day]}
            </Txt>
          </View>
        </View>
      ))}
    </PressableScale>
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
              <Medallion figure={figureFor(routine)} size={100} />
              <Txt variant="headline" numberOfLines={2} style={styles.center}>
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
        <WeekStrip
          days={buildWeek(now, schedule, workouts, routines)}
          onPress={() => navigation.navigate("Semana")}
        />
        <Line
          label={shortDate(now)}
          value={doneToday.length > 0 ? plural(doneToday.length, "entreno", "entrenos") : "Ver el día"}
          onPress={() => navigation.navigate("Hoy")}
        />
        <Line
          label="Agua"
          value={water ? `${formatMl(water.total_ml)} de ${formatMl(water.goal_ml)}` : undefined}
          onPress={() => navigation.navigate("Agua")}
        />
        {steps.permission === "granted" ? (
          <Line label="Pasos del iPhone" value={`${formatSteps(steps.today ?? 0)} de ${formatSteps(stepsGoal)}`} />
        ) : steps.permission === "denied" || steps.permission === "undetermined" ? (
          <Line label="Pasos del iPhone" value="Activar" onPress={steps.activate} />
        ) : null}
        <Line
          label="Hábitos"
          value={habits ? `${habits.filter((h) => h.done).length} de ${habits.length}` : undefined}
          onPress={() => navigation.navigate("Habitos")}
        />
        <Line
          label={event ? event.text : "Eventos"}
          value={event?.target_date ? countdownLabel(daysUntil(event.target_date, todayIso)) : undefined}
          onPress={() => navigation.navigate("Eventos")}
        />
        <Line label="Progreso" onPress={() => navigation.navigate("Progreso")} />
        <Line label="Historial" onPress={() => navigation.navigate("Historial")} />
        <Line label="Análisis" onPress={() => navigation.navigate("Analisis")} />
        <Line label="Rutinas" onPress={() => navigation.navigate("Rutinas")} />
      </ScrollView>
    </View>
  );
}
