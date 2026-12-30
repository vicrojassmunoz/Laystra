import { useState } from "react";
import { StyleProp, TextStyle } from "react-native";

import { num } from "../utils/format";
import { pairEach, pairTotal } from "../utils/equipment";
import { formatWeightUnit } from "../utils/weightUnit";
import TextField from "./ui/TextField";

type Props = {
  // Peso total de la serie, como se guarda.
  value: string;
  onChange: (value: string) => void;
  unit: string;
  // Dos mancuernas: se escribe el peso de una.
  pair: boolean;
  // Peso total sugerido, en gris.
  suggested?: number | null;
  editable: boolean;
  label: string;
  style?: StyleProp<TextStyle>;
};

// Campo del peso de una serie o bajada.
export default function WeightField({ value, onChange, unit, pair, suggested, editable, label, style }: Props) {
  // Lo tecleado para una mancuerna: "12," no se puede recuperar del total. Si el total
  // cambia por otro lado (la sugerencia, la serie de al lado), manda el total.
  const [typed, setTyped] = useState("");
  // Los pesos guardados llegan con punto.
  const shown = !pair ? value.replace(".", ",") : pairTotal(typed) === value ? typed : pairEach(value);
  const gray = suggested ? num(pair ? suggested / 2 : suggested) : null;
  return (
    <TextField
      style={style}
      placeholder={gray ?? (pair ? `${formatWeightUnit(unit)} c/u` : formatWeightUnit(unit))}
      keyboardType="decimal-pad"
      value={shown}
      editable={editable}
      selectTextOnFocus
      onChangeText={(text) => {
        if (!pair) return onChange(text);
        setTyped(text);
        onChange(pairTotal(text));
      }}
      accessibilityLabel={pair ? `Peso de una mancuerna, ${label}` : `Peso, ${label}`}
    />
  );
}
