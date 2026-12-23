import { Image, ImageSourcePropType, View } from "react-native";
import Animated, { useReducedMotion } from "react-native-reanimated";

import { VALUE_MS, transition } from "../motion/motion";
import { makeStyles, pigment } from "../theme/theme";

// Contorno e interior comparten lienzo (width × height, en píxeles de la imagen); el
// interior va de `top` a `bottom` dentro de él.
export type FillPiece = {
  outline: ImageSourcePropType;
  inside: ImageSourcePropType;
  width: number;
  height: number;
  top: number;
  bottom: number;
};

const useStyles = makeStyles(({ colors }) => ({
  // Una ventana pegada al suelo: lo que asoma del interior es el nivel.
  level: { position: "absolute", left: 0, right: 0, bottom: 0, overflow: "hidden" },
  inside: { position: "absolute", left: 0, bottom: 0, tintColor: pigment.gold },
  outline: { tintColor: colors.tint },
}));

// Una figura que se llena de dorado: `level` (0..1) es la parte del objetivo. Sube con
// una transición, como ProgressBar; animar la altura vale porque la ventana no empuja a nadie.
export default function FillFigure({ piece, level, height }: { piece: FillPiece; level: number; height: number }) {
  const styles = useStyles();
  const reduced = useReducedMotion();
  const fill = Math.max(0, Math.min(1, level));
  const size = { width: (height * piece.width) / piece.height, height };
  const floor = 1 - piece.bottom / piece.height;
  const span = (piece.bottom - piece.top) / piece.height;
  return (
    <View
      style={size}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(fill * 100) }}
    >
      <Animated.View
        style={[
          styles.level,
          { height: fill > 0 ? height * (floor + fill * span) : 0 },
          transition("height", reduced ? 0 : VALUE_MS),
        ]}
      >
        <Image source={piece.inside} style={[styles.inside, size]} accessible={false} />
      </Animated.View>
      <Image source={piece.outline} style={[styles.outline, size]} accessible={false} />
    </View>
  );
}
