import { useState } from "react";
import { View } from "react-native";

import { haptic } from "../motion/motion";
import { TOUCH, makeStyles, space } from "../theme/theme";
import { likelyReps } from "../utils/oddReps";
import { parseReps } from "../utils/pr";
import Button from "./ui/Button";
import Txt from "./ui/Txt";

const useStyles = makeStyles(() => ({
  wrap: { marginLeft: TOUCH + space.sm, gap: space.xs },
  options: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
}));

// Pregunta por unas reps que parecen una errata. No bloquea: se puede seguir sin contestar.
export default function OddRepsLine({
  reps,
  target,
  onChange,
}: {
  reps: string;
  target?: number;
  onChange: (reps: string) => void;
}) {
  const styles = useStyles();
  // Las que ya se han dado por buenas; si se cambian, vuelve a preguntar.
  const [confirmed, setConfirmed] = useState<string | null>(null);
  const typed = parseReps(reps);
  const likely = likelyReps(typed, target);
  if (likely === null || confirmed === reps) return null;

  return (
    <View style={styles.wrap}>
      <Txt variant="footnote" tone="secondary" numeric>
        ¿Seguro que son {typed} reps?
      </Txt>
      <View style={styles.options}>
        <Button
          title={`Son ${likely}`}
          variant="tinted"
          size="compact"
          onPress={() => {
            haptic.tick();
            onChange(String(likely));
          }}
        />
        <Button
          title={`Sí, ${typed}`}
          variant="plain"
          size="compact"
          onPress={() => {
            haptic.tick();
            setConfirmed(reps);
          }}
        />
      </View>
    </View>
  );
}
