import { StyleProp, ViewStyle } from "react-native";

import { haptic } from "../motion/motion";
import { makeStyles, space } from "../theme/theme";
import MuscleMedallion from "./MuscleMedallion";
import PressableScale from "./ui/PressableScale";
import Txt from "./ui/Txt";

const useStyles = makeStyles(() => ({ box: { alignItems: "center", gap: space.xs } }));

// Filtrar por un músculo: su medallón y su nombre. Tocar el elegido lo quita.
export default function MuscleButton({
  muscle,
  count,
  chosen,
  size,
  color,
  chosenColor = color,
  onChoose,
  style,
}: {
  muscle: string;
  // Cuántos ejercicios tiene: solo se lee en voz alta.
  count: number;
  chosen: boolean;
  size: number;
  color: string;
  chosenColor?: string;
  onChoose: (muscle: string | null) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useStyles();
  return (
    <PressableScale
      onPress={() => {
        haptic.tick();
        onChoose(chosen ? null : muscle);
      }}
      accessibilityRole="button"
      accessibilityLabel={`${muscle}, ${count} ${count === 1 ? "ejercicio" : "ejercicios"}`}
      accessibilityState={{ selected: chosen }}
      style={style}
      boxStyle={styles.box}
    >
      <MuscleMedallion muscle={muscle} size={size} chosen={chosen} />
      <Txt
        variant="footnote"
        weight="700"
        numberOfLines={1}
        maxFontSizeMultiplier={1.15}
        style={{ color: chosen ? chosenColor : color }}
      >
        {muscle.split(" /")[0]}
      </Txt>
    </PressableScale>
  );
}
