import { View } from "react-native";

import { fonts, makeStyles, pigment, space, type } from "../../theme/theme";
import Ornament from "../Ornament";
import Button from "../ui/Button";
import PressableScale from "../ui/PressableScale";
import Seal from "../ui/Seal";
import TextField from "../ui/TextField";
import Avatar from "./Avatar";

const SIZE = 136;

const useStyles = makeStyles(() => ({
  panel: {
    marginHorizontal: -space.xxl,
    paddingHorizontal: space.xxl,
    paddingTop: space.xxl,
    paddingBottom: space.lg,
    alignItems: "center",
    gap: space.md,
    backgroundColor: pigment.ink,
  },
  seal: { position: "absolute", right: 0, bottom: 0 },
  name: {
    alignSelf: "stretch",
    textAlign: "center",
    borderBottomWidth: 0,
    backgroundColor: "transparent",
    color: pigment.ivory,
    fontFamily: fonts.display,
    // Sin lineHeight: iOS descoloca el texto de un campo que lo lleva.
    fontSize: type.title1.fontSize,
    lineHeight: undefined,
    minHeight: 52,
  },
}));

// Tu retrato en el cuello de la vasija: la foto (tocarla la cambia) y tu nombre, que se
// escribe ahí mismo.
export default function Portrait({
  uri,
  name,
  onName,
  onNameEnd,
  onPick,
  onRemove,
}: {
  uri: string | null;
  name: string;
  onName: (name: string) => void;
  onNameEnd: () => void;
  onPick: () => void;
  onRemove: () => void;
}) {
  const styles = useStyles();
  return (
    <View>
      <View style={styles.panel}>
        <PressableScale onPress={onPick} accessibilityRole="button" accessibilityLabel={uri ? "Cambiar foto" : "Elegir foto"}>
          <Avatar uri={uri} name={name} size={SIZE} onInk />
          <View style={styles.seal}>
            <Seal icon="edit" size={40} gold />
          </View>
        </PressableScale>
        {uri ? <Button title="Quitar foto" variant="plain" size="compact" color={pigment.ivory} onPress={onRemove} /> : null}
        <TextField
          style={styles.name}
          value={name}
          onChangeText={onName}
          onEndEditing={onNameEnd}
          placeholder="Tu nombre"
          placeholderTextColor={pigment.gold}
          selectionColor={pigment.gold}
          autoCorrect={false}
          accessibilityLabel="Tu nombre"
        />
      </View>
      <Ornament kind="palmette" />
    </View>
  );
}
