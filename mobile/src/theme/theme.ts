import { createContext, useContext, useMemo } from "react";
import { ImageStyle, StyleSheet, TextStyle, ViewStyle, useColorScheme } from "react-native";

// Laystra — "Native Calm" (ver docs/DESIGN-native-calm.md). Colores semánticos con la misma
// estructura que los system colors de iOS (grouped background / grouped cell /
// label / separator / fill) para que Modo Oscuro sea un par de valores, no un
// rediseño. UN solo tint (teal) para lo interactivo; verde/ámbar/rojo/azul agua/
// dorado solo llevan significado (estado, aviso, destructivo, agua, récord).
export type Colors = {
  bg: string; // fondo de pantalla (systemGroupedBackground)
  surface: string; // celdas y tarjetas (secondarySystemGroupedBackground)
  surfaceInset: string; // inputs y chips dentro de una superficie
  label: string;
  labelSecondary: string;
  labelTertiary: string;
  separator: string;
  fill: string; // relleno neutro de controles (chips, pistas de progreso)
  tint: string;
  onTint: string; // texto/icono sobre el tint
  tintSoft: string; // botón "tinted"
  success: string;
  successSoft: string;
  danger: string;
  dangerSoft: string;
  warning: string;
  warningSoft: string;
  water: string;
  waterSoft: string;
  gold: string;
  goldSoft: string;
};

const light: Colors = {
  bg: "#F2F2F7",
  surface: "#FFFFFF",
  surfaceInset: "#F2F2F7",
  label: "#000000",
  labelSecondary: "rgba(60,60,67,0.76)",
  labelTertiary: "rgba(60,60,67,0.65)",
  separator: "rgba(60,60,67,0.18)",
  fill: "rgba(120,120,128,0.12)",
  tint: "#09695F",
  onTint: "#FFFFFF",
  tintSoft: "rgba(9,105,95,0.12)",
  success: "#146C2E",
  successSoft: "rgba(20,108,46,0.14)",
  danger: "#D70015",
  dangerSoft: "rgba(215,0,21,0.10)",
  warning: "#874A00",
  warningSoft: "rgba(135,74,0,0.14)",
  water: "#0A6BC4",
  waterSoft: "rgba(10,107,196,0.12)",
  gold: "#8A5C00",
  goldSoft: "rgba(138,92,0,0.14)",
};

const dark: Colors = {
  bg: "#000000",
  surface: "#1C1C1E",
  surfaceInset: "#2C2C2E",
  label: "#FFFFFF",
  labelSecondary: "rgba(235,235,245,0.62)",
  labelTertiary: "rgba(235,235,245,0.30)",
  separator: "rgba(84,84,88,0.65)",
  fill: "rgba(120,120,128,0.24)",
  tint: "#3FD0BF",
  onTint: "#00201C",
  tintSoft: "rgba(63,208,191,0.18)",
  success: "#32D74B",
  successSoft: "rgba(50,215,75,0.18)",
  danger: "#FF453A",
  dangerSoft: "rgba(255,69,58,0.18)",
  warning: "#FF9F0A",
  warningSoft: "rgba(255,159,10,0.18)",
  water: "#64B5FF",
  waterSoft: "rgba(100,181,255,0.18)",
  gold: "#FFD60A",
  goldSoft: "rgba(255,214,10,0.16)",
};

// "La vasija" (ver DESIGN.md): negro, dorado y arena. En claro lo interactivo es
// tinta negra, porque el dorado sobre arena no llega al contraste mínimo.
const vasijaLight: Colors = {
  bg: "#E9DCBF",
  surface: "#DCCB9F",
  surfaceInset: "#E9DCBF",
  label: "#110E09",
  labelSecondary: "#5A4D34",
  labelTertiary: "#63553A",
  separator: "rgba(17,14,9,0.28)",
  fill: "rgba(17,14,9,0.12)",
  tint: "#110E09",
  onTint: "#F6E8CC",
  tintSoft: "rgba(17,14,9,0.10)",
  success: "#2F5522",
  successSoft: "rgba(47,85,34,0.16)",
  danger: "#9B1C12",
  dangerSoft: "rgba(155,28,18,0.12)",
  warning: "#7A381C",
  warningSoft: "rgba(122,56,28,0.14)",
  water: "#1F4E6B",
  waterSoft: "rgba(31,78,107,0.14)",
  gold: "#6B4A0E",
  goldSoft: "rgba(201,151,63,0.35)",
};

const vasijaDark: Colors = {
  bg: "#110E09",
  surface: "#241D12",
  surfaceInset: "#110E09",
  label: "#F6E8CC",
  labelSecondary: "#BBAA85",
  labelTertiary: "#93835F",
  separator: "rgba(201,151,63,0.35)",
  fill: "rgba(201,151,63,0.18)",
  tint: "#C9973F",
  onTint: "#110E09",
  tintSoft: "rgba(201,151,63,0.18)",
  success: "#9DB86A",
  successSoft: "rgba(157,184,106,0.18)",
  danger: "#F0806A",
  dangerSoft: "rgba(240,128,106,0.18)",
  warning: "#E39A62",
  warningSoft: "rgba(227,154,98,0.18)",
  water: "#8DB9CC",
  waterSoft: "rgba(141,185,204,0.18)",
  gold: "#C9973F",
  goldSoft: "rgba(201,151,63,0.18)",
};

// Los cuatro pigmentos de las escenas. No cambian con el modo claro/oscuro.
export const pigment = { gold: "#C9973F", ink: "#110E09", ivory: "#F6E8CC", bronze: "#7A381C" } as const;

// Fuentes propias. Cada peso es una familia: en RN, fontWeight sobre una fuente
// cargada a mano no elige otro archivo.
export type Fonts = { display: string; body: string; bodyBold: string };
const vasijaFonts: Fonts = {
  display: "Piazzolla-Black",
  body: "SofiaSans-Medium",
  bodyBold: "SofiaSans-Bold",
};

// Qué diseño usa cada parte de la app mientras se migra pantalla a pantalla. Un
// Context lo heredan todos los hijos: dentro de <DesignContext.Provider
// value="vasija"> los componentes de ui/ se pintan con el estilo nuevo.
export type Design = "calm" | "vasija";
export const DesignContext = createContext<Design>("calm");

// Estilos de texto de iOS (tamaño/interlineado/peso de las HIG). Sin fontFamily:
// RN usa San Francisco en iOS y sigue Dynamic Type automáticamente.
export type TypeStyle = Pick<TextStyle, "fontSize" | "lineHeight" | "fontWeight" | "letterSpacing">;

export const type = {
  largeTitle: { fontSize: 34, lineHeight: 41, fontWeight: "700", letterSpacing: 0.3 },
  title1: { fontSize: 28, lineHeight: 34, fontWeight: "700", letterSpacing: 0.3 },
  title2: { fontSize: 22, lineHeight: 28, fontWeight: "700", letterSpacing: 0.3 },
  title3: { fontSize: 20, lineHeight: 25, fontWeight: "600", letterSpacing: 0.3 },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: "600", letterSpacing: -0.4 },
  body: { fontSize: 17, lineHeight: 22, fontWeight: "400", letterSpacing: -0.4 },
  callout: { fontSize: 16, lineHeight: 21, fontWeight: "400", letterSpacing: -0.3 },
  subhead: { fontSize: 15, lineHeight: 20, fontWeight: "400", letterSpacing: -0.2 },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: "400", letterSpacing: -0.1 },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: "400", letterSpacing: 0 },
} as const satisfies Record<string, TypeStyle>;

export type TypeVariant = keyof typeof type;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;
export const radius = { control: 10, card: 12, pill: 999 } as const;
// Mínimo táctil de las HIG (pt).
export const TOUCH = 44;

export type Theme = {
  colors: Colors;
  isDark: boolean;
  // null = fuente del sistema.
  fonts: Fonts | null;
};

export function useTheme(): Theme {
  const scheme = useColorScheme();
  const isDark = scheme === "dark";
  const design = useContext(DesignContext);
  return useMemo(() => {
    const palette = palettes[design];
    return {
      colors: isDark ? palette.dark : palette.light,
      isDark,
      fonts: design === "vasija" ? vasijaFonts : null,
    };
  }, [isDark, design]);
}

export const palettes = {
  calm: { light, dark },
  vasija: { light: vasijaLight, dark: vasijaDark },
} satisfies Record<Design, { light: Colors; dark: Colors }>;

// Hoja de estilos que depende del tema: `const useStyles = makeStyles((t) => ({...}))`
// y dentro del componente `const styles = useStyles()`.
type StyleMap = Record<string, ViewStyle | TextStyle | ImageStyle>;

export function makeStyles<T extends StyleMap>(factory: (theme: Theme) => T) {
  return function useStyles(): T {
    const theme = useTheme();
    return useMemo(() => StyleSheet.create(factory(theme)) as T, [theme]);
  };
}
