import { useMemo } from "react";
import { ImageStyle, StyleSheet, TextStyle, ViewStyle, useColorScheme } from "react-native";

// "La vasija" (ver DESIGN.md): negro, dorado y arena, en claro y oscuro. Los colores
// son semánticos: dicen para qué sirven, no de qué tono son.
export type Colors = {
  bg: string; // fondo de pantalla
  surface: string; // campos y barra de Sesión
  label: string;
  labelSecondary: string;
  labelTertiary: string;
  separator: string;
  tint: string;
  onTint: string; // texto/icono sobre el tint
  success: string;
  danger: string;
  warning: string;
  warningSoft: string;
};

// En claro lo interactivo es tinta negra: el dorado sobre arena no llega al
// contraste mínimo.
const light: Colors = {
  bg: "#E9DCBF",
  surface: "#DCCB9F",
  label: "#110E09",
  labelSecondary: "#5A4D34",
  labelTertiary: "#63553A",
  separator: "rgba(17,14,9,0.28)",
  tint: "#110E09",
  onTint: "#F6E8CC",
  success: "#2F5522",
  danger: "#9B1C12",
  warning: "#7A381C",
  warningSoft: "rgba(122,56,28,0.14)",
};

const dark: Colors = {
  bg: "#110E09",
  surface: "#241D12",
  label: "#F6E8CC",
  labelSecondary: "#BBAA85",
  labelTertiary: "#93835F",
  separator: "rgba(201,151,63,0.35)",
  tint: "#C9973F",
  onTint: "#110E09",
  success: "#9DB86A",
  danger: "#F0806A",
  warning: "#E39A62",
  warningSoft: "rgba(227,154,98,0.18)",
};

// Los cuatro pigmentos de las escenas. No cambian con el modo claro/oscuro.
export const pigment = { gold: "#C9973F", ink: "#110E09", ivory: "#F6E8CC", bronze: "#7A381C" } as const;

// Fuentes propias. Cada peso es una familia: en RN, fontWeight sobre una fuente
// cargada a mano no elige otro archivo.
export const fonts = {
  display: "Piazzolla-Black",
  body: "SofiaSans-Medium",
  bodyBold: "SofiaSans-Bold",
} as const;

// Tamaños de texto de iOS. La fuente la pone Txt según el tamaño y el peso. Los
// títulos llevan más interlineado: Piazzolla es alta y iOS recorta lo que sobresale.
export type TypeStyle = Pick<TextStyle, "fontSize" | "lineHeight" | "fontWeight" | "letterSpacing">;

export const type = {
  largeTitle: { fontSize: 34, lineHeight: 44, fontWeight: "700", letterSpacing: 0.3 },
  title1: { fontSize: 28, lineHeight: 37, fontWeight: "700", letterSpacing: 0.3 },
  title2: { fontSize: 22, lineHeight: 29, fontWeight: "700", letterSpacing: 0.3 },
  title3: { fontSize: 20, lineHeight: 26, fontWeight: "600", letterSpacing: 0.3 },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: "600", letterSpacing: -0.4 },
  body: { fontSize: 17, lineHeight: 22, fontWeight: "400", letterSpacing: -0.4 },
  callout: { fontSize: 16, lineHeight: 21, fontWeight: "400", letterSpacing: -0.3 },
  subhead: { fontSize: 15, lineHeight: 20, fontWeight: "400", letterSpacing: -0.2 },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: "400", letterSpacing: -0.1 },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: "400", letterSpacing: 0 },
} as const satisfies Record<string, TypeStyle>;

export type TypeVariant = keyof typeof type;

// `block`: el aire entre bloques, que hace de separador (no hay filetes).
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32, block: 40 } as const;
// Hojas inferiores: velo detrás, y fondo con filete del color de acento.
export const SCRIM = "rgba(17,14,9,0.6)";
export const sheetSurface = (colors: Colors): ViewStyle => ({
  backgroundColor: colors.bg,
  borderTopWidth: 3,
  borderTopColor: colors.tint,
});
// Mínimo táctil de las HIG (pt).
export const TOUCH = 44;

export type Theme = {
  colors: Colors;
  isDark: boolean;
};

export function useTheme(): Theme {
  const scheme = useColorScheme();
  const isDark = scheme === "dark";
  return useMemo(() => ({ colors: isDark ? dark : light, isDark }), [isDark]);
}

// Hoja de estilos que depende del tema: `const useStyles = makeStyles((t) => ({...}))`
// y dentro del componente `const styles = useStyles()`.
type StyleMap = Record<string, ViewStyle | TextStyle | ImageStyle>;

export function makeStyles<T extends StyleMap>(factory: (theme: Theme) => T) {
  return function useStyles(): T {
    const theme = useTheme();
    return useMemo(() => StyleSheet.create(factory(theme)) as T, [theme]);
  };
}
