import { useState } from "react";
import { Pressable, View } from "react-native";

import { TOUCH, makeStyles, space } from "../theme/theme";
import { num } from "../utils/format";
import { parseDecimalInput } from "../utils/number";
import { extraLabel } from "../utils/setup";
import Button from "./ui/Button";
import Chip from "./ui/Chip";
import Sheet from "./ui/Sheet";
import TextField from "./ui/TextField";
import Txt from "./ui/Txt";

const useStyles = makeStyles(({ colors }) => ({
  // Como un campo (TextField): se toca igual, pero abre una hoja.
  field: {
    flex: 1,
    minWidth: 0,
    minHeight: TOUCH,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: space.md,
    borderBottomWidth: 1.5,
    borderBottomColor: colors.labelTertiary,
    backgroundColor: colors.surface,
  },
  // Con el mismo relleno que el campo de las reps miden igual; el texto usa parte de él.
  text: { marginHorizontal: -space.sm },
  pressed: { opacity: 0.6 },
  form: { gap: space.lg },
  options: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
}));

type Mode = "alone" | "added" | "help";
const MODES: { value: Mode; label: string }[] = [
  { value: "alone", label: "Sin nada" },
  { value: "added", label: "Con lastre" },
  { value: "help", label: "Con ayuda" },
];

type Props = {
  // Kilos de lastre (positivo) o de ayuda (negativo). undefined = sin tocar.
  extra?: number;
  // Lo sugerido, en gris mientras no se toque.
  suggested?: number;
  bodyKg: number | null;
  editable: boolean;
  label: string;
  onChange: (extra: number) => void;
};

// El peso de una serie de peso corporal: el cuerpo solo, con lastre o con ayuda.
export default function BodyweightField({ extra, suggested, bodyKg, editable, label, onChange }: Props) {
  const styles = useStyles();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("alone");
  const [typed, setTyped] = useState("");
  const shown = extra ?? suggested;
  const text = extraLabel(shown);

  const apply = (nextMode: Mode, nextTyped: string) => {
    setMode(nextMode);
    setTyped(nextTyped);
    const kg = Math.min(500, parseDecimalInput(nextTyped) ?? 0);
    onChange(nextMode === "alone" || kg === 0 ? 0 : nextMode === "help" ? -kg : kg);
  };
  const kg = parseDecimalInput(typed);

  return (
    <>
      <Pressable
        onPress={() => {
          setMode(!shown ? "alone" : shown > 0 ? "added" : "help");
          setTyped(shown ? String(Math.abs(shown)).replace(".", ",") : "");
          setOpen(true);
        }}
        disabled={!editable}
        accessibilityRole="button"
        accessibilityLabel={`Peso corporal${text ? ` ${text} kg` : ""}, ${label}`}
        accessibilityHint="Poner lastre o ayuda"
        style={({ pressed }) => [styles.field, pressed && styles.pressed]}
      >
        <Txt
          variant="body"
          tone={extra === undefined && text ? "tertiary" : "label"}
          numeric
          numberOfLines={1}
          adjustsFontSizeToFit
          maxFontSizeMultiplier={1.2}
          style={styles.text}
        >
          {text ?? "PC"}
        </Txt>
      </Pressable>
      <Sheet visible={open} title="Peso corporal" onClose={() => setOpen(false)}>
        <View style={styles.form}>
          <View style={styles.options}>
            {MODES.map(({ value, label: name }) => (
              <Chip key={value} label={name} selected={mode === value} onPress={() => apply(value, value === "alone" ? "" : typed)} />
            ))}
          </View>
          {mode === "alone" ? null : (
            <>
              <TextField
                placeholder={mode === "help" ? "Kilos que te quita" : "Kilos que añades"}
                keyboardType="decimal-pad"
                value={typed}
                autoFocus
                selectTextOnFocus
                onChangeText={(value) => apply(mode, value)}
                accessibilityLabel={mode === "help" ? "Kilos de ayuda" : "Kilos de lastre"}
              />
              {kg && bodyKg !== null ? (
                <Txt variant="subhead" tone="secondary" numeric>
                  {`Mueves ${num(Math.max(0, bodyKg + (mode === "help" ? -kg : kg)))} kg, con tu peso de ${num(bodyKg)} kg.`}
                </Txt>
              ) : null}
              {bodyKg === null ? (
                <Txt variant="subhead" tone="secondary">
                  Apunta tu peso en Perfil para contar lo que mueves.
                </Txt>
              ) : null}
            </>
          )}
          <Button title="Listo" variant="filled" size="large" fullWidth onPress={() => setOpen(false)} />
        </View>
      </Sheet>
    </>
  );
}
