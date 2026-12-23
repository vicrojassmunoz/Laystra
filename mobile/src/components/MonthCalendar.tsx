import { Pressable, View, useWindowDimensions } from "react-native";

import { haptic } from "../motion/motion";
import { makeStyles, pigment, space } from "../theme/theme";
import { monthCells } from "../utils/calendar";
import { todayIsoDate } from "../utils/date";
import { Figure } from "../utils/figure";
import { dayLabel } from "../utils/format";
import { monthLabel } from "../utils/workoutSummary";
import { Medallion } from "./Figures";
import Icon from "./ui/Icon";
import PressableScale from "./ui/PressableScale";
import Txt from "./ui/Txt";

const useStyles = makeStyles(() => ({
  // Barniz negro en los dos modos, de borde a borde y pegado a la cabecera.
  panel: {
    marginHorizontal: -space.xxl,
    paddingHorizontal: space.sm,
    paddingTop: space.sm,
    paddingBottom: space.lg,
    gap: space.sm,
    backgroundColor: pigment.ink,
    borderBottomWidth: 3,
    borderBottomColor: pigment.gold,
  },
  head: { flexDirection: "row", alignItems: "center" },
  title: { flex: 1, alignItems: "center" },
  arrow: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  off: { opacity: 0.25 },
  pressed: { opacity: 0.6 },
  ivory: { color: pigment.ivory },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: { alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "transparent" },
  chosen: { borderColor: pigment.ivory },
  day: { color: pigment.ivory, opacity: 0.72 },
  future: { color: pigment.ivory, opacity: 0.35 },
  today: { borderBottomWidth: 3, borderBottomColor: pigment.gold },
  count: {
    position: "absolute",
    right: 0,
    bottom: 0,
    minWidth: 18,
    alignItems: "center",
    backgroundColor: pigment.ivory,
  },
  countText: { color: pigment.ink },
}));

type Day = { date: string; name: string; figure: Figure };

// Un mes de entrenos: cada día entrenado lleva la figura de su rutina; el resto, su número.
export default function MonthCalendar({
  month,
  summary,
  days,
  selected,
  disabled,
  onSelect,
  onOlder,
  onNewer,
}: {
  month: string;
  summary: string;
  // Un elemento por entreno: un día puede tener varios.
  days: Day[];
  selected: string | null;
  disabled: boolean;
  onSelect: (date: string) => void;
  // Sin función, no hay más meses por ese lado.
  onOlder?: () => void;
  onNewer?: () => void;
}) {
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const size = Math.floor((width - 2 * space.sm) / 7);
  const today = todayIsoDate();

  const arrow = (icon: "back" | "chevron", label: string, onPress?: () => void) => (
    <Pressable
      onPress={() => {
        haptic.tick();
        onPress?.();
      }}
      disabled={disabled || !onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || !onPress }}
      style={({ pressed }) => [styles.arrow, !onPress && styles.off, pressed && styles.pressed]}
    >
      <Icon name={icon} size={18} color={pigment.gold} />
    </Pressable>
  );

  return (
    <View style={styles.panel}>
      <View style={styles.head}>
        {arrow("back", "Mes anterior con entrenos", onOlder)}
        <View style={styles.title} accessible accessibilityRole="header">
          <Txt variant="title3" style={styles.ivory}>
            {monthLabel(`${month}-01`)}
          </Txt>
          <Txt variant="subhead" numeric style={styles.ivory}>
            {summary}
          </Txt>
        </View>
        {arrow("chevron", "Mes siguiente con entrenos", onNewer)}
      </View>

      <View style={styles.grid}>
        {["L", "M", "X", "J", "V", "S", "D"].map((letter) => (
          <View key={letter} style={[styles.cell, { width: size }]} accessible={false}>
            <Txt variant="footnote" weight="700" maxFontSizeMultiplier={1.3} style={styles.ivory}>
              {letter}
            </Txt>
          </View>
        ))}
        {monthCells(month).map((date, index) => {
          const box = [styles.cell, { width: size, height: size }];
          if (!date) return <View key={`hueco-${index}`} style={box} />;
          const done = days.filter((d) => d.date === date);
          if (done.length === 0) {
            return (
              <View key={date} style={box}>
                <View style={date === today && styles.today}>
                  <Txt
                    variant="subhead"
                    numeric
                    maxFontSizeMultiplier={1.3}
                    style={date > today ? styles.future : styles.day}
                  >
                    {Number(date.slice(8))}
                  </Txt>
                </View>
              </View>
            );
          }
          return (
            <PressableScale
              key={date}
              onPress={() => {
                haptic.tick();
                onSelect(date);
              }}
              disabled={disabled}
              hitSlop={0}
              scaleTo={0.92}
              accessibilityRole="button"
              accessibilityLabel={`${dayLabel(date)}, ${done.map((d) => d.name).join(" y ")}`}
              accessibilityState={{ selected: date === selected, disabled }}
              boxStyle={[...box, date === selected && styles.chosen]}
            >
              <Medallion figure={done[0].figure} size={size - 10} onInk />
              {done.length > 1 ? (
                <View style={styles.count}>
                  <Txt variant="caption" weight="700" numeric maxFontSizeMultiplier={1} style={styles.countText}>
                    {done.length}
                  </Txt>
                </View>
              ) : null}
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}
