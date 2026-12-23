import { View } from "react-native";

import Button from "./Button";

// "Nueva rutina", "Nuevo evento"...: enlace al acabar la lista. Solo es el botón
// principal cuando aún no hay nada (empty).
export default function CreateButton({
  title,
  empty,
  onPress,
}: {
  title: string;
  empty: boolean;
  onPress: () => void;
}) {
  if (empty) {
    return <Button title={title} icon="plus" variant="filled" size="large" fullWidth onPress={onPress} />;
  }
  return (
    <View style={{ alignSelf: "flex-start" }}>
      <Button title={title} icon="plus" variant="plain" onPress={onPress} />
    </View>
  );
}
