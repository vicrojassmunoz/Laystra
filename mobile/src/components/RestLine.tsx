import { useState } from "react";
import { View } from "react-native";

import { makeStyles, space } from "../theme/theme";
import { REST_OPTIONS } from "../utils/restTimer";
import { formatClock } from "./SessionBar";
import Button from "./ui/Button";
import Chip from "./ui/Chip";
import PressableScale from "./ui/PressableScale";
import Txt from "./ui/Txt";

const useStyles = makeStyles(() => ({
  wrap: { gap: space.sm },
  line: { minHeight: 32, alignItems: "center", justifyContent: "center" },
  options: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space.sm },
}));

const label = (seconds: number) => formatClock(seconds).replace(/^0/, "");

// "Descanso 1:40" entre dos series; al tocarlo se corrige.
export default function RestLine({
  seconds,
  editable,
  onChange,
}: {
  seconds: number | null;
  editable: boolean;
  onChange: (seconds: number | null) => void;
}) {
  const styles = useStyles();
  const [open, setOpen] = useState(false);
  const text = seconds === null ? "Descanso sin anotar" : `Descanso ${label(seconds)}`;

  return (
    <View style={styles.wrap}>
      <PressableScale
        onPress={() => setOpen((o) => !o)}
        disabled={!editable}
        accessibilityRole="button"
        accessibilityLabel={`${text}. Corregir`}
        accessibilityState={{ expanded: open }}
        hitSlop={{ top: 6, bottom: 6 }}
        boxStyle={styles.line}
      >
        <Txt variant="footnote" tone={editable ? "tint" : "secondary"} numeric>
          {text}
        </Txt>
      </PressableScale>
      {open && editable ? (
        <View style={styles.options}>
          {REST_OPTIONS.map((option) => (
            <Chip
              key={option}
              label={label(option)}
              selected={seconds === option}
              onPress={() => onChange(option)}
            />
          ))}
          <Button
            title="−15 s"
            variant="tinted"
            size="compact"
            onPress={() => onChange(Math.max(0, (seconds ?? 0) - 15))}
          />
          <Button title="+15 s" variant="tinted" size="compact" onPress={() => onChange((seconds ?? 0) + 15)} />
          <Button title="Sin dato" variant="plain" size="compact" onPress={() => onChange(null)} />
        </View>
      ) : null}
    </View>
  );
}
