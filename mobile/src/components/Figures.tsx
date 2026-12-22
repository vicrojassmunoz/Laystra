import { Image, ImageSourcePropType, View } from "react-native";

import { makeStyles, pigment, useTheme } from "../theme/theme";
import { Figure } from "../utils/figure";

// Figuras recortadas de vasijas reales. Origen y licencias en
// assets/figuras/CREDITOS.md; reglas de uso en DESIGN.md.
const MEDALLIONS: Record<Figure, { light: ImageSourcePropType; dark: ImageSourcePropType }> = {
  heracles: {
    light: require("../../assets/figuras/medallon-heracles-claro.png"),
    dark: require("../../assets/figuras/medallon-heracles-oscuro.png"),
  },
  atenea: {
    light: require("../../assets/figuras/medallon-atenea-claro.png"),
    dark: require("../../assets/figuras/medallon-atenea-oscuro.png"),
  },
  castor: {
    light: require("../../assets/figuras/medallon-castor-claro.png"),
    dark: require("../../assets/figuras/medallon-castor-oscuro.png"),
  },
  corredor: {
    light: require("../../assets/figuras/medallon-corredor-claro.png"),
    dark: require("../../assets/figuras/medallon-corredor-oscuro.png"),
  },
};

const SCENES: Record<Figure, { source: ImageSourcePropType; ratio: number; ground: string }> = {
  heracles: {
    source: require("../../assets/figuras/escena-heracles.png"),
    ratio: 1200 / 860,
    ground: pigment.ink,
  },
  atenea: {
    source: require("../../assets/figuras/escena-atenea.png"),
    ratio: 1200 / 860,
    ground: pigment.gold,
  },
  castor: {
    source: require("../../assets/figuras/escena-castor.png"),
    ratio: 1200 / 860,
    ground: pigment.ink,
  },
  corredor: {
    source: require("../../assets/figuras/escena-corredores.png"),
    ratio: 1200 / 750,
    ground: pigment.gold,
  },
};

const useStyles = makeStyles(() => ({
  scene: {
    width: "100%",
    maxHeight: 420,
    borderColor: pigment.gold,
    borderTopWidth: 3,
    borderBottomWidth: 3,
  },
  fill: { width: "100%", height: "100%" },
  // Solo la silueta importa: el PNG es una Λ opaca que se tiñe con tintColor.
  lambda: { opacity: 0.55 },
}));

// Busto en su marco octogonal. dimmed = preparado, aún sin hacer.
export function Medallion({ figure, size, dimmed = false }: { figure: Figure; size: number; dimmed?: boolean }) {
  const { isDark } = useTheme();
  return (
    <Image
      source={MEDALLIONS[figure][isDark ? "dark" : "light"]}
      style={{ width: size, height: size, opacity: dimmed ? 0.38 : 1 }}
      accessible={false}
    />
  );
}

// Escena a todo el ancho. Una por pantalla como mucho.
export function Scene({ figure }: { figure: Figure }) {
  const styles = useStyles();
  const { source, ratio, ground } = SCENES[figure];
  return (
    <View style={[styles.scene, { aspectRatio: ratio, backgroundColor: ground }]}>
      <Image source={source} style={styles.fill} resizeMode="contain" accessible={false} />
    </View>
  );
}

// La lambda de Laystra: un día sin nada.
export function Lambda({ size }: { size: number }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Image
      source={require("../../assets/figuras/lambda.png")}
      style={[styles.lambda, { width: size, height: size, tintColor: colors.tint }]}
      accessible={false}
    />
  );
}
