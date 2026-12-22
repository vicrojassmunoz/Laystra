import { View } from "react-native";

import { makeStyles, space } from "../theme/theme";
import { formatWeight } from "../utils/format";
import Txt from "./ui/Txt";

const useStyles = makeStyles(({ colors }) => ({
  locked: {
    flex: 1,
    // minWidth: 0: en web el <input> vecino impone su ancho intrínseco y, sin
    // esto, este bloque se aplastaba hasta una tira vertical de letras.
    minWidth: 0,
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: space.sm,
    alignItems: "center",
    borderBottomWidth: 1.5,
    borderBottomColor: colors.separator,
  },
}));

// Peso de una serie con el peso corporal: se ve, pero no se escribe.
export default function LockedBodyweightLabel({ bodyWeightKg }: { bodyWeightKg: number | null }) {
  const styles = useStyles();
  return (
    <View style={styles.locked}>
      <Txt variant="body" tone="secondary" numeric numberOfLines={1}>
        {bodyWeightKg !== null && bodyWeightKg > 0 ? formatWeight(bodyWeightKg, "kg") : "PC"}
      </Txt>
    </View>
  );
}
