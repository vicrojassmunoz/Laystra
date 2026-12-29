import { useState } from "react";
import { ScrollView } from "react-native";

import { makeStyles } from "../theme/theme";
import PickerOption from "./ui/PickerOption";
import { SheetActions } from "./ui/Sheet";

const useStyles = makeStyles(() => ({ list: { flexShrink: 1 } }));

export type SupersetOption = { index: number; name: string };

// Con qué ejercicios del entreno se alterna este. Va dentro de la hoja del ejercicio.
export default function SupersetForm({
  options,
  onCancel,
  onDone,
}: {
  options: SupersetOption[];
  onCancel: () => void;
  onDone: (indices: number[]) => void;
}) {
  const styles = useStyles();
  const [chosen, setChosen] = useState<number[]>([]);
  return (
    <>
      <ScrollView style={styles.list}>
        {options.map(({ index, name }) => (
          <PickerOption
            key={index}
            title={name}
            selected={chosen.includes(index)}
            onPress={() =>
              setChosen((prev) => (prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]))
            }
          />
        ))}
      </ScrollView>
      <SheetActions onCancel={onCancel} done={{ count: chosen.length, min: 1, onPress: () => onDone(chosen) }} />
    </>
  );
}
