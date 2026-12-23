import { useState } from "react";
import { Pressable, View } from "react-native";

import { haptic } from "../motion/motion";
import { makeStyles, space } from "../theme/theme";
import { ProgressPoint } from "../types/progress";
import { dateLabel, dayLabel, formatWeight } from "../utils/format";
import { weightSteps } from "../utils/progress";
import OctagonMark from "./ui/OctagonMark";
import Tag from "./ui/Tag";
import Txt from "./ui/Txt";

const useStyles = makeStyles(({ colors }) => ({
  steps: { gap: space.xxxl },
  step: { gap: space.sm },
  head: { flexDirection: "row", alignItems: "center", gap: space.md },
  // La ficha mide 40 y se toca en 44.
  sessions: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -space.xs },
  session: { padding: 2, borderWidth: 2, borderColor: "transparent" },
  chosen: { borderColor: colors.label },
}));

// Las sesiones de un ejercicio, por escalones: cada peso con las sesiones que se hicieron
// con él, de la primera a la última. Arriba, el escalón de ahora. Tocar una dice cuál es.
export default function WeightSteps({
  points,
  unit,
  record,
}: {
  points: ProgressPoint[];
  unit: string;
  record: ProgressPoint | null;
}) {
  const styles = useStyles();
  const [chosen, setChosen] = useState<number | null>(null);

  return (
    <View style={styles.steps}>
      {weightSteps(points, unit).map((step) => {
        const [first] = step.points;
        const last = step.points[step.points.length - 1];
        const open = step.points.find((p) => p.workout_id === chosen);
        const detail = (p: ProgressPoint) =>
          [dayLabel(p.date), step.bodyweight ? formatWeight(p.best_weight, "bw") : null, `${p.total_reps} reps`]
            .filter(Boolean)
            .join(", ");
        return (
          <View key={first.workout_id} style={styles.step}>
            <View>
              <View style={styles.head}>
                <Txt variant="title2" numeric>
                  {step.bodyweight ? "Peso corporal" : formatWeight(first.best_weight, first.unit ?? unit)}
                </Txt>
                {record && step.points.includes(record) ? <View><Tag record>Récord</Tag></View> : null}
              </View>
              <Txt variant="subhead" tone={open ? "label" : "secondary"} weight={open ? "700" : undefined} numeric>
                {open
                  ? detail(open)
                  : first === last
                    ? dayLabel(first.date)
                    : `${step.points.length} sesiones, del ${dateLabel(first.date)} al ${dateLabel(last.date)}`}
              </Txt>
            </View>
            <View style={styles.sessions}>
              {step.points.map((p) => (
                <Pressable
                  key={p.workout_id}
                  onPress={() => {
                    haptic.tick();
                    setChosen(p.workout_id === chosen ? null : p.workout_id);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={p === record ? `${detail(p)}, récord` : detail(p)}
                  accessibilityState={{ selected: p === open }}
                  style={[styles.session, p === open && styles.chosen]}
                >
                  <OctagonMark label={String(p.total_reps)} filled record={p === record} size={40} />
                </Pressable>
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}
