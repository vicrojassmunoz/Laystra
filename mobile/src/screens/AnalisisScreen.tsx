import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useRef, useState } from "react";
import { View } from "react-native";

import { fetchAnalyticsSummary } from "../api/analytics";
import { Scene } from "../components/Figures";
import WeekPanel from "../components/WeekPanel";
import Screen, { ScreenError, ScreenLoading } from "../components/ui/Screen";
import Txt from "../components/ui/Txt";
import { makeStyles, space } from "../theme/theme";
import { AnalyticsSummary, RecentPr } from "../types/analytics";
import { MUSCLE_GROUP_ORDER } from "../utils/exercisePicker";
import { agoLabel, dayLabel, formatSetLine, formatVolume } from "../utils/format";

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: AnalyticsSummary };

const MAX_RECORDS = 5;

// "lun 14 sept · peso y volumen"
function recordDetail(pr: RecentPr): string {
  const kinds = [pr.is_weight_pr ? "peso" : null, pr.is_volume_pr ? "volumen" : null];
  return `${dayLabel(pr.date)} · ${kinds.filter(Boolean).join(" y ")}`;
}

const useStyles = makeStyles(({ colors }) => ({
  // El panel de la semana toca la cabecera.
  content: { paddingTop: 0, gap: space.block },
  bleed: { marginHorizontal: -space.xxl },
  block: { gap: space.xl },
  // Nombre y cifra van juntos: sin filetes, un dato en el borde opuesto se pierde.
  muscleText: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: space.sm },
  muscle: { gap: space.xs },
  muscleBar: { height: 20, minWidth: 3, backgroundColor: colors.tint },
  pairs: { flexDirection: "row", flexWrap: "wrap", rowGap: space.lg },
  pair: { width: "50%", paddingRight: space.md },
}));

export default function AnalisisScreen() {
  const styles = useStyles();
  const [state, setState] = useState<State>({ status: "loading" });
  const hasDataRef = useRef(false);

  const load = useCallback(() => {
    if (!hasDataRef.current) {
      setState({ status: "loading" });
    }

    fetchAnalyticsSummary()
      .then((data) => {
        hasDataRef.current = true;
        setState({ status: "ready", data });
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

  if (state.status === "loading") {
    return <ScreenLoading />;
  }
  if (state.status === "error") {
    return <ScreenError message={state.message} onRetry={load} />;
  }

  const { data } = state;

  const records = (data.recent_prs ?? []).slice(0, MAX_RECORDS);
  const hiddenRecords = (data.recent_prs?.length ?? 0) - records.length;
  const [latest, ...olderRecords] = records;

  // El backend devuelve las listas en el orden de MUSCLE_GROUPS; se indexa por
  // etiqueta y se recorre MUSCLE_GROUP_ORDER para no depender de ese orden.
  const volumeByLabel = new Map(data.volume_by_muscle.map((v) => [v.muscle_group, v.tonnage]));
  const gapByLabel = new Map(
    data.days_since_trained.map((g) => [g.muscle_group, g.days_since_trained])
  );
  const maxTonnage = Math.max(0, ...data.volume_by_muscle.map((v) => v.tonnage));

  const muscles = MUSCLE_GROUP_ORDER.map((label) => ({
    label,
    tonnage: volumeByLabel.get(label) ?? 0,
    days: gapByLabel.get(label) ?? null,
  }));
  // Se separa por fecha y no por kilos: una plancha entrena el core sin mover peso.
  const trained = muscles
    .filter((m) => m.days !== null && m.days < 7)
    .sort((a, b) => b.tonnage - a.tonnage);
  const resting = muscles
    .filter((m) => m.days === null || m.days >= 7)
    .sort((a, b) => (a.days ?? 1e6) - (b.days ?? 1e6));

  return (
    <Screen contentStyle={styles.content}>
      <WeekPanel total={data.week_tonnage} weeks={data.weekly_tonnage ?? []} />

      {trained.length > 0 ? (
        <View style={styles.block}>
          <Txt variant="title2" accessibilityRole="header">
            Músculos, últimos 7 días
          </Txt>
          {trained.map(({ label, tonnage, days }) => (
            <View key={label} style={styles.muscle} accessible>
              <View style={styles.muscleText}>
                <Txt>{label}</Txt>
                <Txt weight="700" numeric>
                  {tonnage > 0 ? formatVolume(tonnage) : "Sin peso"}
                </Txt>
                <Txt variant="footnote" tone="secondary">
                  {agoLabel(days ?? 0)}
                </Txt>
              </View>
              {tonnage > 0 ? (
                <View style={[styles.muscleBar, { width: `${(tonnage / maxTonnage) * 100}%` }]} />
              ) : null}
            </View>
          ))}
        </View>
      ) : null}

      {resting.length > 0 ? (
        <View style={styles.block}>
          <Txt variant="title2" accessibilityRole="header">
            Sin entrenar en 7 días
          </Txt>
          <View style={styles.pairs}>
            {resting.map(({ label, days }) => (
              <View key={label} style={styles.pair} accessible>
                <Txt weight="700">{label}</Txt>
                <Txt variant="subhead" tone="secondary">
                  {days === null ? "Sin registros" : agoLabel(days)}
                </Txt>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {/* La única figura de la pantalla, y solo cuando hay algo que celebrar. */}
      {latest ? (
        <View style={styles.block}>
          <View style={styles.bleed}>
            <Scene figure="heracles" />
          </View>
          <Txt variant="title2" accessibilityRole="header">
            Récords de los últimos 30 días
          </Txt>
          <View accessible>
            <Txt>{latest.exercise_name}</Txt>
            <Txt variant="largeTitle" numeric>
              {formatSetLine(latest.weight, latest.unit, latest.reps)}
            </Txt>
            <Txt variant="subhead" tone="secondary">
              {recordDetail(latest)}
            </Txt>
          </View>
          {olderRecords.map((pr) => (
            <View key={`${pr.exercise_id}-${pr.date}-${pr.weight}-${pr.reps}`} accessible>
              <View style={styles.muscleText}>
                <Txt>{pr.exercise_name}</Txt>
                <Txt weight="700" numeric>
                  {formatSetLine(pr.weight, pr.unit, pr.reps)}
                </Txt>
              </View>
              <Txt variant="footnote" tone="secondary">
                {recordDetail(pr)}
              </Txt>
            </View>
          ))}
          {hiddenRecords > 0 ? (
            <Txt variant="footnote" tone="secondary">
              {`Y ${hiddenRecords} más en este periodo.`}
            </Txt>
          ) : null}
        </View>
      ) : null}
    </Screen>
  );
}
