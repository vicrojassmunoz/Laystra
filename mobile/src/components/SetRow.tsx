import { Pressable, View } from "react-native";

import { makeStyles, space, TOUCH, useTheme } from "../theme/theme";
import { WeightUnit } from "../types/exercise";
import { PrFlags } from "../utils/pr";
import { formatWeightUnit } from "../utils/weightUnit";
import PrBadge from "./PrBadge";
import RestLine from "./RestLine";
import Icon from "./ui/Icon";
import OctagonMark from "./ui/OctagonMark";
import TextField from "./ui/TextField";
import Txt from "./ui/Txt";
import LockedBodyweightLabel from "./LockedBodyweightLabel";

const useStyles = makeStyles(() => ({
  wrap: { gap: space.xs },
  row: { flexDirection: "row", alignItems: "center", gap: space.sm },
  field: { flex: 1, textAlign: "center" },
  // Alto fijo: la fila no crece al pasar de número a "cal.".
  mark: { width: TOUCH, height: TOUCH },
  remove: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
}));

type Props = {
  // Nombre para VoiceOver: "Serie 1", o la letra del ejercicio en una super-serie.
  label: string;
  // Lo que cabe en el octógono: "1", "A"...
  mark: string;
  unit: WeightUnit;
  weight: string;
  reps: string;
  bodyWeightKg?: number | null;
  editable: boolean;
  onChangeWeight: (text: string) => void;
  onChangeReps: (text: string) => void;
  // Si se pasa, se muestra el botón de quitar (icono, 44 pt).
  onRemove?: () => void;
  // Calentamiento: tocar la etiqueta lo marca o desmarca.
  warmup?: boolean;
  onToggleWarmup?: () => void;
  flags?: PrFlags;
  // Descanso antes de esta serie; la línea sale si hay dato o con showEmptyRest.
  restSeconds?: number | null;
  showEmptyRest?: boolean;
  onChangeRest?: (seconds: number | null) => void;
};

// Fila de una serie: octógono (se rellena al apuntar las reps), peso, reps y quitar. El badge de PR va en su
// propia línea debajo para que la fila no se desborde en 390 pt.
export default function SetRow({
  label,
  mark,
  unit,
  weight,
  reps,
  bodyWeightKg = null,
  editable,
  onChangeWeight,
  onChangeReps,
  onRemove,
  warmup = false,
  onToggleWarmup,
  flags,
  restSeconds,
  showEmptyRest = false,
  onChangeRest,
}: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const text = warmup ? `calentamiento, ${label}` : label;
  const done = reps.trim() !== "";
  // En una super-serie el calentamiento conserva la letra de su ejercicio.
  const octagon = (
    <OctagonMark label={warmup ? [mark, "cal."].filter(Boolean).join("\n") : mark} filled={done} />
  );

  return (
    <View style={styles.wrap}>
      {onChangeRest && (typeof restSeconds === "number" || showEmptyRest) ? (
        <RestLine seconds={restSeconds ?? null} editable={editable} onChange={onChangeRest} />
      ) : null}
      <View style={styles.row}>
        {onToggleWarmup && editable ? (
          <Pressable
            onPress={onToggleWarmup}
            hitSlop={4}
            accessibilityRole="switch"
            accessibilityState={{ checked: warmup }}
            accessibilityLabel={`Calentamiento, ${label}`}
            style={styles.mark}
          >
            {octagon}
          </Pressable>
        ) : (
          <View accessible accessibilityLabel={done ? `${text}, hecha` : text}>
            {octagon}
          </View>
        )}
        {unit === "bw" ? (
          <LockedBodyweightLabel bodyWeightKg={bodyWeightKg} />
        ) : (
          <TextField
            style={styles.field}
            placeholder={formatWeightUnit(unit)}
            keyboardType="decimal-pad"
            // Los pesos guardados llegan con punto.
            value={weight.replace(".", ",")}
            editable={editable}
            selectTextOnFocus
            onChangeText={onChangeWeight}
            accessibilityLabel={`Peso, ${text}`}
          />
        )}
        <Txt variant="callout" tone="tertiary">
          ×
        </Txt>
        <TextField
          style={styles.field}
          placeholder="reps"
          keyboardType="number-pad"
          value={reps}
          editable={editable}
          selectTextOnFocus
          onChangeText={onChangeReps}
          accessibilityLabel={`Repeticiones, ${text}`}
        />
        {onRemove ? (
          <Pressable
            onPress={onRemove}
            disabled={!editable}
            accessibilityRole="button"
            accessibilityLabel={`Quitar ${text}`}
            style={styles.remove}
          >
            <Icon name="remove" size={22} color={editable ? colors.labelSecondary : colors.labelTertiary} />
          </Pressable>
        ) : null}
      </View>
      {flags && (flags.weight || flags.volume) ? (
        <View style={{ marginLeft: TOUCH + space.sm }}>
          <PrBadge flags={flags} />
        </View>
      ) : null}
    </View>
  );
}
