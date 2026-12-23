import { Image, View } from "react-native";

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

// `level` (0..1): lo llena que está.
export default function Amphora({ level, height }: { level: number; height: number }) {
  const styles = useStyles();
  const size = { width: (height * WIDTH) / HEIGHT, height };
  return (
    <View style={size}>
      {level > 0 ? (
        <View style={[styles.level, { height: height * (BOTTOM + level * (1 - TOP - BOTTOM)) }]}>
          <Image source={INSIDE} style={[styles.inside, size]} accessible={false} />
        </View>
      ) : null}
      <Image source={OUTLINE} style={[styles.outline, size]} accessible={false} />
    </View>
  );
}
