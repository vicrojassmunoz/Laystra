import { View } from "react-native";

import { haptic } from "../../motion/motion";
import { makeStyles, space } from "../../theme/theme";
import { Figure } from "../../utils/figure";
import { TRAINING_GOALS, TrainingGoal, goalInfo } from "../../utils/trainingGoal";
import { Medallion } from "../Figures";
import PressableScale from "../ui/PressableScale";
import Txt from "../ui/Txt";

// Heracles carga, Áyax aguanta, los corredores no paran y Cástor va por libre.
const FIGURES: Record<TrainingGoal, Figure> = {
  hipertrofia: "heracles",
  fuerza: "ayax",
  acondicionamiento: "corredor",
  libre: "castor",
};

const useStyles = makeStyles(({ colors }) => ({
  wrap: { gap: space.lg },
  row: { flexDirection: "row", flexWrap: "wrap", rowGap: space.lg },
  // Dos por fila: "Acondicionamiento" no cabe en cuatro.
  cell: { width: "50%", alignItems: "center" },
  option: { alignItems: "center", gap: space.xs, paddingBottom: space.xs, borderBottomWidth: 3 },
  marked: { borderBottomColor: colors.tint },
  unmarked: { borderBottomColor: "transparent" },
}));

// El objetivo del entrenamiento, con una figura cada uno.
export default function GoalPicker({ value, onChange }: { value: TrainingGoal; onChange: (goal: TrainingGoal) => void }) {
  const styles = useStyles();
  return (
    <View style={styles.wrap}>
      <View style={styles.row} accessibilityRole="radiogroup">
        {TRAINING_GOALS.map((goal) => {
          const marked = goal.value === value;
          return (
            <View key={goal.value} style={styles.cell}>
              <PressableScale
                onPress={() => {
                  if (!marked) haptic.tick();
                  onChange(goal.value);
                }}
                accessibilityRole="radio"
                accessibilityState={{ checked: marked }}
                accessibilityLabel={goal.label}
                boxStyle={[styles.option, marked ? styles.marked : styles.unmarked]}
              >
                <Medallion figure={FIGURES[goal.value]} size={72} opacity={marked ? 1 : 0.38} />
                <Txt variant="subhead" weight={marked ? "700" : undefined}>
                  {goal.label}
                </Txt>
              </PressableScale>
            </View>
          );
        })}
      </View>
      <Txt variant="footnote" tone="secondary">
        {goalInfo(value).detail} Marca los pesos y las reps que te sugiere la sesión.
      </Txt>
    </View>
  );
}
