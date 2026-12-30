import { View } from "react-native";

import { makeStyles, space } from "../theme/theme";
import { Gym } from "../types/gym";
import Chip from "./ui/Chip";

const useStyles = makeStyles(() => ({
  row: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
}));

type Props = {
  gyms: Gym[];
  value: number | null;
  onChange: (id: number | null) => void;
  disabled?: boolean;
};

// Dónde se entrena, en Sesión y al editar en Historial. Tocar el elegido lo quita.
// Sin espacios creados (Perfil) no sale nada.
export default function GymChips({ gyms, value, onChange, disabled }: Props) {
  const styles = useStyles();
  if (gyms.length === 0) return null;
  return (
    <View style={styles.row}>
      {gyms.map((gym) => (
        <Chip
          key={gym.id}
          label={gym.name}
          accessibilityLabel={`Espacio: ${gym.name}`}
          selected={gym.id === value}
          disabled={disabled}
          onPress={() => onChange(gym.id === value ? null : gym.id)}
        />
      ))}
    </View>
  );
}
