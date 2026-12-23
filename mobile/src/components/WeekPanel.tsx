import { useState } from "react";
import { Pressable, View } from "react-native";
import Animated from "react-native-reanimated";

import { STATE_MS, haptic, transition } from "../motion/motion";
import { makeStyles, pigment, space } from "../theme/theme";
import { WeekVolume } from "../types/analytics";
import { formatVolume, num, rangeLabel } from "../utils/format";
import Txt from "./ui/Txt";

const PLOT_HEIGHT = 148;

const useStyles = makeStyles(({ colors, isDark }) => ({
  // Barniz negro de lado a lado. En oscuro el fondo ya es negro: sube un tono.
  panel: {
    marginHorizontal: -space.xxl,
    paddingHorizontal: space.xxl,
    paddingTop: space.xxl,
    paddingBottom: space.xxl,
    gap: space.xxl,
    backgroundColor: isDark ? colors.surface : pigment.ink,
  },
  gold: { color: pigment.gold },
  ivory: { color: pigment.ivory },
  // Cifra protagonista: mayor que largeTitle, solo aquí.
  figure: { color: pigment.ivory, fontSize: 56, lineHeight: 72 },
  // Alto fijo de dos líneas: al cambiar de semana las barras no se mueven.
  detail: { minHeight: 40 },
  plot: { flexDirection: "row", height: PLOT_HEIGHT, marginHorizontal: -space.xs },
  // Toda la columna se toca, no solo la barra.
  slot: { flex: 1, paddingHorizontal: space.xs, justifyContent: "flex-end" },
  bar: { backgroundColor: pigment.gold },
}));

function workoutsLabel(count: number): string {
  return count === 0 ? "Sin entrenos" : `${count} ${count === 1 ? "entreno" : "entrenos"}`;
}

// La semana de Análisis: una cifra grande y sus últimas 8 semanas. La barra
// encendida es la que cuenta la cifra; tocar otra cambia de semana.
export default function WeekPanel({ total, weeks }: { total: number; weeks: WeekVolume[] }) {
  const styles = useStyles();
  // Semanas hacia atrás: 0 es la actual.
  const [ago, setAgo] = useState(0);

  const index = weeks.length - 1 - ago;
  const week = weeks[index];
  const tonnage = week?.tonnage ?? total;
  const previous = weeks[index - 1]?.tonnage ?? 0;
  const change = previous > 0 && tonnage > 0 ? Math.round((tonnage / previous - 1) * 100) : null;
  const max = Math.max(0, ...weeks.map((w) => w.tonnage));
  // Con una sola semana con datos no hay tendencia que enseñar.
  const showTrend = weeks.filter((w) => w.tonnage > 0).length > 1;

  return (
    <View style={styles.panel}>
      <View accessible accessibilityLiveRegion="polite">
        <Txt variant="title3" style={styles.gold}>
          {ago === 0 || !week ? "Últimos 7 días" : rangeLabel(week.start, week.end)}
        </Txt>
        <Txt variant="largeTitle" numeric maxFontSizeMultiplier={1.3} style={styles.figure}>
          {formatVolume(tonnage)}
        </Txt>
        <View style={styles.detail}>
          {week ? (
            <Txt variant="subhead" style={styles.ivory}>
              {workoutsLabel(week.workouts)}
            </Txt>
          ) : null}
          {change !== null ? (
            <Txt variant="subhead" numeric style={styles.ivory}>
              {change === 0 ? "Igual que" : `${num(Math.abs(change))} % ${change > 0 ? "más" : "menos"} que`} los 7
              días anteriores
            </Txt>
          ) : null}
        </View>
      </View>

      {showTrend ? (
        <View style={styles.plot}>
          {weeks.map((w, i) => {
            const selected = i === index;
            return (
              <Pressable
                key={w.end + i}
                onPress={() => {
                  if (!selected) {
                    haptic.tick();
                    setAgo(weeks.length - 1 - i);
                  }
                }}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={`${rangeLabel(w.start, w.end)}: ${formatVolume(w.tonnage)}, ${workoutsLabel(w.workouts)}`}
                style={styles.slot}
              >
                <Animated.View
                  style={[
                    styles.bar,
                    { height: Math.max(3, (w.tonnage / max) * PLOT_HEIGHT), opacity: selected ? 1 : 0.4 },
                    transition("opacity", STATE_MS),
                  ]}
                />
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}
