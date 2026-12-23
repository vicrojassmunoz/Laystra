import { View } from "react-native";

import { makeStyles, pigment, space, useTheme } from "../../theme/theme";
import Txt from "./Txt";

const useStyles = makeStyles(({ colors }) => ({
  tag: {
    alignSelf: "flex-start",
    paddingVertical: 2,
    paddingHorizontal: space.sm,
    borderWidth: 1,
    borderColor: colors.tint,
  },
  record: { backgroundColor: pigment.gold, borderColor: pigment.gold },
}));

// Etiqueta corta ("Hoy", "Super-serie"). record = récord: dorado macizo.
export default function Tag({ children, record = false }: { children: string; record?: boolean }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={[styles.tag, record && styles.record]}>
      <Txt variant="caption" weight="700" style={{ color: record ? pigment.ink : colors.tint }}>
        {children}
      </Txt>
    </View>
  );
}
