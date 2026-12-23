import { View } from "react-native";
import Animated, { useReducedMotion } from "react-native-reanimated";

import { VALUE_MS, transition } from "../../motion/motion";
import { makeStyles, pigment } from "../../theme/theme";

const useStyles = makeStyles(({ colors }) => ({
  track: { borderWidth: 1, borderColor: colors.tint },
  // Dorado en los dos modos: el contorno pone el contraste.
  value: { height: "100%", backgroundColor: pigment.gold },
}));

type Props = {
  // 0..1
  value: number;
  height?: number;
};

// Barra de progreso. Al cambiar el valor (p. ej. al añadir agua) el relleno crece
// con una transición suave -- indica QUÉ cambió. Animar `width` es aceptable aquí
// porque el relleno es un elemento sin hijos que no empuja a nadie (el skill lo
// permite expresamente para barras de progreso).
export default function ProgressBar({ value, height = 10 }: Props) {
  const styles = useStyles();
  const reduced = useReducedMotion();
  const clamped = Math.max(0, Math.min(1, value));

  return (
    <View
      style={[styles.track, { height }]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
    >
      <Animated.View
        style={[
          styles.value,
          { width: `${clamped * 100}%` },
          transition("width", reduced ? 0 : VALUE_MS),
        ]}
      />
    </View>
  );
}
