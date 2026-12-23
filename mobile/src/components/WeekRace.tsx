import { Image, View } from "react-native";

import { makeStyles, space } from "../theme/theme";
import { WeekVolume } from "../types/analytics";
import { dateLabel, formatVolume } from "../utils/format";
import Txt from "./ui/Txt";

// El primer corredor de la escena de Home (tools/figuras/corredor.py).
const RUNNER = require("../../assets/figuras/corredor.png");
const RUNNER_HEIGHT = 50;

const useStyles = makeStyles(({ colors }) => ({
  lane: { flexDirection: "row", alignItems: "center", height: RUNNER_HEIGHT + space.xs },
  date: { width: 60 },
  runner: { width: (RUNNER_HEIGHT * 213) / 294, height: RUNNER_HEIGHT, tintColor: colors.tint },
  // Columna fija al margen derecho: todas las calles miden lo mismo.
  value: { width: 60, textAlign: "right" },
  none: { flex: 1, textAlign: "right" },
}));

// Las semanas, a la carrera: una calle por semana, y el corredor tan lejos como los
// kilos que moviste. La mejor llega a la meta. Los huecos de delante y detrás reparten
// la calle con flex, sin medir la pantalla.
export default function WeekRace({ weeks }: { weeks: WeekVolume[] }) {
  const styles = useStyles();
  const max = Math.max(1, ...weeks.map((w) => w.tonnage));
  return (
    <View>
      {weeks.map((week, i) => {
        const reach = week.tonnage / max;
        return (
          <View key={week.start} style={styles.lane} accessible>
            <Txt variant="subhead" tone="secondary" maxFontSizeMultiplier={1.3} style={styles.date}>
              {i === weeks.length - 1 ? "Ahora" : dateLabel(week.start)}
            </Txt>
            {week.tonnage > 0 ? (
              <>
                <View style={{ flex: reach }} />
                <Image source={RUNNER} style={styles.runner} accessible={false} />
                <View style={{ flex: 1 - reach }} />
                <Txt weight="700" numeric numberOfLines={1} maxFontSizeMultiplier={1.3} style={styles.value}>
                  {formatVolume(week.tonnage)}
                </Txt>
              </>
            ) : (
              <Txt variant="subhead" tone="secondary" style={styles.none}>
                {week.workouts > 0 ? "Sin peso" : "Sin entrenos"}
              </Txt>
            )}
          </View>
        );
      })}
    </View>
  );
}
