import { Children, ReactNode, isValidElement } from "react";
import { StyleProp, View, ViewStyle } from "react-native";

import { makeStyles, space } from "../../theme/theme";
import Txt from "./Txt";

const useStyles = makeStyles(({ colors }) => ({
  card: { gap: space.md },
  rule: { borderTopWidth: 1, borderTopColor: colors.separator, paddingTop: space.lg },
  header: { marginBottom: space.sm },
  footer: { marginTop: space.sm },
  row: { borderTopWidth: 1, borderTopColor: colors.separator },
}));

// Bloque de contenido: un filete arriba y nada más (ni fondo ni esquinas).
export function Card({
  children,
  rule = true,
  style,
}: {
  children: ReactNode;
  // false en el primer bloque de una pantalla: bajo la cabecera el filete sobra.
  rule?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useStyles();
  return <View style={[styles.card, rule && styles.rule, style]}>{children}</View>;
}

// Título de sección.
export function SectionHeader({ children }: { children: string }) {
  const styles = useStyles();
  return (
    <View style={styles.header}>
      <Txt variant="title3" accessibilityRole="header">
        {children}
      </Txt>
    </View>
  );
}

// Lista: título opcional, filas separadas por filetes y pie opcional. Los hijos suelen ser <Row/>.
export function Section({
  title,
  footer,
  rule = true,
  children,
}: {
  title?: string;
  footer?: string;
  // false: las filas se separan solo con aire.
  rule?: boolean;
  children: ReactNode;
}) {
  const styles = useStyles();
  const items = Children.toArray(children).filter(isValidElement);

  return (
    <View>
      {title ? <SectionHeader>{title}</SectionHeader> : null}
      {items.map((child, index) => (
        <View key={index} style={rule && styles.row}>
          {child}
        </View>
      ))}
      {footer ? (
        <View style={styles.footer}>
          <Txt variant="footnote" tone="secondary">
            {footer}
          </Txt>
        </View>
      ) : null}
    </View>
  );
}
