import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useRef, useState } from "react";
import { Pressable, ScrollViewInstance, View } from "react-native";

import { fetchExercises } from "../api/exercises";
import { fetchProgress } from "../api/progress";
import { fetchWorkouts } from "../api/workouts";
import BoarScene from "../components/BoarScene";
import { Card } from "../components/ui/Card";
import ExerciseFrieze from "../components/ExerciseFrieze";
import LaurelBranch from "../components/LaurelBranch";
import Icon from "../components/ui/Icon";
import Screen, { ScreenError, ScreenLoading } from "../components/ui/Screen";
import Txt from "../components/ui/Txt";
import { makeStyles, pigment, space } from "../theme/theme";
import { Exercise } from "../types/exercise";
import { ProgressPoint, ProgressResponse } from "../types/progress";
import { Workout } from "../types/workout";
import { Overview, ProgressFilter, buildOverviews, gainLabel, pointsOfKind, topGain } from "../utils/progress";
import { markKg } from "../utils/setup";
import { dateLabel, formatWeight } from "../utils/format";

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; exercises: Exercise[]; workouts: Workout[] };

type DetailState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: ProgressResponse };

const useStyles = makeStyles(() => ({
  // La escena toca la cabecera.
  content: { paddingTop: 0, gap: space.block },
  ink: { color: pigment.ink },
  back: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: space.xs, alignSelf: "flex-start" },
  pressed: { opacity: 0.6 },
  // Escena y franjas, o escena y rama, son una sola vasija, sin arena en medio.
  vase: { gap: 0 },
}));

// Progreso: primero tus ejercicios con datos por músculo; al
// tocar uno, su evolución sesión a sesión.
export default function ProgressScreen() {
  const styles = useStyles();
  const [state, setState] = useState<State>({ status: "loading" });
  const hasDataRef = useRef(false);

  const [selected, setSelected] = useState<Overview | null>(null);
  const selectedRef = useRef<Exercise | null>(null);
  const [detail, setDetail] = useState<DetailState>({ status: "loading" });
  const requestRef = useRef(0);
  // Aquí y no en la lista: al volver de un ejercicio sigue lo que buscabas.
  const [filter, setFilter] = useState<ProgressFilter>({ query: "", muscle: null });
  const scrollRef = useRef<ScrollViewInstance>(null);
  const friezeY = useRef(0);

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

  function select(overview: Overview | null) {
    setSelected(overview);
    selectedRef.current = overview?.exercise ?? null;
    if (overview) {
      loadDetail(overview.exercise.id);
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
    const { unit, name } = selected.exercise;
    const points = detail.status === "ready" ? pointsOfKind(detail.data.points, selected) : []; // de más antiguo a más reciente
    const kgOf = (p: ProgressPoint) => markKg(p.best_weight, p.unit ?? unit, p.bw_extra);
    const best = points.length > 0 ? points.reduce((w, p) => (kgOf(p) > kgOf(w) ? p : w)) : null;
    return (
      // Con su propia key, el detalle abre arriba y no donde estaba la lista.
      <Screen key="detalle" contentStyle={[styles.content, best ? styles.vase : null]}>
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
            {name}
          </Txt>
          {selected.how ? (
            <Txt variant="subhead" style={styles.ink}>
              {selected.how}
            </Txt>
          ) : null}
          {best ? (
            <View accessible>
              <Txt variant="largeTitle" numeric maxFontSizeMultiplier={1.3} style={styles.ink}>
                {formatWeight(best.best_weight, best.unit ?? unit, selected.equipment, best.bw_extra)}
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

        {best ? (
          <LaurelBranch key={selected.key} points={points} unit={unit} equipment={selected.equipment} />
        ) : null}
      </Screen>
    );
  }

  // ---------- Lista de ejercicios con datos ----------
  const overviews = buildOverviews(state.exercises, state.workouts);
  const top = topGain(overviews);
  const count = new Set(overviews.map((o) => o.exercise.id)).size;

  return (
    <Screen scrollRef={scrollRef} contentStyle={overviews.length > 0 ? [styles.content, styles.vase] : undefined}>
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
                  {`De ${formatWeight(top.first.weight, top.first.unit, top.equipment, top.first.extra)} a ${formatWeight(top.best.weight, top.best.unit, top.equipment, top.best.extra)} desde el ${dateLabel(top.first.date)}`}
                </Txt>
              </View>
            ) : (
              // Aún no ha subido nada: sin cifras inventadas.
              <Txt variant="title2" style={styles.ink}>
                {`${count} ${count === 1 ? "ejercicio" : "ejercicios"} con registros`}
              </Txt>
            )}
          </BoarScene>

          <View onLayout={(e) => (friezeY.current = e.nativeEvent.layout.y)}>
            <ExerciseFrieze
              overviews={overviews}
              onSelect={select}
              filter={filter}
              onFilter={setFilter}
              // Al buscar, el campo sube arriba para dejar sitio al teclado.
              onSearch={(y) => scrollRef.current?.scrollTo({ y: friezeY.current + y - space.md, animated: true })}
            />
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
