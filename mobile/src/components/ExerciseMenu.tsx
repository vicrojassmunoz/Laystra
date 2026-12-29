import { ReactNode, useState } from "react";
import { Pressable, View } from "react-native";

import { haptic } from "../motion/motion";
import { TOUCH, makeStyles, space, useTheme } from "../theme/theme";
import { WeightUnit } from "../types/exercise";
import { formatWeightUnit } from "../utils/weightUnit";
import Button from "./ui/Button";
import Icon from "./ui/Icon";
import PickerOption from "./ui/PickerOption";
import Sheet from "./ui/Sheet";
import Txt from "./ui/Txt";

const UNITS: { value: WeightUnit; label: string; hint?: string }[] = [
  { value: "kg", label: "Kilos" },
  { value: "lb", label: "Libras" },
  { value: "bw", label: "Peso corporal (PC)", hint: "Usa tu último peso de Perfil" },
];

const useStyles = makeStyles(() => ({
  trigger: {
    minWidth: TOUCH,
    minHeight: TOUCH,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: space.sm,
  },
  pressed: { opacity: 0.6 },
  plan: { marginBottom: space.lg },
  remove: { marginTop: space.lg },
}));

export type ExercisePlan = { summary: string | null; form: (close: () => void) => ReactNode };

// Lo que casi nunca se toca de un ejercicio, en un solo sitio: a la vista queda la
// unidad, y al tocarla se abre la hoja para cambiarla o quitar el ejercicio.
export default function ExerciseMenu({
  name,
  unit,
  onChangeUnit,
  onRemove,
  plan,
  disabled = false,
}: {
  name: string;
  unit: WeightUnit;
  onChangeUnit?: (unit: WeightUnit) => void;
  onRemove?: () => void;
  // Objetivo de hoy (solo en Sesión): lo puesto y su formulario, en esta misma hoja
  // (iOS no abre un Modal mientras se cierra otro).
  plan?: ExercisePlan;
  disabled?: boolean;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [planning, setPlanning] = useState(false);
  const close = () => setOpen(false);

  if (disabled || !onChangeUnit) {
    return (
      <View style={styles.trigger}>
        <Txt weight="700" tone="secondary">
          {formatWeightUnit(unit)}
        </Txt>
      </View>
    );
  }

  return (
    <>
      <Pressable
        onPress={() => {
          setPlanning(false);
          setOpen(true);
        }}
        accessibilityRole="button"
        accessibilityLabel={`Opciones de ${name}. Unidad: ${formatWeightUnit(unit)}`}
        style={({ pressed }) => [styles.trigger, pressed && styles.pressed]}
      >
        <Txt weight="700">{formatWeightUnit(unit)}</Txt>
        <Icon name="more" size={18} color={colors.label} />
      </Pressable>
      <Sheet visible={open} title={name} onClose={close}>
        {plan && planning ? plan.form(close) : null}
        {plan && !planning ? (
          <View style={styles.plan}>
            <PickerOption
              title="Objetivo de hoy"
              hint={plan.summary ?? "Series, reps y bajadas"}
              emphasis
              onPress={() => setPlanning(true)}
            />
          </View>
        ) : null}
        {planning ? null : UNITS.map((option) => (
          <PickerOption
            key={option.value}
            title={option.label}
            hint={option.hint}
            selected={option.value === unit}
            onPress={() => {
              setOpen(false);
              if (option.value !== unit) {
                haptic.tick();
                onChangeUnit(option.value);
              }
            }}
          />
        ))}
        {onRemove && !planning ? (
          <View style={styles.remove}>
            {/* La hoja no se cierra antes: iOS se traga un aviso lanzado mientras
                se cierra un Modal. Al quitar el ejercicio, desaparece con él. */}
            <Button title="Quitar ejercicio" variant="destructive" fullWidth onPress={onRemove} />
          </View>
        ) : null}
      </Sheet>
    </>
  );
}
