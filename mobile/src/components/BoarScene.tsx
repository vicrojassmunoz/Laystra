import { ReactNode } from "react";
import { Image, View } from "react-native";

import { makeStyles, pigment, space } from "../theme/theme";

const useStyles = makeStyles(() => ({
  scene: {
    marginHorizontal: -space.xxl,
    paddingLeft: space.xxl,
    paddingRight: space.lg,
    paddingTop: space.lg,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: space.md,
    backgroundColor: pigment.gold,
  },
  text: { flex: 1, alignSelf: "stretch", justifyContent: "center", gap: space.xs, paddingBottom: space.lg },
  figure: { width: "46%", aspectRatio: 640 / 907 },
  fill: { width: "100%", height: "100%" },
}));

// Heracles carga con el jabalí de Erimanto y el rey que se lo pidió se esconde en una
// tinaja. Tinta sobre dorado en los dos modos, con los pies en el borde.
export default function BoarScene({ children }: { children: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.scene}>
      <View style={styles.text}>{children}</View>
      <View style={styles.figure}>
        <Image
          source={require("../../assets/figuras/heracles-jabali.png")}
          style={styles.fill}
          resizeMode="contain"
          accessible={false}
        />
      </View>
    </View>
  );
}
