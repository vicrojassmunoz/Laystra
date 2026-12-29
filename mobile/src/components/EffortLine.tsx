import { useState } from "react";
import { View } from "react-native";

import { haptic } from "../motion/motion";
import { TOUCH, makeStyles, space, useTheme } from "../theme/theme";
import { EFFORTS, effortLabel } from "../utils/effort";
import PressableScale from "./ui/PressableScale";
import Txt from "./ui/Txt";

const useStyles = makeStyles(({ colors }) => ({
  line: { minHeight: 32, justifyContent: "center", alignSelf: "flex-start", marginLeft: TOUCH + space.sm },
  ask: { gap: space.xs, paddingVertical: space.xs },
  options: { flexDirection: "row", gap: space.xs },
  // Las cinco del mismo ancho; en pantallas estrechas el texto baja a dos líneas.
  slot: { flex: 1 },
  option: {
    minHeight: TOUCH,
    paddingHorizontal: 2,
    borderWidth: 1.5,
    borderColor: colors.separator,
    alignItems: "center",
    justifyContent: "center",
  },
  selected: { backgroundColor: colors.tint, borderColor: colors.tint },
}));

type Props = {
  value: number | null;
  // Nombre de la serie para VoiceOver.
  label: string;
  editable: boolean;
  // Sesión: pregunta sin tener que tocar nada (la última serie hecha).
  ask?: boolean;
  // Historial: ofrecer anotarlo aunque falte.
  showEmpty?: boolean;
  onChange: (effort: number | null) => void;
};

// Cuánto ha costado la serie: cinco opciones que, al elegir, se quedan en su nombre.
// Tocarlo las vuelve a abrir; repetir la elegida la quita.
export default function EffortLine({ value, label, editable, ask = false, showEmpty = false, onChange }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const chosen = effortLabel(value);

  if (editable && (open || (ask && chosen === null))) {
    return (
      <View style={styles.ask}>
        <Txt variant="footnote" tone="secondary">
          ¿Cuánto ha costado?
        </Txt>
        <View style={styles.options}>
          {EFFORTS.map((name, index) => {
            const selected = value === index + 1;
            return (
              <PressableScale
                key={name}
                onPress={() => {
                  haptic.tick();
                  setOpen(false);
                  onChange(selected ? null : index + 1);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={`${name}, ${label}`}
                hitSlop={{ top: 4, bottom: 4 }}
                style={styles.slot}
                boxStyle={[styles.option, selected && styles.selected]}
              >
                <Txt
                  variant="footnote"
                  weight="700"
                  numberOfLines={2}
                  maxFontSizeMultiplier={1.2}
                  style={{ textAlign: "center", color: selected ? colors.onTint : colors.label }}
                >
                  {name}
                </Txt>
              </PressableScale>
            );
          })}
        </View>
      </View>
    );
  }
  if (chosen === null && !(showEmpty && editable)) {
    return null;
  }
  const text = chosen ?? "Esfuerzo sin anotar";
  return (
    <PressableScale
      onPress={() => setOpen(true)}
      disabled={!editable}
      accessibilityRole="button"
      accessibilityLabel={`${chosen ? `Esfuerzo: ${chosen}` : text}, ${label}. Cambiar`}
      hitSlop={{ top: 6, bottom: 6 }}
      boxStyle={styles.line}
    >
      <Txt variant="footnote" tone={editable ? "tint" : "secondary"}>
        {text}
      </Txt>
    </PressableScale>
  );
}
