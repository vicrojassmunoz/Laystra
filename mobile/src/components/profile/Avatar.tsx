import { useState } from "react";
import { Image, View } from "react-native";

import { makeStyles, useTheme } from "../../theme/theme";
import { Letter } from "../Figures";
import Txt from "../ui/Txt";

const useStyles = makeStyles(({ colors }) => ({
  circle: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
  },
  overlay: { position: "absolute" },
}));

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  const first = parts[0][0] ?? "";
  const second = parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : "";
  return (first + second).toUpperCase();
}

// Foto de perfil en marco octogonal. Sin foto (o si la imagen falla al cargar) cae
// a las iniciales del nombre y, sin nombre, a la letra del icono. RN no recorta en polígono: las
// esquinas se tapan con un PNG del color del fondo.
export default function Avatar({
  uri,
  name,
  size = 112,
}: {
  uri: string | null;
  name: string;
  size?: number;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const showImage = uri !== null && uri !== failedUri;
  const initials = initialsOf(name);

  return (
    <View
      style={[styles.circle, { width: size, height: size }]}
      accessibilityLabel={showImage ? "Foto de perfil" : "Sin foto de perfil"}
    >
      {showImage ? (
        <Image
          source={{ uri }}
          style={{ width: size, height: size }}
          onError={() => setFailedUri(uri)}
        />
      ) : initials ? (
        <Txt variant={size < 60 ? "headline" : "title1"} maxFontSizeMultiplier={1.2} style={{ color: colors.tint }}>
          {initials}
        </Txt>
      ) : (
        <Letter size={size * 0.5} />
      )}
      <Image
        source={require("../../../assets/figuras/octogono-esquinas.png")}
        style={[styles.overlay, { width: size, height: size, tintColor: colors.bg }]}
        accessible={false}
      />
      <Image
        source={require("../../../assets/figuras/octogono-marco.png")}
        style={[styles.overlay, { width: size, height: size, tintColor: colors.tint }]}
        accessible={false}
      />
    </View>
  );
}
