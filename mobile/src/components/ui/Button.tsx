import { StyleProp, View, ViewStyle } from "react-native";

import { TOUCH, makeStyles, space, useTheme } from "../../theme/theme";
import Icon, { IconName } from "./Icon";
import PressableScale from "./PressableScale";
import Txt from "./Txt";

const useStyles = makeStyles(({ colors }) => ({
  base: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
    borderWidth: 1.5,
    borderColor: "transparent",
  },
  large: { minHeight: 54, paddingHorizontal: space.lg },
  regular: { minHeight: TOUCH, paddingHorizontal: space.lg },
  // "compact" se ve pequeño pero conserva el área táctil de 44 pt vía hitSlop.
  compact: { minHeight: 36, paddingHorizontal: space.md },
  filled: { backgroundColor: colors.label },
  tinted: { borderColor: colors.tint },
  // Sin relleno lateral: el texto se alinea con el del contenido.
  plain: { paddingHorizontal: 0, borderWidth: 0 },
  destructive: { borderColor: colors.danger },
  plainDestructive: { paddingHorizontal: 0, borderWidth: 0 },
  iconOnly: { minWidth: TOUCH, paddingHorizontal: 0 },
  disabled: { opacity: 0.4 },
  full: { alignSelf: "stretch" },
}));

type Variant = "filled" | "tinted" | "plain" | "destructive" | "plainDestructive";

type Props = {
  title: string;
  onPress: () => void;
  variant?: Variant;
  size?: "large" | "regular" | "compact";
  icon?: IconName;
  disabled?: boolean;
  fullWidth?: boolean;
  // Solo icono (el título pasa a ser la etiqueta de accesibilidad).
  iconOnly?: boolean;
  // Sobre barniz o dorado: texto y contorno de este color, igual en los dos modos.
  color?: string;
  style?: StyleProp<ViewStyle>;
};

// Botón de acción. filled = acción principal de la pantalla (una por pantalla);
// tinted = acción secundaria (contorno); plain = terciaria; destructive = borrar/descartar.
// La pulsación escala 0.97 en 120 ms (PressableScale).
export default function Button({
  title,
  onPress,
  variant = "tinted",
  size = "regular",
  icon,
  disabled = false,
  fullWidth = false,
  iconOnly = false,
  color,
  style,
}: Props) {
  const styles = useStyles();
  const { colors } = useTheme();

  const textColor =
    color ? color : variant === "filled"
      ? colors.onTint
      : variant === "destructive" || variant === "plainDestructive"
        ? colors.danger
        : colors.label;

  const verticalSlop = size === "compact" ? 4 : 0;

  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={iconOnly ? title : undefined}
      accessibilityState={{ disabled }}
      hitSlop={{ top: verticalSlop, bottom: verticalSlop, left: 4, right: 4 }}
      style={[fullWidth && styles.full, style]}
      boxStyle={[
        styles.base,
        styles[size],
        styles[variant],
        fullWidth && styles.full,
        iconOnly && styles.iconOnly,
        color && variant === "tinted" ? { borderColor: color } : null,
        disabled && styles.disabled,
      ]}
    >
      {icon ? <Icon name={icon} size={size === "compact" ? 15 : 18} color={textColor} /> : null}
      {iconOnly ? null : (
        <View>
          <Txt
            variant={size === "compact" ? "subhead" : size === "large" ? "title3" : "callout"}
            weight="700"
            style={{ color: textColor }}
          >
            {title}
          </Txt>
        </View>
      )}
    </PressableScale>
  );
}
