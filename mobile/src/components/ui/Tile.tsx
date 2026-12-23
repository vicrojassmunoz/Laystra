import { ReactNode, useState } from "react";
import { Pressable, StyleProp, View, ViewStyle } from "react-native";
import Animated, { useReducedMotion } from "react-native-reanimated";

import { PRESS_MS, transition } from "../../motion/motion";
import { makeStyles, pigment } from "../../theme/theme";

// Grosor del canto. Al pulsar, la pieza baja justo esto.
const EDGE = 5;

const useStyles = makeStyles(({ colors, isDark }) => ({
  outer: { paddingBottom: EDGE },
  edge: { position: "absolute", top: EDGE, left: 0, right: 0, bottom: 0 },
  face: { flexGrow: 1, borderWidth: 1.5 },
  // Barro: campos y datos. Barniz: la semana y el friso negro. Dorado: el friso dorado.
  clay: { backgroundColor: colors.surface, borderColor: colors.tint },
  clayEdge: { backgroundColor: colors.tint },
  glaze: { backgroundColor: isDark ? colors.surface : pigment.ink, borderColor: pigment.gold },
  glazeEdge: { backgroundColor: pigment.gold },
  ink: { backgroundColor: pigment.ink, borderColor: pigment.gold },
  inkEdge: { backgroundColor: pigment.gold },
  gold: { backgroundColor: pigment.gold, borderColor: pigment.gold },
  goldEdge: { backgroundColor: pigment.bronze },
  flat: { backgroundColor: "transparent", borderColor: colors.separator },
}));

type Props = {
  children: ReactNode;
  tone?: "clay" | "glaze" | "ink" | "gold";
  // Sin onPress es un dato: sin canto ni fondo, no parece un botón.
  onPress?: () => void;
  accessibilityLabel?: string;
  // Falso si dentro hay otros botones: VoiceOver debe llegar a ellos.
  accessible?: boolean;
  style?: StyleProp<ViewStyle>;
  faceStyle?: StyleProp<ViewStyle>;
};

// Pieza que se pulsa: una losa con canto, como una tecla. El canto dice "tócame" sin
// sombras ni degradados, y al presionar la pieza se hunde sobre él.
export default function Tile({
  children,
  tone = "clay",
  onPress,
  accessibilityLabel,
  accessible = true,
  style,
  faceStyle,
}: Props) {
  const styles = useStyles();
  const [pressed, setPressed] = useState(false);
  const reduced = useReducedMotion();

  if (!onPress) {
    return (
      <View style={[styles.outer, style]}>
        <View style={[styles.face, styles.flat, faceStyle]}>{children}</View>
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      accessible={accessible}
      accessibilityRole={accessible ? "button" : undefined}
      accessibilityLabel={accessibilityLabel}
      style={[styles.outer, style]}
    >
      <View style={[styles.edge, styles[`${tone}Edge`]]} />
      <Animated.View
        style={[
          styles.face,
          styles[tone],
          faceStyle,
          transition(["transform", "opacity"], PRESS_MS),
          { transform: [{ translateY: pressed && !reduced ? EDGE : 0 }], opacity: pressed && reduced ? 0.8 : 1 },
        ]}
      >
        {children}
      </Animated.View>
    </Pressable>
  );
}
