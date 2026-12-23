import { Image, ImageSourcePropType, View, useWindowDimensions } from "react-native";

import { makeStyles, pigment, space } from "../theme/theme";

// Cenefas de la misma ánfora del jabalí. Cada pieza se repite a lo ancho y se tiñe.
const PIECES: Record<string, { source: ImageSourcePropType; ratio: number; height: number; air: number }> = {
  palmette: { source: require("../../assets/figuras/palmeta.png"), ratio: 75 / 210, height: 64, air: 3 },
  meander: { source: require("../../assets/figuras/greca.png"), ratio: 74 / 60, height: 18, air: 5 },
  rays: { source: require("../../assets/figuras/rayo.png"), ratio: 36 / 109, height: 36, air: 0 },
};

const useStyles = makeStyles(() => ({
  band: {
    marginHorizontal: -space.xxl,
    flexDirection: "row",
    justifyContent: "center",
    overflow: "hidden",
    backgroundColor: pigment.gold,
  },
  piece: { flexShrink: 0, tintColor: pigment.ink },
}));

// Franja de adorno de lado a lado, en tinta sobre dorado: separa las partes de una
// pantalla como en una vasija. Palmetas en el cuello, greca entre escenas, rayos al pie.
export default function Ornament({ kind }: { kind: "palmette" | "meander" | "rays" }) {
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const { source, ratio, height, air } = PIECES[kind];
  // Un número entero de piezas: la cenefa nunca acaba cortada.
  const count = Math.round(width / (height * ratio));
  return (
    <View style={[styles.band, { paddingVertical: air }]} accessible={false}>
      {Array.from({ length: count }, (_, index) => (
        <Image key={index} source={source} style={[styles.piece, { width: width / count, height }]} resizeMode="stretch" accessible={false} />
      ))}
    </View>
  );
}
