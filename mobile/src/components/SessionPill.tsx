import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useSession } from "../session/SessionContext";
import { makeStyles, space } from "../theme/theme";
import SessionClock from "./SessionClock";
import Txt from "./ui/Txt";
import PressableScale from "./ui/PressableScale";

const useStyles = makeStyles(({ colors }) => ({
  wrap: {
    position: "absolute",
    right: space.md,
    zIndex: 1000,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    minHeight: 36,
    paddingHorizontal: space.md,
    backgroundColor: colors.bg,
    borderWidth: 1.5,
    borderColor: colors.tint,
  },
}));

// Indicador flotante "tu sesión sigue en marcha", visible en todas las pantallas
// salvo en la propia sesión y en Home, que ya la muestra. Toque = volver a ella.
export default function SessionPill({
  currentRoute,
  onPress,
}: {
  currentRoute: string | undefined;
  onPress: () => void;
}) {
  const styles = useStyles();
  const { active, startedAt, pausedAt } = useSession();
  const insets = useSafeAreaInsets();

  if (!active || currentRoute === "Sesion" || currentRoute === "Home") {
    return null;
  }

  const paused = pausedAt !== null;
  // Preparada: sesión abierta pero el cronómetro aún no corre.
  const preparing = startedAt === null;

  return (
    // Aparece / desaparece con un fundido corto (elemento "ocasional").
    <Animated.View
      entering={FadeIn.duration(180)}
      exiting={FadeOut.duration(120)}
      style={[styles.wrap, { top: insets.top + 6 }]}
    >
      <PressableScale
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={
          preparing
            ? "Volver a la sesión preparada"
            : paused
              ? "Volver a la sesión en pausa"
              : "Volver a la sesión en curso"
        }
        hitSlop={8}
        boxStyle={styles.pill}
      >
        {preparing ? (
          <Txt variant="subhead" weight="700">
            Sesión preparada
          </Txt>
        ) : (
          <SessionClock
            startedAt={startedAt}
            pausedAt={pausedAt}
            variant="subhead"
            tone={paused ? "warning" : "label"}
          />
        )}
      </PressableScale>
    </Animated.View>
  );
}
