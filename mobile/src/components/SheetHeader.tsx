import { View } from "react-native";

import { makeStyles, space } from "../theme/theme";
import Button from "./ui/Button";
import Txt from "./ui/Txt";

type Props = {
  title: string;
  onClose: () => void;
};

// Cabecera de hoja modal: título y botón "Cerrar" siempre visible
// arriba a la derecha. Vive fuera de cualquier ScrollView, así que con el
// teclado abierto el primer toque ya cierra (no hace falta descartar el teclado).
export default function SheetHeader({ title, onClose }: Props) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <Txt variant="title3" style={styles.title} numberOfLines={2}>
        {title}
      </Txt>
      <Button title="Cerrar" variant="plain" size="compact" onPress={onClose} />
    </View>
  );
}

const useStyles = makeStyles(() => ({
  row: { flexDirection: "row", alignItems: "center", gap: space.md, marginBottom: space.md },
  title: { flex: 1 },
}));
