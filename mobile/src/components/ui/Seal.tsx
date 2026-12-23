import { Image, View } from "react-native";

import { makeStyles, pigment, useTheme } from "../../theme/theme";
import Icon, { IconName } from "./Icon";

const useStyles = makeStyles(() => ({
  box: { alignItems: "center", justifyContent: "center" },
  shape: { position: "absolute" },
}));

// Octógono macizo con un icono: qué pasa al tocar la pieza que lo lleva (entrar,
// añadir, editar). gold: sobre una pieza negra.
export default function Seal({ icon, size = 32, gold = false }: { icon: IconName; size?: number; gold?: boolean }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const box = { width: size, height: size };
  return (
    <View style={[styles.box, box]}>
      <Image
        source={require("../../../assets/figuras/octogono.png")}
        style={[styles.shape, box, { tintColor: gold ? pigment.gold : colors.tint }]}
        accessible={false}
      />
      <Icon name={icon} size={Math.round(size * 0.5)} color={gold ? pigment.ink : colors.onTint} />
    </View>
  );
}
