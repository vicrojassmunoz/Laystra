import { Image, View } from "react-native";

import { makeStyles, useTheme } from "../../theme/theme";
import Txt from "./Txt";

const FILLED = require("../../../assets/figuras/octogono.png");
const OUTLINE = require("../../../assets/figuras/octogono-borde.png");

const useStyles = makeStyles(() => ({
  box: { alignItems: "center", justifyContent: "center" },
  shape: { position: "absolute" },
}));

// Casilla octogonal: hueca = por hacer, rellena = hecha. Dentro, el número de serie
// o nada. RN no recorta en polígono: es un PNG teñido con el color del tema.
export default function OctagonMark({
  label,
  filled,
  size = 44,
  color,
}: {
  label?: string;
  filled: boolean;
  size?: number;
  // Sobre barniz o dorado, igual en los dos modos.
  color?: string;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const box = { width: size, height: size };
  return (
    <View style={[styles.box, box]}>
      <Image
        source={filled ? FILLED : OUTLINE}
        style={[styles.shape, box, { tintColor: color ?? colors.tint }]}
        accessible={false}
      />
      {label ? (
        <Txt
          variant={label.length > 2 ? "caption" : "callout"}
          weight="700"
          numeric
          // La casilla no crece con la letra del sistema.
          maxFontSizeMultiplier={1.15}
          style={{ textAlign: "center", color: filled ? colors.onTint : colors.label }}
        >
          {label}
        </Txt>
      ) : null}
    </View>
  );
}
