import { View } from "react-native";

import { makeStyles, space } from "../theme/theme";
import { ExerciseSummary } from "../utils/workoutSummary";
import OctagonMark from "./ui/OctagonMark";
import Tag from "./ui/Tag";
import Txt from "./ui/Txt";

const useStyles = makeStyles(() => ({
  exercise: { gap: space.sm },
  head: { flexDirection: "row", alignItems: "center", gap: space.md },
  name: { flexShrink: 1 },
  run: { flexDirection: "row", alignItems: "center", gap: space.md },
  weight: { width: 104 },
  sets: { flex: 1, flexDirection: "row", flexWrap: "wrap", gap: space.xs },
}));

// Un ejercicio ya hecho: el peso y una ficha por serie con sus repeticiones, las mismas
// que se rellenan en Sesión. Hueca, calentamiento; de récord, las del peso que lo batió.
export default function ExerciseSets({ exercise, record = false }: { exercise: ExerciseSummary; record?: boolean }) {
  const styles = useStyles();
  const spoken = exercise.runs.map(
    (run) => `${run.warmup ? "calentamiento, " : ""}${run.weight} por ${run.reps.join(", ")}`
  );
  return (
    <View
      style={styles.exercise}
      accessible
      accessibilityLabel={[exercise.name, record ? "récord" : null, ...spoken].filter(Boolean).join(". ")}
    >
      <View style={styles.head}>
        <Txt weight="700" style={styles.name}>
          {exercise.name}
        </Txt>
        {record ? <View><Tag record>Récord</Tag></View> : null}
      </View>
      {exercise.runs.map((run, index) => (
        <View key={index} style={styles.run}>
          <View style={styles.weight}>
            <Txt variant={run.warmup ? "subhead" : "title3"} tone={run.warmup ? "secondary" : "label"} numeric>
              {run.weight}
            </Txt>
            {run.warmup ? (
              <Txt variant="caption" tone="secondary">
                Calentamiento
              </Txt>
            ) : null}
          </View>
          <View style={styles.sets}>
            {run.reps.map((reps, set) => (
              <OctagonMark key={set} label={String(reps)} filled={!run.warmup} record={record && run.top} size={38} />
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}
