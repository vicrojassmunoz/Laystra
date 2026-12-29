import { Image, View } from "react-native";
import Animated, { FadeInLeft } from "react-native-reanimated";

import { makeStyles, pigment, space } from "../theme/theme";
import { ExerciseSummary } from "../utils/workoutSummary";
import Ornament from "./Ornament";
import Txt from "./ui/Txt";

const SHIELD = 52;

const useStyles = makeStyles(() => ({
  band: { marginHorizontal: -space.xxl, paddingHorizontal: space.xxl, paddingVertical: space.xl, gap: space.md },
  run: { flexDirection: "row", alignItems: "center", gap: space.sm },
  // Hombro con hombro, como una falange: cada escudo tapa un poco al anterior.
  row: { flex: 1, flexDirection: "row", flexWrap: "wrap", rowGap: space.xs, paddingRight: 6 },
  shield: { width: SHIELD, height: SHIELD, marginRight: -6, alignItems: "center", justifyContent: "center" },
  layer: { position: "absolute", width: SHIELD, height: SHIELD },
  // Las bajadas de un dropset, junto al escudo de su serie.
  drops: { justifyContent: "center", marginLeft: space.lg },
  weight: { alignItems: "flex-end" },
  record: { paddingHorizontal: space.sm, paddingVertical: 1 },
}));

// Una serie: el escudo de Atenea con sus repeticiones de emblema. Campo marfil, récord;
// solo el aro, calentamiento.
function Shield({ reps, record, warmup, ink }: { reps: number; record: boolean; warmup: boolean; ink: string }) {
  const styles = useStyles();
  return (
    <View style={styles.shield}>
      {warmup ? null : (
        <Image
          source={require("../../assets/figuras/escudo-campo.png")}
          style={[styles.layer, { tintColor: record ? pigment.ivory : pigment.ink }]}
          accessible={false}
        />
      )}
      <Image
        source={require("../../assets/figuras/escudo-aro.png")}
        style={[styles.layer, { tintColor: pigment.bronze }]}
        accessible={false}
      />
      <Txt
        variant={reps > 99 ? "subhead" : "title3"}
        weight="700"
        numeric
        maxFontSizeMultiplier={1}
        style={{ color: warmup ? ink : record ? pigment.ink : pigment.ivory }}
      >
        {reps}
      </Txt>
    </View>
  );
}

// Los ejercicios de un entreno hecho, en franjas negras y doradas como el friso de Home,
// y los rayos del pie de la vasija al final.
export default function ExerciseBands({
  exercises,
  records,
  startOnInk = true,
}: {
  exercises: ExerciseSummary[];
  // Ids de los ejercicios que batieron su peso.
  records?: ReadonlySet<number>;
  startOnInk?: boolean;
}) {
  const styles = useStyles();
  return (
    <View>
      {exercises.map((exercise, index) => {
        const onInk = (index % 2 === 0) === startOnInk;
        const text = onInk ? pigment.ivory : pigment.ink;
        const record = records?.has(exercise.exerciseId) ?? false;
        const spoken = exercise.runs.map(
          (run) => `${run.warmup ? "calentamiento, " : ""}${run.weight} por ${run.reps.join(", ")}${run.drops ? `, con bajadas: ${run.drops.join(", ")}` : ""}`
        );
        return (
          <View
            key={exercise.exerciseId}
            style={[styles.band, { backgroundColor: onInk ? pigment.ink : pigment.gold }]}
            accessible
            accessibilityLabel={[exercise.name, record ? "récord" : null, ...spoken].filter(Boolean).join(". ")}
          >
            <Txt weight="700" style={{ color: text }}>
              {exercise.name}
            </Txt>
            {exercise.runs.map((run, r) => (
              <View key={r} style={styles.run}>
                <View style={styles.row}>
                  {run.reps.map((reps, set) => (
                    <Animated.View key={set} entering={FadeInLeft.duration(260).delay(set * 45)}>
                      <Shield reps={reps} record={record && run.top} warmup={run.warmup} ink={text} />
                    </Animated.View>
                  ))}
                  {run.drops ? (
                    <View style={styles.drops}>
                      {run.drops.map((drop, d) => (
                        <Txt key={d} variant="subhead" numeric style={{ color: text }}>
                          {drop}
                        </Txt>
                      ))}
                    </View>
                  ) : null}
                </View>
                <View style={styles.weight}>
                  <Txt variant={run.warmup ? "subhead" : "title2"} numeric style={{ color: text }}>
                    {run.weight}
                  </Txt>
                  {run.warmup ? (
                    <Txt variant="caption" style={{ color: text }}>
                      Calentamiento
                    </Txt>
                  ) : null}
                  {record && run.top ? (
                    <View style={[styles.record, { backgroundColor: pigment.ivory }]}>
                      <Txt variant="caption" weight="700" style={{ color: pigment.ink }}>
                        Récord
                      </Txt>
                    </View>
                  ) : null}
                </View>
              </View>
            ))}
          </View>
        );
      })}
      <Ornament kind="rays" />
    </View>
  );
}
