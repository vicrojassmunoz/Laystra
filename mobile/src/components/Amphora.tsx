import { Image, View } from "react-native";
import Animated, { useReducedMotion } from "react-native-reanimated";

import { VALUE_MS, transition } from "../motion/motion";
import { makeStyles, pigment } from "../theme/theme";

// El ánfora de los corredores y Atenea: el premio de los juegos, que se daba lleno de
// aceite. Contorno e interior salen de tools/figuras/anfora.py, con el mismo lienzo.
const OUTLINE = require("../../assets/figuras/anfora-contorno.png");
const INSIDE = require("../../assets/figuras/anfora-interior.png");
const WIDTH = 317;
const HEIGHT = 488;
// Dentro del lienzo, el interior va de la boca (y = 15) al pie (y = 470).
const TOP = 15 / HEIGHT;
const BOTTOM = (HEIGHT - 470) / HEIGHT;

const useStyles = makeStyles(({ colors }) => ({
  // Una ventana pegada al suelo: lo que asoma del interior es el nivel.
  level: { position: "absolute", left: 0, right: 0, bottom: 0, overflow: "hidden" },
  inside: { position: "absolute", left: 0, bottom: 0, tintColor: pigment.gold },
  outline: { tintColor: colors.tint },
}));

// El agua: `level` (0..1) es lo llena que está. Al beber sube con una transición, como
// ProgressBar; animar la altura vale porque la ventana no empuja a nadie.
export default function Amphora({ level, height }: { level: number; height: number }) {
  const styles = useStyles();
  const reduced = useReducedMotion();
  const fill = Math.max(0, Math.min(1, level));
  const size = { width: (height * WIDTH) / HEIGHT, height };
  return (
    <View
      style={size}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(fill * 100) }}
    >
      <Animated.View
        style={[
          styles.level,
          { height: fill > 0 ? height * (BOTTOM + fill * (1 - TOP - BOTTOM)) : 0 },
          transition("height", reduced ? 0 : VALUE_MS),
        ]}
      >
        <Image source={INSIDE} style={[styles.inside, size]} accessible={false} />
      </Animated.View>
      <Image source={OUTLINE} style={[styles.outline, size]} accessible={false} />
    </View>
  );
}
