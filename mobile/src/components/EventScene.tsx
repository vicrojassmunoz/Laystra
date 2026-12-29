import { ReactNode } from "react";
import { View } from "react-native";

import { makeStyles, pigment, space } from "../theme/theme";
import { Metope } from "./Figures";
import Ornament from "./Ornament";

const useStyles = makeStyles(() => ({
  scene: { marginHorizontal: -space.xxl, backgroundColor: pigment.ink, flexDirection: "row", minHeight: 220 },
  text: { flex: 1, justifyContent: "center", gap: space.xs, paddingLeft: space.xxl, paddingRight: space.sm, paddingVertical: space.xxl },
}));

// Hermes, el mensajero, trae lo próximo. Barniz negro en los dos modos, con greca debajo.
export default function EventScene({ children }: { children: ReactNode }) {
  const styles = useStyles();
  return (
    <View>
      <View style={styles.scene}>
        <View style={styles.text}>{children}</View>
        <Metope figure="hermes" />
      </View>
      <Ornament kind="meander" />
    </View>
  );
}
