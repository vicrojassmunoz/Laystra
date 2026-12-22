import { Pressable, View } from "react-native";

import { TOUCH, makeStyles, space, useTheme } from "../../theme/theme";
import Icon from "./Icon";
import Txt from "./Txt";

type Props = {
  title: string;
  hint?: string | null;
  onPress: () => void;
  selected?: boolean;
  disabled?: boolean;
  // Opción especial que encabeza la lista (p. ej. "Entreno libre").
  emphasis?: boolean;
};

// Fila de un selector: nombre, pista debajo y marca si está elegida.
export default function PickerOption({
  title,
  hint,
  onPress,
  selected = false,
  disabled = false,
  emphasis = false,
}: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.text}>
        <Txt
          variant="body"
          tone={disabled ? "tertiary" : "label"}
          weight={selected || emphasis ? "600" : undefined}
        >
          {title}
        </Txt>
        {hint ? (
          <Txt variant="footnote" tone="secondary">
            {hint}
          </Txt>
        ) : null}
      </View>
      {selected ? <Icon name="check" size={22} color={colors.success} /> : null}
    </Pressable>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  row: {
    minHeight: TOUCH,
    paddingVertical: space.md,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.separator,
  },
  pressed: { backgroundColor: colors.fill },
  text: { flex: 1, gap: 1 },
}));
