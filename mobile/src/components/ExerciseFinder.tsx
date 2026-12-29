import { LayoutChangeEvent, Pressable, View } from "react-native";

import { TOUCH, makeStyles, pigment, space } from "../theme/theme";
import MuscleButton from "./MuscleButton";
import Icon from "./ui/Icon";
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
          {muscles.map(({ label, count }) => (
            <MuscleButton
              key={label}
              muscle={label}
              count={count}
              chosen={label === muscle}
              size={MEDALLION}
              color={pigment.ivory}
              chosenColor={pigment.gold}
              onChoose={onMuscle}
              style={styles.muscle}
            />
          ))}
        </View>
      )}
    </View>
  );
}
