import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useRef, useState } from "react";
import { Pressable, View } from "react-native";

import { fetchExercises } from "../api/exercises";
import { fetchProgress } from "../api/progress";
import { fetchWorkouts } from "../api/workouts";
import BarChart from "../components/BarChart";
import BoarScene from "../components/BoarScene";
import { Card, Section } from "../components/ui/Card";
import Tag from "../components/ui/Tag";
import Icon from "../components/ui/Icon";
import Row from "../components/ui/Row";
import Screen, { ScreenError, ScreenLoading } from "../components/ui/Screen";
import Txt from "../components/ui/Txt";
import { makeStyles, pigment, space } from "../theme/theme";
import { Exercise } from "../types/exercise";
import { ProgressPoint, ProgressResponse } from "../types/progress";
import { Workout } from "../types/workout";
import { buildOverviews, gainLabel, topGain } from "../utils/progress";
import { toKg } from "../utils/weightUnit";
import { dateLabel, dayLabel, formatWeight } from "../utils/format";

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; exercises: Exercise[]; workouts: Workout[] };

type DetailState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: ProgressResponse };

const useStyles = makeStyles(({ colors }) => ({
  // La escena toca la cabecera.
  content: { paddingTop: 0, gap: space.block },
  ink: { color: pigment.ink },
  back: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: space.xs, alignSelf: "flex-start" },
  pressed: { opacity: 0.6 },
  list: { gap: space.sm },
  exercise: {
    marginHorizontal: -space.sm,
    padding: space.sm,
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  exercisePressed: { backgroundColor: colors.surface },
  exerciseText: { flex: 1, gap: 1 },
  exerciseBest: { alignItems: "flex-end", gap: space.xs },
  bestValue: { flexDirection: "row", alignItems: "center", gap: space.sm },
}));

// Progreso: primero tus ejercicios con datos (los más recientes arriba); al
// tocar uno, su evolución en gráfico y sesión a sesión.
export default function ProgressScreen() {
  const styles = useStyles();
  const [state, setState] = useState<State>({ status: "loading" });
  const hasDataRef = useRef(false);

  const [selected, setSelected] = useState<Exercise | null>(null);
  const selectedRef = useRef<Exercise | null>(null);
  const [detail, setDetail] = useState<DetailState>({ status: "loading" });
  const requestRef = useRef(0);

  const load = useCallback(() => {
    if (!hasDataRef.current) {
      setState({ status: "loading" });
    }

    Promise.all([fetchExercises(), fetchWorkouts()])
      .then(([exercises, workouts]) => {
        hasDataRef.current = true;
        setState({ status: "ready", exercises, workouts });
      })
      .catch((error: Error) => {
        if (!hasDataRef.current) {
          setState({ status: "error", message: error.message });
        }
      });
  }, []);

  const loadDetail = useCallback((exerciseId: number) => {
    const requestId = ++requestRef.current;
    setDetail({ status: "loading" });
    fetchProgress(exerciseId)
      .then((data) => {
        // Descarta respuestas viejas (otro ejercicio o un refetch más nuevo).
        if (requestId === requestRef.current && selectedRef.current?.id === data.exercise_id) {
          setDetail({ status: "ready", data });
        }
      })
      .catch((error: Error) => {
        if (requestId === requestRef.current && selectedRef.current?.id === exerciseId) {
          setDetail({ status: "error", message: error.message });
        }
      });
  }, []);

  // Corre cada vez que la pantalla gana foco (no solo al montar), para reflejar
  // entrenos guardados desde la última visita. Lee selectedRef (no el state)
  // para no atar este callback a `selected`.
  useFocusEffect(
    useCallback(() => {
      load();
      if (selectedRef.current) {
        loadDetail(selectedRef.current.id);
      }
    }, [load, loadDetail])
  );

  function select(exercise: Exercise | null) {
    setSelected(exercise);
    selectedRef.current = exercise;
    if (exercise) {
      loadDetail(exercise.id);
    }
  }

  if (state.status === "loading") {
    return <ScreenLoading />;
  }
  if (state.status === "error") {
    return <ScreenError message={state.message} onRetry={load} />;
  }

  // ---------- Detalle de un ejercicio ----------
  if (selected) {
    const unit = selected.unit;
    const points = detail.status === "ready" ? detail.data.points : []; // de más antiguo a más reciente
    const kgOf = (p: ProgressPoint) => toKg(p.best_weight, p.unit ?? unit);
    const best = points.length > 0 ? points.reduce((w, p) => (kgOf(p) > kgOf(w) ? p : w)) : null;
    // La primera sesión no bate nada: solo es récord si había otra antes.
    const record = best === points[0] ? null : best;
    const recent = points.slice(-16);
    return (
      // Con su propia key, el detalle abre arriba y no donde estaba la lista.
      <Screen key="detalle" contentStyle={styles.content}>
        <BoarScene>
          <Pressable
            onPress={() => select(null)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.back, pressed && styles.pressed]}
          >
            <Icon name="back" size={14} color={pigment.ink} />
            <Txt variant="subhead" weight="700" style={styles.ink}>
              Todos
            </Txt>
          </Pressable>
          <Txt variant="title3" accessibilityRole="header" style={styles.ink}>
            {selected.name}
          </Txt>
          {best ? (
            <View accessible>
              <Txt variant="largeTitle" numeric maxFontSizeMultiplier={1.3} style={styles.ink}>
                {formatWeight(best.best_weight, best.unit ?? unit)}
              </Txt>
              <Txt variant="subhead" style={styles.ink}>
                {`Tu mejor peso, el ${dateLabel(best.date)}`}
              </Txt>
            </View>
          ) : null}
        </BoarScene>

        {detail.status === "loading" ? <ScreenLoadingInline /> : null}
        {detail.status === "error" ? (
          <Txt variant="subhead" tone="danger">
            {detail.message}
          </Txt>
        ) : null}

        {detail.status === "ready" && !best ? (
          <Card rule={false}>
            <Txt variant="subhead" tone="secondary">
              Sin entrenos registrados todavía.
            </Txt>
          </Card>
        ) : null}

        {/* Con menos de 3 sesiones no hay evolución que dibujar. */}
        {best && points.length >= 3 ? (
          <BarChart
            bars={recent.map((p) => ({ value: kgOf(p), highlight: p === record }))}
            maxLabel={formatWeight(best.best_weight, best.unit ?? unit)}
            startLabel={dayLabel(recent[0].date)}
            endLabel={dayLabel(recent[recent.length - 1].date)}
            accessibilityLabel={`Gráfico de ${recent.length} sesiones. Mejor peso ${formatWeight(best.best_weight, best.unit ?? unit)}`}
          />
        ) : null}

        {best ? (
          <Section title={`Sesiones (${points.length})`} rule={false}>
            {points
              .slice()
              .reverse()
              .map((point) => (
                <Row
                  key={point.workout_id}
                  title={dayLabel(point.date)}
                  subtitle={`${point.total_reps} reps en total`}
                  value={
                    <View style={styles.bestValue}>
                      {point === record ? <Tag record>Récord</Tag> : null}
                      <Txt weight="700" numeric>
                        {formatWeight(point.best_weight, point.unit ?? unit)}
                      </Txt>
                    </View>
                  }
                />
              ))}
          </Section>
        ) : null}
      </Screen>
    );
  }

  // ---------- Lista de ejercicios con datos ----------
  const overviews = buildOverviews(state.exercises, state.workouts);
  const top = topGain(overviews);

  return (
    <Screen contentStyle={overviews.length > 0 ? styles.content : undefined}>
      {overviews.length === 0 ? (
        <Card rule={false}>
          <Txt variant="title3">Aún no hay datos</Txt>
          <Txt variant="subhead" tone="secondary">
            Cuando guardes entrenos verás aquí cada ejercicio con su mejor peso y su evolución.
          </Txt>
        </Card>
      ) : (
        <>
          <BoarScene>
            {top ? (
              <View accessible>
                <Txt variant="subhead" style={styles.ink}>
                  Lo que más has subido
                </Txt>
                <Txt variant="largeTitle" numeric maxFontSizeMultiplier={1.3} style={styles.ink}>
                  {gainLabel(top)}
                </Txt>
                <Txt weight="700" style={styles.ink}>
                  {top.exercise.name}
                </Txt>
                <Txt variant="subhead" numeric style={styles.ink}>
                  {`De ${formatWeight(top.first.weight, top.first.unit)} a ${formatWeight(top.best.weight, top.best.unit)} desde el ${dateLabel(top.first.date)}`}
                </Txt>
              </View>
            ) : (
              // Aún no ha subido nada: sin cifras inventadas.
              <Txt variant="title2" style={styles.ink}>
                {`${overviews.length} ${overviews.length === 1 ? "ejercicio" : "ejercicios"} con registros`}
              </Txt>
            )}
          </BoarScene>

          <View style={styles.list}>
            <Txt variant="title2" accessibilityRole="header">
              Tus mejores pesos
            </Txt>
            {overviews.map((o) => {
              const gain = gainLabel(o);
              return (
                <Pressable
                  key={o.exercise.id}
                  onPress={() => select(o.exercise)}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.exercise, pressed && styles.exercisePressed]}
                >
                  <View style={styles.exerciseText}>
                    <Txt weight="700">{o.exercise.name}</Txt>
                    <Txt variant="footnote" tone="secondary">
                      {`${o.sessions} ${o.sessions === 1 ? "sesión" : "sesiones"}, última ${dayLabel(o.lastDate)}`}
                    </Txt>
                  </View>
                  <View style={styles.exerciseBest}>
                    <Txt variant="title3" numeric>
                      {formatWeight(o.best.weight, o.best.unit)}
                    </Txt>
                    {gain ? <View><Tag record>{gain}</Tag></View> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </>
      )}
    </Screen>
  );
}

function ScreenLoadingInline() {
  return (
    <Card rule={false}>
      <Txt variant="subhead" tone="secondary">
        Cargando…
      </Txt>
    </Card>
  );
}
