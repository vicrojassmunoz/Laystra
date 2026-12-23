import { Image, ImageSourcePropType, View } from "react-native";

import { makeStyles, pigment } from "../theme/theme";

// El atleta de las halteras (friso de Progreso), entero y cortado por músculos con
// tools/figuras/atleta.py. Todas las piezas comparten lienzo: se apilan y se tiñen.
const BODY = require("../../assets/figuras/atleta-cuerpo.png");
const WEIGHTS = require("../../assets/figuras/atleta-pesas.png");
// Cardio no tiene sitio en el cuerpo.
const MUSCLES: Record<string, ImageSourcePropType> = {
  Pecho: require("../../assets/figuras/atleta-pecho.png"),
  Espalda: require("../../assets/figuras/atleta-espalda.png"),
  Hombros: require("../../assets/figuras/atleta-hombros.png"),
  Bíceps: require("../../assets/figuras/atleta-biceps.png"),
  Tríceps: require("../../assets/figuras/atleta-triceps.png"),
  Piernas: require("../../assets/figuras/atleta-piernas.png"),
  Core: require("../../assets/figuras/atleta-core.png"),
};
const STONE = require("../../assets/figuras/haltera.png");
const STONE_RATIO = 300 / 177;

export const onBody = (muscle: string): boolean => muscle in MUSCLES;

const useStyles = makeStyles(() => ({
  canvas: { width: "100%", aspectRatio: 972 / 733 },
  layer: { position: "absolute", width: "100%", height: "100%" },
}));

// Dorado, lo entrenado; bronce, lo que no; marfil, las pesas y el músculo elegido.
export function Athlete({
  trained,
  selected,
}: {
  trained: ReadonlySet<string>;
  selected: string | null;
}) {
  const styles = useStyles();
  const layer = (key: string, source: ImageSourcePropType, tintColor: string) => (
    <Image key={key} source={source} style={[styles.layer, { tintColor }]} accessible={false} />
  );
  return (
    <View style={styles.canvas}>
      {layer("cuerpo", BODY, pigment.bronze)}
      {layer("pesas", WEIGHTS, pigment.ivory)}
      {Object.entries(MUSCLES).map(([muscle, source]) =>
        layer(
          muscle,
          source,
          muscle === selected ? pigment.ivory : trained.has(muscle) ? pigment.gold : pigment.bronze
        )
      )}
    </View>
  );
}

// Su pesa, suelta. `scale` (0..1) es el ancho dentro de su hueco; apoya en el suelo.
export function Stone({ scale, color }: { scale: number; color: string }) {
  return (
    <View style={{ width: "100%", aspectRatio: STONE_RATIO, justifyContent: "flex-end" }}>
      <Image
        source={STONE}
        style={{ width: `${scale * 100}%`, height: `${scale * 100}%`, tintColor: color }}
        accessible={false}
      />
    </View>
  );
}
