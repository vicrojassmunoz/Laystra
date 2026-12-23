import { Image, ImageSourcePropType, View } from "react-native";

import { makeStyles, pigment, space } from "../theme/theme";
import Tile from "./ui/Tile";
import Txt from "./ui/Txt";

type Destination = "Rutinas" | "Historial" | "Analisis" | "Progreso";

// En damero: negro y dorado se alternan también entre filas.
const PANELS: { to: Destination; title: string; source: ImageSourcePropType; black: boolean }[] = [
  { to: "Rutinas", title: "Rutinas", source: require("../../assets/figuras/friso-rutinas.png"), black: true },
  { to: "Historial", title: "Historial", source: require("../../assets/figuras/friso-historial.png"), black: false },
  { to: "Analisis", title: "Análisis", source: require("../../assets/figuras/friso-analisis.png"), black: false },
  { to: "Progreso", title: "Progreso", source: require("../../assets/figuras/friso-progreso.png"), black: true },
];

const useStyles = makeStyles(() => ({
  frieze: { flexDirection: "row", flexWrap: "wrap", gap: space.md, paddingHorizontal: space.lg },
  // Dos por fila: la mitad menos el hueco, y crecen hasta llenarla.
  cell: { flexBasis: "45%", flexGrow: 1 },
  panel: { paddingTop: space.md },
  title: { paddingHorizontal: space.md },
  // La figura apoya en el borde de abajo, como en la vasija.
  art: { width: "100%", aspectRatio: 700 / 460 },
  fill: { width: "100%", height: "100%" },
}));

// El friso del final de Home: las cuatro secciones, cada una con su escena.
export default function Frieze({ onOpen }: { onOpen: (to: Destination) => void }) {
  const styles = useStyles();
  return (
    <View style={styles.frieze}>
      {PANELS.map(({ to, title, source, black }) => (
        <Tile
          key={to}
          tone={black ? "ink" : "gold"}
          onPress={() => onOpen(to)}
          accessibilityLabel={title}
          style={styles.cell}
          faceStyle={styles.panel}
        >
          <Txt
            variant="title3"
            maxFontSizeMultiplier={1.4}
            style={[styles.title, { color: black ? pigment.gold : pigment.ink }]}
          >
            {title}
          </Txt>
          <View style={styles.art}>
            <Image source={source} style={styles.fill} accessible={false} />
          </View>
        </Tile>
      ))}
    </View>
  );
}
