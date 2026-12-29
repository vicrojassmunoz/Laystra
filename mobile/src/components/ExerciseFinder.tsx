import { LayoutChangeEvent, Pressable, View } from "react-native";

import { haptic } from "../motion/motion";
import { TOUCH, makeStyles, pigment, space } from "../theme/theme";
import MuscleMedallion from "./MuscleMedallion";
import Icon from "./ui/Icon";
import PressableScale from "./ui/PressableScale";
import TextField from "./ui/TextField";
import Txt from "./ui/Txt";

const MEDALLION = 64;

const useStyles = makeStyles(() => ({
  finder: { gap: space.xl },
  field: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    borderBottomWidth: 1.5,
    borderBottomColor: pigment.gold,
  },
  input: {
    flex: 1,
    paddingHorizontal: 0,
    borderBottomWidth: 0,
    backgroundColor: "transparent",
    color: pigment.ivory,
  },
  clear: { width: TOUCH, height: TOUCH, marginRight: -space.md, alignItems: "center", justifyContent: "center" },
  // Cuatro por fila: los ocho músculos son dos filas enteras.
  muscles: { flexDirection: "row", flexWrap: "wrap", rowGap: space.lg },
  muscle: { width: "25%" },
  muscleBox: { alignItems: "center", gap: space.xs },
}));

// Encontrar un ejercicio: por su nombre, o tocando el músculo en el cuerpo del atleta. Al
// escribir se quitan los medallones, para que los resultados queden sobre el teclado.
export default function ExerciseFinder({
  muscles,
  muscle,
  onMuscle,
  query,
  onQuery,
  onFocus,
  onLayout,
}: {
  muscles: { label: string; count: number }[];
  muscle: string | null;
  onMuscle: (muscle: string | null) => void;
  query: string;
  onQuery: (query: string) => void;
  onFocus: () => void;
  onLayout: (event: LayoutChangeEvent) => void;
}) {
  const styles = useStyles();
  return (
    <View style={styles.finder} onLayout={onLayout}>
      <View style={styles.field}>
        <Icon name="search" size={18} color={pigment.gold} />
        <TextField
          value={query}
          onChangeText={onQuery}
          onFocus={onFocus}
          placeholder="Buscar ejercicio"
          placeholderTextColor={pigment.gold}
          selectionColor={pigment.gold}
          accessibilityLabel="Buscar ejercicio"
          returnKeyType="search"
          autoCorrect={false}
          style={styles.input}
        />
        {query ? (
          <Pressable onPress={() => onQuery("")} accessibilityRole="button" accessibilityLabel="Borrar la búsqueda" style={styles.clear}>
            <Icon name="close" size={16} color={pigment.ivory} />
          </Pressable>
        ) : null}
      </View>
      {query.trim() || muscles.length < 2 ? null : (
        <View style={styles.muscles}>
          {muscles.map(({ label, count }) => {
            const chosen = label === muscle;
            return (
              <PressableScale
                key={label}
                onPress={() => {
                  haptic.tick();
                  onMuscle(chosen ? null : label);
                }}
                accessibilityRole="button"
                accessibilityLabel={`${label}, ${count} ${count === 1 ? "ejercicio" : "ejercicios"}`}
                accessibilityState={{ selected: chosen }}
                style={styles.muscle}
                boxStyle={styles.muscleBox}
              >
                <MuscleMedallion muscle={label} size={MEDALLION} chosen={chosen} />
                <Txt
                  variant="footnote"
                  weight="700"
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.15}
                  style={{ color: chosen ? pigment.gold : pigment.ivory }}
                >
                  {label.split(" /")[0]}
                </Txt>
              </PressableScale>
            );
          })}
        </View>
      )}
    </View>
  );
}
