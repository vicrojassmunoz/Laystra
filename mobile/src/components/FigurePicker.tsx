import { View } from "react-native";

import { makeStyles, space } from "../theme/theme";
import { Figure } from "../utils/figure";
import { Medallion } from "./Figures";
import PressableScale from "./ui/PressableScale";
import Txt from "./ui/Txt";

const OPTIONS: { figure: Figure; name: string }[] = [
  { figure: "heracles", name: "Heracles" },
  { figure: "atenea", name: "Atenea" },
  { figure: "aquiles", name: "Aquiles" },
  { figure: "ayax", name: "Áyax" },
  { figure: "hermes", name: "Hermes" },
  { figure: "nike", name: "Nike" },
  { figure: "corredor", name: "Corredor" },
  { figure: "castor", name: "Cástor" },
];

const useStyles = makeStyles(({ colors }) => ({
  wrap: { gap: space.sm },
  row: { flexDirection: "row", flexWrap: "wrap", rowGap: space.md },
  // Cuatro por fila.
  cell: { width: "25%", alignItems: "center" },
  option: { alignItems: "center", gap: space.xs, paddingBottom: space.xs, borderBottomWidth: 3 },
  marked: { borderBottomColor: colors.tint },
  unmarked: { borderBottomColor: "transparent" },
}));

// Figura de una rutina. value = la elegida (null = automática); automatic = la que
// saldría sin elegir, si ya se sabe.
export default function FigurePicker({
  value,
  automatic,
  onChange,
}: {
  value: Figure | null;
  automatic: Figure | null;
  onChange: (figure: Figure | null) => void;
}) {
  const styles = useStyles();
  const shown = value ?? automatic;
  return (
    <View style={styles.wrap}>
      <Txt variant="headline">Figura</Txt>
      <View style={styles.row} accessibilityRole="radiogroup">
        {OPTIONS.map(({ figure, name }) => {
          const marked = shown === figure;
          return (
            <View key={figure} style={styles.cell}>
              <PressableScale
                // Tocar la elegida vuelve a la automática.
                onPress={() => onChange(value === figure ? null : figure)}
                accessibilityRole="radio"
                accessibilityState={{ checked: marked }}
                accessibilityLabel={name}
                boxStyle={[styles.option, marked ? styles.marked : styles.unmarked]}
              >
                <Medallion figure={figure} size={64} opacity={marked ? 1 : 0.38} />
                <Txt variant="footnote" weight={marked ? "700" : undefined}>
                  {name}
                </Txt>
              </PressableScale>
            </View>
          );
        })}
      </View>
      <Txt variant="footnote" tone="secondary">
        {value === null
          ? "Si no eliges, sale según el nombre de la rutina."
          : "Tócala otra vez para volver a la automática."}
      </Txt>
    </View>
  );
}
