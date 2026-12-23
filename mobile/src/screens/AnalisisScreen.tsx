import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useRef, useState } from "react";
import { Pressable, View } from "react-native";

import { fetchAnalyticsSummary } from "../api/analytics";
import { Athlete, Stone, onBody } from "../components/Athlete";
import { EmptyMedallion, Medallion } from "../components/Figures";
import OctagonMark from "../components/ui/OctagonMark";
import Screen, { ScreenError, ScreenLoading } from "../components/ui/Screen";
import Txt from "../components/ui/Txt";
import { haptic } from "../motion/motion";
import { makeStyles, pigment, space, useTheme } from "../theme/theme";
import { AnalyticsSummary, RecentPr } from "../types/analytics";
import { MUSCLE_GROUP_ORDER } from "../utils/exercisePicker";
import { agoLabel, dateLabel, dayLabel, formatSetLine, formatVolume, num } from "../utils/format";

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

function workoutsLabel(count: number): string {
  return count === 0 ? "Sin entrenos" : `${count} ${count === 1 ? "entreno" : "entrenos"}`;
}

const useStyles = makeStyles(({ colors }) => ({
  // La escena toca la cabecera.
  content: { paddingTop: 0, gap: space.block },
  // Con récords, el panel dorado llega hasta el final.
  closed: { paddingBottom: 0 },
  block: { gap: space.xl },
  // Barniz negro en los dos modos, y el atleta de pie sobre la línea dorada del suelo.
  scene: {
    marginHorizontal: -space.xxl,
    paddingTop: space.lg,
    backgroundColor: pigment.ink,
    borderBottomWidth: 3,
    borderBottomColor: pigment.gold,
  },
  sceneText: { paddingHorizontal: space.xxl },
  figure: { color: pigment.ivory, fontSize: 56, lineHeight: 72 },
  ivory: { color: pigment.ivory },
  muscles: { flexDirection: "row", flexWrap: "wrap", marginTop: space.lg - space.block, marginHorizontal: -space.sm },
  muscle: {
    width: "50%",
    minHeight: 60,
    padding: space.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  chosen: { backgroundColor: colors.surface },
  muscleText: { flex: 1 },
  stones: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -space.xs, rowGap: space.xl },
  stone: { width: "25%", paddingHorizontal: space.xs, justifyContent: "flex-end", gap: space.xs },
  // Los récords cierran la pantalla sobre dorado, como los cuadros del friso.
  records: {
    marginHorizontal: -space.xxl,
    padding: space.xxl,
    paddingBottom: space.block,
    gap: space.xl,
    backgroundColor: pigment.gold,
  },
  recordsHead: { flexDirection: "row", alignItems: "center", gap: space.md },
  recordsTitle: { flex: 1, color: pigment.ink },
  ink: { color: pigment.ink },
}));

export default function AnalisisScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const [selected, setSelected] = useState<string | null>(null);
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

  // Entrenado se decide por fecha y no por kilos: una plancha trabaja el core sin mover peso.
  // Primero lo que más kilos lleva; al final, lo que lleva más tiempo sin tocarse.
  const muscles = MUSCLE_GROUP_ORDER.map((label) => {
    const days = gapByLabel.get(label) ?? null;
    return { label, days, tonnage: volumeByLabel.get(label) ?? 0, trained: days !== null && days < 7 };
  }).sort((a, b) => b.tonnage - a.tonnage || (a.days ?? 1e6) - (b.days ?? 1e6));
  const trained = new Set(muscles.filter((m) => m.trained).map((m) => m.label));

  const weeks = data.weekly_tonnage ?? [];
  const current = weeks[weeks.length - 1];
  const previous = weeks[weeks.length - 2]?.tonnage ?? 0;
  const change =
    previous > 0 && data.week_tonnage > 0 ? Math.round((data.week_tonnage / previous - 1) * 100) : null;
  const maxWeek = Math.max(0, ...weeks.map((w) => w.tonnage));
  // Con una sola semana con datos no hay nada que comparar.
  const showStones = weeks.filter((w) => w.tonnage > 0).length > 1;

  return (
    <Screen contentStyle={[styles.content, latest ? styles.closed : null]}>
      <View style={styles.scene}>
        <View style={styles.sceneText} accessible>
          <Txt variant="subhead" style={styles.ivory}>
            {`Últimos 7 días${current ? `, ${workoutsLabel(current.workouts).toLowerCase()}` : ""}`}
          </Txt>
          <Txt variant="largeTitle" numeric maxFontSizeMultiplier={1.3} style={styles.figure}>
            {formatVolume(data.week_tonnage)}
          </Txt>
          {change !== null ? (
            <Txt variant="subhead" numeric style={styles.ivory}>
              {`${change === 0 ? "Igual que" : `${num(Math.abs(change))} % ${change > 0 ? "más" : "menos"} que`} los 7 anteriores`}
            </Txt>
          ) : null}
        </View>
        <Athlete trained={trained} selected={selected} />
      </View>

      {/* La leyenda del atleta: octógono relleno, dorado en su cuerpo; hueco, bronce. */}
      <View style={styles.muscles}>
        {muscles.map(({ label, days, tonnage, trained: done }) => {
          const chosen = selected === label;
          return (
            <Pressable
              key={label}
              disabled={!onBody(label)}
              onPress={() => {
                haptic.tick();
                setSelected(chosen ? null : label);
              }}
              accessibilityRole={onBody(label) ? "button" : undefined}
              accessibilityState={{ selected: chosen }}
              style={[styles.muscle, chosen && styles.chosen]}
            >
              <OctagonMark filled={done} size={20} />
              <View style={styles.muscleText}>
                <Txt weight="700">{label}</Txt>
                <Txt variant="footnote" tone="secondary" numeric>
                  {days === null
                    ? "Sin registros"
                    : tonnage > 0
                      ? `${formatVolume(tonnage)}, ${agoLabel(days)}`
                      : agoLabel(days)}
                </Txt>
              </View>
            </Pressable>
          );
        })}
      </View>

      {showStones ? (
        <View style={styles.block}>
          <Txt variant="title2" accessibilityRole="header">
            Ocho semanas
          </Txt>
          <View style={styles.stones}>
            {weeks.map((week) => (
              <View key={week.start} style={styles.stone} accessible>
                {week.tonnage > 0 ? (
                  // Área proporcional a los kilos: el ancho va con la raíz.
                  <Stone
                    scale={Math.sqrt(week.tonnage / maxWeek)}
                    color={colors.tint}
                  />
                ) : (
                  <EmptyMedallion size={40} />
                )}
                <View>
                  <Txt weight="700" numeric>
                    {week.tonnage > 0 ? formatVolume(week.tonnage) : week.workouts > 0 ? "Sin peso" : "Nada"}
                  </Txt>
                  <Txt variant="caption" tone="secondary">
                    {week === current ? "Ahora" : dateLabel(week.start)}
                  </Txt>
                </View>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {latest ? (
        <View style={styles.records}>
          <View style={styles.recordsHead}>
            {/* Nike, la victoria: solo sale con un récord, como en el cierre. */}
            <Medallion figure="nike" size={72} onInk />
            <Txt variant="title2" accessibilityRole="header" style={styles.recordsTitle}>
              Récords de los últimos 30 días
            </Txt>
          </View>
          <View accessible>
            <Txt weight="700" style={styles.ink}>
              {latest.exercise_name}
            </Txt>
            <Txt variant="largeTitle" numeric style={styles.ink}>
              {formatSetLine(latest.weight, latest.unit, latest.reps)}
            </Txt>
            <Txt variant="subhead" style={styles.ink}>
              {recordDetail(latest)}
            </Txt>
          </View>
          {olderRecords.map((pr) => (
            <View key={`${pr.exercise_id}-${pr.date}-${pr.weight}-${pr.reps}`} accessible>
              <Txt weight="700" numeric style={styles.ink}>
                {`${pr.exercise_name}, ${formatSetLine(pr.weight, pr.unit, pr.reps)}`}
              </Txt>
              <Txt variant="footnote" style={styles.ink}>
                {recordDetail(pr)}
              </Txt>
            </View>
          ))}
          {hiddenRecords > 0 ? (
            <Txt variant="footnote" style={styles.ink}>
              {`Y ${hiddenRecords} más en este periodo.`}
            </Txt>
          ) : null}
        </View>
      ) : null}
    </Screen>
  );
}
