import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useCallback, useRef, useState } from "react";
import { Pressable, View } from "react-native";

import { fetchExercises } from "../api/exercises";
import { fetchRoutines } from "../api/routines";
import { fetchToday, todayIsoDate, TodayResponse } from "../api/today";
import { fetchWaterDay } from "../api/water";
import { fetchWorkouts } from "../api/workouts";
import { orNull } from "../offline/net";
import { useOfflineStatus } from "../offline/status";
import { Medallion, RestMedallion } from "../components/Figures";
import SessionClock from "../components/SessionClock";
import Button from "../components/ui/Button";
import { Card, SectionHeader } from "../components/ui/Card";
import Icon from "../components/ui/Icon";
import FadeInView from "../components/ui/FadeInView";
import PressableScale from "../components/ui/PressableScale";
import Amphora from "../components/Amphora";
import Screen, { ScreenError, ScreenLoading } from "../components/ui/Screen";
import Txt from "../components/ui/Txt";
import { haptic } from "../motion/motion";
import { INACTIVITY_LABEL, useSession } from "../session/SessionContext";
import { makeStyles, space, useTheme, TOUCH } from "../theme/theme";
import { Exercise } from "../types/exercise";
import { Routine } from "../types/routine";
import { WaterDay } from "../types/water";
import { Workout } from "../types/workout";
import { formatDuration } from "../utils/duration";
import { workoutFigure } from "../utils/figure";
import { num } from "../utils/format";
import { formatMl } from "../utils/water";
import { summarizeByExercise, workoutStats } from "../utils/workoutSummary";

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | {
      status: "ready";
      today: TodayResponse;
      routines: Routine[];
      exercises: Exercise[];
      workouts: Workout[]; // solo los de hoy
      water: WaterDay | null;
    };

function longDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const text = new Date(y, m - 1, d).toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const useStyles = makeStyles(({ colors }) => ({
  workoutHead: { flexDirection: "row", alignItems: "center", gap: space.md },
  exerciseBlock: {
    marginTop: space.lg,
    gap: 2,
  },
  toggle: { flexDirection: "row", alignItems: "center", gap: space.xs, minHeight: TOUCH },
  waterTop: { flexDirection: "row", alignItems: "center", gap: space.lg },
}));

// Hoy = resumen del día. Loguear (series, sensaciones, cronómetro) vive en
// "Sesión", que se abre desde aquí y sigue viva si sales a otras pantallas.
export default function HoyScreen() {
  const navigation = useNavigation();
  const styles = useStyles();
  const { colors } = useTheme();
  const { active, hydrated, startedAt, pausedAt, prepareSession, notificationsDenied } =
    useSession();
  const [state, setState] = useState<State>({ status: "loading" });
  const hasDataRef = useRef(false);
  const { pending, synced } = useOfflineStatus();
  // Entrenos de hoy desplegados (ids). Vacío = todos recogidos.
  const [expanded, setExpanded] = useState<Set<number>>(new Set());

  function toggleExpanded(workoutId: number) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(workoutId)) {
        next.delete(workoutId);
      } else {
        next.add(workoutId);
      }
      return next;
    });
  }

  const load = useCallback(() => {
    if (!hasDataRef.current) {
      setState({ status: "loading" });
    }
    const todayIso = todayIsoDate();

    Promise.all([
      fetchToday(),
      fetchRoutines(),
      // Solo para poner nombre a los ejercicios del desplegable; si falla se
      // muestran como "Ejercicio #id" en vez de romper el resumen.
      fetchExercises().catch(() => [] as Exercise[]),
      fetchWorkouts(),
      // El agua es opcional aquí: si falla, el resto del resumen sigue.
      orNull(fetchWaterDay(todayIso)),
    ])
      .then(([today, routines, exercises, workouts, water]) => {
        hasDataRef.current = true;
        setState({
          status: "ready",
          today,
          routines,
          exercises,
          workouts: workouts.filter((w) => w.date === todayIso),
          water,
        });
      })
      .catch((error: Error) => {
        if (!hasDataRef.current) {
          setState({ status: "error", message: error.message });
        }
      });
  }, [synced]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  function openSession() {
    // Antes de hidratar aún no se sabe si hay un borrador guardado que restaurar.
    if (!hydrated) {
      return;
    }
    if (!active) {
      haptic.light();
      // Sesión "preparada": el cronómetro arranca al completar la primera serie.
      prepareSession();
    }
    navigation.navigate("Sesion");
  }

  // Sesión rápida: sin rutina; Sesión abre el selector de ejercicios al entrar.
  function openQuickSession() {
    if (active || !hydrated) {
      return;
    }
    haptic.light();
    prepareSession({ routineId: null });
    navigation.navigate("Sesion");
  }

  if (state.status === "loading") {
    return <ScreenLoading />;
  }
  if (state.status === "error") {
    return <ScreenError message={state.message} onRetry={load} />;
  }

  const { today, routines, exercises, water } = state;
  // Los que aún no han subido también cuentan como entrenos de hoy.
  const workouts = [
    ...state.workouts,
    ...pending
      .filter((w) => w.date === today.date)
      .map((w, i) => ({ ...w, id: -i - 1, sets: w.sets.map((s, j) => ({ ...s, id: -j - 1, workout_id: -i - 1 })) })),
  ];
  const routineById = new Map(routines.map((r) => [r.id, r]));
  const exerciseById = new Map(exercises.map((e) => [e.id, e]));
  const totalVolumeKg = workouts.reduce((sum, w) => sum + workoutStats(w).volumeKg, 0);
  const paused = pausedAt !== null;
  const waterProgress = water && water.goal_ml > 0 ? water.total_ml / water.goal_ml : 0;

  return (
    <Screen contentStyle={{ gap: space.block }}>
      <Txt variant="subhead" tone="secondary">
        {longDate(today.date)}
      </Txt>

      <Card rule={false}>
        {active ? (
          <>
            <Txt
              variant="title3"
              tone={startedAt === null ? "label" : paused ? "warning" : "label"}
            >
              {startedAt === null ? "Sesión preparada" : paused ? "Sesión en pausa" : "Sesión en curso"}
            </Txt>
            {startedAt === null ? (
              <Txt variant="subhead" tone="secondary">
                El cronómetro empieza cuando completes tu primera serie.
              </Txt>
            ) : (
              <SessionClock
                startedAt={startedAt}
                pausedAt={pausedAt}
                variant="largeTitle"
                tone={paused ? "secondary" : "label"}
              />
            )}
            <View style={{ marginTop: space.sm }}>
              <Button
                title="Volver a la sesión"
                variant="filled"
                size="large"
                fullWidth
                onPress={openSession}
              />
            </View>
            {notificationsDenied ? (
              <Txt variant="footnote" tone="warning" style={{ marginTop: space.xs }}>
                Sin permiso de notificaciones: no te avisaré si pasas {INACTIVITY_LABEL} sin
                registrar nada.
              </Txt>
            ) : null}
          </>
        ) : (
          <>
            {today.routine_name ? (
              <Txt variant="title1">{today.routine_name}</Txt>
            ) : workouts.length > 0 ? null : (
              // Con un entreno libre ya hecho no es un día de descanso.
              <View style={styles.workoutHead}>
                <RestMedallion size={72} />
                <Txt variant="title1" style={{ flex: 1 }}>
                  Día de descanso
                </Txt>
              </View>
            )}
            {today.exercises.length > 0 ? (
              <Txt variant="subhead" tone="secondary">
                {today.exercises.length === 1
                  ? "1 ejercicio planificado"
                  : `${today.exercises.length} ejercicios planificados`}
              </Txt>
            ) : null}
            <View style={{ marginTop: space.sm, gap: space.sm }}>
              <Button
                title="Empezar sesión"
                variant="filled"
                size="large"
                fullWidth
                disabled={!hydrated}
                onPress={openSession}
              />
              <Button
                title="Sesión rápida"
                variant="tinted"
                size="large"
                fullWidth
                disabled={!hydrated}
                onPress={openQuickSession}
              />
            </View>
          </>
        )}
      </Card>

      <View>
        <SectionHeader>Entrenos de hoy</SectionHeader>
        {workouts.length === 0 ? (
          <Card rule={false}>
            <Txt variant="subhead" tone="secondary">
              Aún no has guardado nada hoy.
            </Txt>
          </Card>
        ) : (
          <View style={{ gap: space.xxxl }}>
            {workouts.map((workout) => {
              const stats = workoutStats(workout);
              const name =
                workout.routine_id != null
                  ? routineById.get(workout.routine_id)?.name ?? `Rutina #${workout.routine_id}`
                  : "Entreno libre";
              const isOpen = expanded.has(workout.id);

              return (
                <Card rule={false} key={workout.id}>
                  <View style={styles.workoutHead}>
                    <Medallion figure={workoutFigure(workout.routine_id, routines)} size={56} />
                    <Txt variant="headline" style={{ flex: 1 }}>
                      {name}
                      {workout.id < 0 ? " · pendiente de subir" : ""}
                    </Txt>
                  </View>
                  <Txt variant="subhead" tone="secondary" numeric>
                    {stats.exercises} ejercicio{stats.exercises === 1 ? "" : "s"} · {stats.sets} serie
                    {stats.sets === 1 ? "" : "s"} · {num(stats.volumeKg, 0)} kg de volumen
                    {formatDuration(workout.duration_seconds)
                      ? ` · ${formatDuration(workout.duration_seconds)}`
                      : ""}
                  </Txt>
                  {workout.notes ? (
                    <Txt variant="subhead" tone="secondary">
                        {workout.notes}
                      </Txt>
                  ) : null}

                  <Pressable
                    onPress={() => toggleExpanded(workout.id)}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: isOpen }}
                    style={styles.toggle}
                  >
                    <Txt variant="subhead" tone="tint" weight="600">
                      {isOpen ? "Ocultar ejercicios" : "Ver ejercicios"}
                    </Txt>
                    <Icon name={isOpen ? "collapse" : "expand"} size={13} color={colors.tint} />
                  </Pressable>

                  {isOpen ? (
                    <FadeInView>
                      {summarizeByExercise(workout.sets, exerciseById).map((exercise) => (
                        <View key={exercise.exerciseId} style={styles.exerciseBlock}>
                          <Txt variant="callout" weight="600">
                            {exercise.name}
                          </Txt>
                          <Txt variant="subhead" tone="secondary" numeric>
                            {exercise.line}
                          </Txt>
                        </View>
                      ))}
                    </FadeInView>
                  ) : null}
                </Card>
              );
            })}
            {workouts.length > 1 ? (
              <Txt variant="footnote" tone="secondary" >
                Total hoy: {num(totalVolumeKg, 0)} kg de volumen
              </Txt>
            ) : null}
          </View>
        )}
      </View>

      <View>
        <SectionHeader>Agua</SectionHeader>
        <PressableScale
          onPress={() => navigation.navigate("Agua")}
          accessibilityRole="button"
          scaleTo={0.98}
          dimTo={1}
        >
          <Card rule={false}>
            {water ? (
              <View style={styles.waterTop}>
                <Amphora level={waterProgress} height={88} />
                <View>
                  <Txt variant="title3" numeric>
                    {formatMl(water.total_ml)}
                  </Txt>
                  <Txt variant="subhead" tone="secondary" numeric>
                    de {formatMl(water.goal_ml)}
                  </Txt>
                </View>
              </View>
            ) : (
              <Txt variant="subhead" tone="secondary">
                Agua no disponible ahora mismo.
              </Txt>
            )}
          </Card>
        </PressableScale>
      </View>
    </Screen>
  );
}
