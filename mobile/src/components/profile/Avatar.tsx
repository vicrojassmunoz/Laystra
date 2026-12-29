import { useState } from "react";
import { Image, View } from "react-native";

import { makeStyles, pigment, useTheme } from "../../theme/theme";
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
  onInk = false,
}: {
  uri: string | null;
  name: string;
  size?: number;
  // Sobre barniz negro, también en claro.
  onInk?: boolean;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const line = onInk ? pigment.gold : colors.tint;
  const ground = onInk ? pigment.ink : colors.bg;
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const showImage = uri !== null && uri !== failedUri;
  const initials = initialsOf(name);

  return (
    <View
      style={[styles.circle, { width: size, height: size }, onInk && { backgroundColor: pigment.ink }]}
      accessibilityLabel={showImage ? "Foto de perfil" : "Sin foto de perfil"}
    >
      {showImage ? (
        <Image
          source={{ uri }}
          style={{ width: size, height: size }}
          onError={() => setFailedUri(uri)}
        />
      ) : initials ? (
        <Txt variant={size < 60 ? "headline" : "title1"} maxFontSizeMultiplier={1.2} style={{ color: line }}>
          {initials}
        </Txt>
      ) : (
        <Letter size={size * 0.5} color={line} />
      )}
      {/* Sobre barniz y sin foto, las esquinas ya son del color del fondo. */}
      {onInk && !showImage ? null : (
        <Image
          source={require("../../../assets/figuras/octogono-esquinas.png")}
          style={[styles.overlay, { width: size, height: size, tintColor: ground }]}
          accessible={false}
        />
      )}
      <Image
        source={require("../../../assets/figuras/octogono-marco.png")}
        style={[styles.overlay, { width: size, height: size, tintColor: line }]}
        accessible={false}
      />
    </View>
  );
}
