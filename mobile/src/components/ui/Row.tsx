import { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { makeStyles, space } from "../../theme/theme";
import Txt, { Tone } from "./Txt";

const useStyles = makeStyles(() => ({
  row: {
    minHeight: 50,
    paddingVertical: space.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  pressed: { opacity: 0.6 },
  text: { flex: 1, minWidth: 96, gap: 1 },
  value: { flexShrink: 1, textAlign: "right" },
}));

type Props = {
  title: string;
  subtitle?: string;
  // A la izquierda: el medallón de un entreno.
  leading?: ReactNode;
  // Texto o nodo a la derecha (valor, botón...).
  value?: ReactNode;
  onPress?: () => void;
  titleTone?: Tone;
};

// Fila de lista (≥50 pt): texto a la izquierda y dato en negrita a la derecha.
export default function Row({ title, subtitle, leading, value, onPress, titleTone = "label" }: Props) {
  const styles = useStyles();
  const content = (
    <>
      {leading}
      <View style={styles.text}>
        <Txt variant="body" tone={titleTone}>
          {title}
        </Txt>
        {subtitle ? (
          <Txt variant="footnote" tone="secondary">
            {subtitle}
          </Txt>
        ) : null}
      </View>
      {typeof value === "string" || typeof value === "number" ? (
        <Txt variant="body" weight="700" numeric style={styles.value}>
          {value}
        </Txt>
      ) : (
        value
      )}
    </>
  );

  if (!onPress) {
    return <View style={styles.row}>{content}</View>;
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
}
