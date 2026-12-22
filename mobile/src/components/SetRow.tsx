import { Pressable, View } from "react-native";

import { makeStyles, radius, space, useTheme } from "../theme/theme";
import { WeightUnit } from "../types/exercise";
import { PrFlags } from "../utils/pr";
import { formatWeightUnit } from "../utils/weightUnit";
import PrBadge from "./PrBadge";
import RestLine from "./RestLine";
import Icon from "./ui/Icon";
import TextField from "./ui/TextField";
import Txt from "./ui/Txt";
import { LockedBodyweightLabel } from "./WeightUnitChips";

const useStyles = makeStyles(({ colors }) => ({
  wrap: { gap: space.xs },
  row: { flexDirection: "row", alignItems: "center", gap: space.sm },
  field: { flex: 1, textAlign: "center" },
  chip: {
    minHeight: 36,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: radius.control,
    backgroundColor: colors.fill,
  },
  chipWarmup: { backgroundColor: colors.tintSoft },
  remove: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
}));

type Props = {
  // Texto a la izquierda: "Serie 1" o el nombre del ejercicio dentro de una super-serie.
  label: string;
  labelWidth?: number;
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
  warmupLabel?: string;
  onToggleWarmup?: () => void;
  flags?: PrFlags;
  // Descanso antes de esta serie; la línea sale si hay dato o con showEmptyRest.
  restSeconds?: number | null;
  showEmptyRest?: boolean;
  onChangeRest?: (seconds: number | null) => void;
};

// Fila de una serie: etiqueta, peso, reps y quitar. El badge de PR va en su
// propia línea debajo para que la fila no se desborde en 390 pt.
export default function SetRow({
  label,
  labelWidth = 60,
  unit,
  weight,
  reps,
  bodyWeightKg = null,
  editable,
  onChangeWeight,
  onChangeReps,
  onRemove,
  warmup = false,
  warmupLabel = "Calent.",
  onToggleWarmup,
  flags,
  restSeconds,
  showEmptyRest = false,
  onChangeRest,
}: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const text = warmup ? warmupLabel : label;
  const labelText = (
    <Txt variant="subhead" tone={warmup ? "tint" : "secondary"} numberOfLines={1}>
      {text}
    </Txt>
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
            style={[styles.chip, warmup && styles.chipWarmup, { width: labelWidth }]}
          >
            {labelText}
          </Pressable>
        ) : (
          <View style={{ width: labelWidth }}>{labelText}</View>
        )}
        {unit === "bw" ? (
          <LockedBodyweightLabel bodyWeightKg={bodyWeightKg} />
        ) : (
          <TextField
            style={styles.field}
            placeholder={formatWeightUnit(unit)}
            keyboardType="decimal-pad"
            value={weight}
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
        <View style={{ marginLeft: labelWidth + space.sm }}>
          <PrBadge flags={flags} />
        </View>
      ) : null}
    </View>
  );
}
