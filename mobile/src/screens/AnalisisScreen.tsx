import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useRef, useState } from "react";
import { View } from "react-native";

import { fetchAnalyticsSummary } from "../api/analytics";
import BarChart from "../components/BarChart";
import { Card, Section } from "../components/ui/Card";
import { Scene } from "../components/Figures";
import ProgressBar from "../components/ui/ProgressBar";
import Row from "../components/ui/Row";
import Screen, { ScreenError, ScreenLoading } from "../components/ui/Screen";
import Txt from "../components/ui/Txt";
import { makeStyles, space } from "../theme/theme";
import { AnalyticsSummary } from "../types/analytics";
import { MUSCLE_GROUP_ORDER } from "../utils/exercisePicker";
import { agoLabel, dayLabel, formatSetLine, formatVolume, num } from "../utils/format";

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: AnalyticsSummary };

const MAX_RECORDS = 5;

const useStyles = makeStyles(() => ({
  scene: { marginHorizontal: -space.xxl },
  muscle: { flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 50, paddingVertical: space.sm },
  muscleLabel: { width: 96 },
  muscleBar: { flex: 1 },
  muscleValue: { minWidth: 56, textAlign: "right" },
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

  const weeks = data.weekly_tonnage ?? [];
  const previousTonnage = weeks.length > 1 ? weeks[weeks.length - 2].tonnage : 0;
  const change =
    previousTonnage > 0 ? Math.round((data.week_tonnage / previousTonnage - 1) * 100) : null;
  const maxWeek = Math.max(0, ...weeks.map((w) => w.tonnage));
  // Con una sola semana con datos no hay tendencia que enseñar.
  const showTrend = weeks.filter((w) => w.tonnage > 0).length > 1;
  const records = data.recent_prs;

  // El backend devuelve las listas en el orden de MUSCLE_GROUPS; se indexa por
  // etiqueta y se recorre MUSCLE_GROUP_ORDER para no depender de ese orden.
  const volumeByLabel = new Map(data.volume_by_muscle.map((v) => [v.muscle_group, v.tonnage]));
  const gapByLabel = new Map(
    data.days_since_trained.map((g) => [g.muscle_group, g.days_since_trained])
  );
  const maxTonnage = Math.max(0, ...data.volume_by_muscle.map((v) => v.tonnage));

  // Un músculo, una fila: primero lo trabajado esta semana, de más a menos; después
  // el resto, del más reciente al más antiguo (sin registros, al final).
  const muscles = MUSCLE_GROUP_ORDER.map((label) => ({
    label,
    tonnage: volumeByLabel.get(label) ?? 0,
    days: gapByLabel.get(label) ?? null,
  })).sort((a, b) => b.tonnage - a.tonnage || (a.days ?? Infinity) - (b.days ?? Infinity) || 0);

  return (
    <Screen>
      <Card rule={false}>
        <Txt variant="title3" accessibilityRole="header">
          Volumen esta semana
        </Txt>
        <Txt variant="largeTitle" numeric>
          {formatVolume(data.week_tonnage)}
        </Txt>
        <Txt variant="subhead" tone="secondary">
          Peso × repeticiones, últimos 7 días
        </Txt>
        {change !== null ? (
          <Txt variant="subhead" numeric>
            {change === 0 ? "Igual que" : `${num(Math.abs(change))} % ${change > 0 ? "más" : "menos"} que`} los 7
            días anteriores
          </Txt>
        ) : null}
        {showTrend ? (
          <BarChart
            bars={weeks.map((w) => ({ value: w.tonnage }))}
            height={88}
            maxLabel={formatVolume(maxWeek)}
            endLabel="Últimas 8 semanas"
            accessibilityLabel={`Volumen de las últimas 8 semanas: ${weeks
              .map((w) => formatVolume(w.tonnage))
              .join(", ")}`}
          />
        ) : null}
      </Card>

      {/* La única figura de la pantalla, y solo cuando hay algo que celebrar. */}
      {records && records.length > 0 ? (
        <View style={styles.scene}>
          <Scene figure="heracles" />
        </View>
      ) : null}
      {records ? (
        <Section
          title="Récords de los últimos 30 días"
          footer={
            records.length > MAX_RECORDS
              ? `Y ${records.length - MAX_RECORDS} más en este periodo.`
              : undefined
          }
        >
          {records.length === 0 ? (
            <Row title="Sin récords nuevos" titleTone="secondary" />
          ) : (
            records.slice(0, MAX_RECORDS).map((pr) => (
              <Row
                key={`${pr.exercise_id}-${pr.date}-${pr.weight}-${pr.reps}`}
                title={pr.exercise_name}
                subtitle={`${dayLabel(pr.date)} · ${[
                  pr.is_weight_pr ? "peso" : null,
                  pr.is_volume_pr ? "volumen" : null,
                ]
                  .filter(Boolean)
                  .join(" y ")}`}
                value={formatSetLine(pr.weight, pr.unit, pr.reps)}
              />
            ))
          )}
        </Section>
      ) : null}

      <Section title="Por músculo, 7 días">
        {muscles.map(({ label, tonnage, days }) => {
          const last = days === null ? "Sin registros" : agoLabel(days);
          return tonnage > 0 ? (
            <View key={label} style={styles.muscle}>
              <View style={styles.muscleLabel}>
                <Txt>{label}</Txt>
                <Txt variant="footnote" tone="secondary">
                  {last}
                </Txt>
              </View>
              <View style={styles.muscleBar}>
                <ProgressBar value={maxTonnage > 0 ? tonnage / maxTonnage : 0} />
              </View>
              <Txt weight="700" numeric style={styles.muscleValue}>
                {formatVolume(tonnage)}
              </Txt>
            </View>
          ) : (
            <View key={label} style={styles.muscle}>
              <Txt style={styles.muscleBar}>{label}</Txt>
              <Txt variant="subhead" tone="secondary">
                {last}
              </Txt>
            </View>
          );
        })}
      </Section>
    </Screen>
  );
}
