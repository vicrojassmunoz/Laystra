import { Image, ImageSourcePropType, View, useWindowDimensions } from "react-native";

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
  aquiles: {
    light: require("../../assets/figuras/medallon-aquiles-claro.png"),
    dark: require("../../assets/figuras/medallon-aquiles-oscuro.png"),
  },
  ayax: {
    light: require("../../assets/figuras/medallon-ayax-claro.png"),
    dark: require("../../assets/figuras/medallon-ayax-oscuro.png"),
  },
  hermes: {
    light: require("../../assets/figuras/medallon-hermes-claro.png"),
    dark: require("../../assets/figuras/medallon-hermes-oscuro.png"),
  },
  nike: {
    light: require("../../assets/figuras/medallon-nike-claro.png"),
    dark: require("../../assets/figuras/medallon-nike-oscuro.png"),
  },
};

const REST = {
  light: require("../../assets/figuras/medallon-descanso-claro.png"),
  dark: require("../../assets/figuras/medallon-descanso-oscuro.png"),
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
  aquiles: {
    source: require("../../assets/figuras/escena-aquiles.png"),
    ratio: 1200 / 860,
    ground: pigment.gold,
  },
  ayax: {
    source: require("../../assets/figuras/escena-ayax.png"),
    ratio: 1200 / 860,
    ground: pigment.gold,
  },
  hermes: {
    source: require("../../assets/figuras/escena-hermes.png"),
    ratio: 1200 / 860,
    ground: pigment.ink,
  },
  nike: {
    source: require("../../assets/figuras/escena-nike.png"),
    ratio: 1200 / 860,
    ground: pigment.ink,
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
  bare: { borderTopWidth: 0, borderBottomWidth: 0 },
  fill: { width: "100%", height: "100%" },
}));

// Busto en su marco octogonal. Apagado: preparado sin hacer, o no elegido.
export function Medallion({
  figure,
  size,
  opacity = 1,
  onInk = false,
}: {
  figure: Figure;
  size: number;
  opacity?: number;
  // Sobre una pieza negra, el marco dorado también en claro.
  onInk?: boolean;
}) {
  const { isDark } = useTheme();
  return (
    <Image
      source={MEDALLIONS[figure][isDark || onInk ? "dark" : "light"]}
      style={{ width: size, height: size, opacity }}
      accessible={false}
    />
  );
}

// El fondo sobre el que está pintada la escena.
export const sceneGround = (figure: Figure): string => SCENES[figure].ground;

// Escena a todo el ancho. Una por pantalla como mucho. framed=false si ya va entre cenefas.
export function Scene({ figure, framed = true }: { figure: Figure; framed?: boolean }) {
  const styles = useStyles();
  const { source, ratio, ground } = SCENES[figure];
  return (
    <View style={[styles.scene, !framed && styles.bare, { aspectRatio: ratio, backgroundColor: ground }]}>
      <Image source={source} style={styles.fill} resizeMode="contain" accessible={false} />
    </View>
  );
}

// La figura de una escena junto a un texto, apoyada abajo a la derecha. Va sobre
// sceneGround: el borde de la imagen no se nota.
export function Metope({ figure }: { figure: Figure }) {
  const { width } = useWindowDimensions();
  const { source, ratio } = SCENES[figure];
  const box = Math.round(width * (width < 360 ? 0.48 : 0.56));
  return (
    <Image
      source={source}
      style={{
        width: box,
        height: box / ratio,
        alignSelf: "flex-end",
        // Su escena corta a Aquiles por la izquierda: girado, el corte cae en el borde de la pantalla.
        transform: [{ scaleX: figure === "aquiles" ? -1 : 1 }],
      }}
      accessible={false}
    />
  );
}

// La letra del icono: la lambda ática, con forma de L.
export function Letter({ size, color }: { size: number; color?: string }) {
  const { colors } = useTheme();
  return (
    <Image
      source={require("../../assets/figuras/letra.png")}
      style={{ width: size, height: size, tintColor: color ?? colors.tint }}
      accessible={false}
    />
  );
}

// Un día sin entreno: Heracles recostado en el banquete, en bronce para que brillen
// los días entrenados.
export function RestMedallion({ size, onInk = false }: { size: number; onInk?: boolean }) {
  const { isDark } = useTheme();
  return <Image source={REST[isDark || onInk ? "dark" : "light"]} style={{ width: size, height: size }} accessible={false} />;
}
