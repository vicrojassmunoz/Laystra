import { Image, View } from "react-native";

import { makeStyles, pigment, useTheme } from "../../theme/theme";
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
  record = false,
  size = 44,
}: {
  label?: string;
  filled: boolean;
  // Récord: cambia de pigmento como en la gráfica, dorado en claro y marfil en oscuro.
  record?: boolean;
  size?: number;
}) {
  const styles = useStyles();
  const { colors, isDark } = useTheme();
  const fill = !record ? colors.tint : isDark ? colors.label : pigment.gold;
  const box = { width: size, height: size };
  return (
    <View style={[styles.box, box]}>
      <Image
        source={filled ? FILLED : OUTLINE}
        style={[styles.shape, box, { tintColor: fill }]}
        accessible={false}
      />
      {label ? (
        <Txt
          variant={label.length > 2 ? "caption" : "callout"}
          weight="700"
          numeric
          // La casilla no crece con la letra del sistema.
          maxFontSizeMultiplier={1.15}
          style={{ textAlign: "center", color: record ? pigment.ink : filled ? colors.onTint : colors.label }}
        >
          {label}
        </Txt>
      ) : null}
    </View>
  );
}
