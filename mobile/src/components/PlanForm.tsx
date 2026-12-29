import { useState } from "react";
import { ScrollView, View } from "react-native";

import { TOUCH, makeStyles, space } from "../theme/theme";
import { MAX_PLAN_DROPS, MAX_PLAN_SETS, Plan, fillReps } from "../utils/plan";
import { parseReps } from "../utils/pr";
import Button from "./ui/Button";
import Chip from "./ui/Chip";
import TextField from "./ui/TextField";
import Txt from "./ui/Txt";

const useStyles = makeStyles(() => ({
  scroll: { flexShrink: 1 },
  content: { gap: space.lg, paddingBottom: space.md },
  group: { gap: space.sm },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  // Cuatro por línea en 390 pt.
  field: { width: 68, minHeight: TOUCH, textAlign: "center" },
  actions: { flexDirection: "row", gap: space.md, marginTop: space.md },
  action: { flex: 1 },
}));

type Props = {
  // Ver planDraft.
  initial: { reps: string[]; drops: number };
  // Sin historial no hay pesos hasta la primera serie.
  firstTime: boolean;
  // Lo que se dice del ejercicio sin objetivo: "Sin objetivo", "Quitar objetivo".
  skipLabel: string;
  onSkip: () => void;
  onDone: (plan: Plan) => void;
};

// Qué se va a hacer con un ejercicio: series, reps de cada una y bajadas. Va dentro de
// una hoja (al añadirlo o desde sus tres puntos).
export default function PlanForm({ initial, firstTime, skipLabel, onSkip, onDone }: Props) {
  const styles = useStyles();
  const [reps, setReps] = useState(initial.reps);
  const [drops, setDrops] = useState(initial.drops);
  const values = reps.map(parseReps);
  const ready = values.every((n) => n !== null && n > 0);

  // Las series nuevas siguen a la última.
  const resize = (count: number) =>
    setReps((prev) => Array.from({ length: count }, (_, i) => prev[i] ?? prev[prev.length - 1] ?? ""));

  return (
    <>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.group}>
          <Txt variant="headline">Series</Txt>
          <View style={styles.wrap}>
            {Array.from({ length: Math.max(MAX_PLAN_SETS, reps.length) }, (_, i) => i + 1).map((n) => (
              <Chip
                key={n}
                label={String(n)}
                accessibilityLabel={n === 1 ? "1 serie" : `${n} series`}
                selected={reps.length === n}
                onPress={() => resize(n)}
              />
            ))}
          </View>
        </View>
        <View style={styles.group}>
          <Txt variant="headline">Reps de cada serie</Txt>
          <View style={styles.wrap}>
            {reps.map((value, i) => (
              <TextField
                key={i}
                style={styles.field}
                placeholder={String(i + 1)}
                keyboardType="number-pad"
                maxLength={3}
                selectTextOnFocus
                value={value}
                onChangeText={(text) => setReps((prev) => fillReps(prev, i, text))}
                accessibilityLabel={`Reps que buscas en la serie ${i + 1}`}
              />
            ))}
          </View>
        </View>
        <View style={styles.group}>
          <Txt variant="headline">Bajadas en cada serie</Txt>
          <View style={styles.wrap}>
            {Array.from({ length: MAX_PLAN_DROPS + 1 }, (_, n) => (
              <Chip
                key={n}
                label={n === 0 ? "Sin bajadas" : String(n)}
                accessibilityLabel={n === 0 ? undefined : n === 1 ? "1 bajada" : `${n} bajadas`}
                selected={drops === n}
                onPress={() => setDrops(n)}
              />
            ))}
          </View>
        </View>
        {firstTime ? (
          <Txt variant="footnote" tone="secondary">
            Aún no hay datos de este ejercicio: elige tú el peso de la primera serie y con ella salen los demás.
          </Txt>
        ) : null}
      </ScrollView>
      <View style={styles.actions}>
        <Button title={skipLabel} variant="tinted" size="large" style={styles.action} fullWidth onPress={onSkip} />
        <Button
          title="Listo"
          variant="filled"
          size="large"
          style={styles.action}
          fullWidth
          disabled={!ready}
          onPress={() => onDone({ reps: values.map((n) => n!), drops })}
        />
      </View>
    </>
  );
}
