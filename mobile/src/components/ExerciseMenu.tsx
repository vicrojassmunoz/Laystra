import { ReactNode, useState } from "react";
import { Pressable, View } from "react-native";

import { haptic } from "../motion/motion";
import { TOUCH, makeStyles, space, useTheme } from "../theme/theme";
import { WeightUnit } from "../types/exercise";
import { isPair } from "../utils/equipment";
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
// Suelto, el formulario para agruparlo con otros; dentro de un bloque, cómo separarlo.
export type ExerciseSuperset = { form: (close: () => void) => ReactNode } | { onSeparate: () => void };

// Lo que casi nunca se toca de un ejercicio, en un solo sitio: a la vista queda la
// unidad, y al tocarla se abre la hoja para cambiarla o quitar el ejercicio.
export default function ExerciseMenu({
  name,
  unit,
  equipment,
  onChangeUnit,
  onRemove,
  plan,
  superset,
  disabled = false,
}: {
  name: string;
  unit: WeightUnit;
  // Con dos mancuernas la unidad se lee "2 × kg".
  equipment?: string | null;
  onChangeUnit?: (unit: WeightUnit) => void;
  onRemove?: () => void;
  // Objetivo de hoy (solo en Sesión): lo puesto y su formulario, en esta misma hoja
  // (iOS no abre un Modal mientras se cierra otro).
  plan?: ExercisePlan;
  superset?: ExerciseSuperset;
  disabled?: boolean;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState<"plan" | "superset" | null>(null);
  const close = () => setOpen(false);
  const shownUnit = `${isPair(equipment, unit) ? "2 × " : ""}${formatWeightUnit(unit)}`;

  if (disabled || !onChangeUnit) {
    return (
      <View style={styles.trigger}>
        <Txt weight="700" tone="secondary">
          {shownUnit}
        </Txt>
      </View>
    );
  }

  return (
    <>
      <Pressable
        onPress={() => {
          setPanel(null);
          setOpen(true);
        }}
        accessibilityRole="button"
        accessibilityLabel={`Opciones de ${name}. Unidad: ${shownUnit}`}
        style={({ pressed }) => [styles.trigger, pressed && styles.pressed]}
      >
        <Txt weight="700">{shownUnit}</Txt>
        <Icon name="more" size={18} color={colors.label} />
      </Pressable>
      <Sheet visible={open} title={name} onClose={close}>
        {panel === "plan" ? plan?.form(close) : null}
        {panel === "superset" && superset && "form" in superset ? superset.form(close) : null}
        {panel === null && (plan || superset) ? (
          <View style={styles.plan}>
            {plan ? (
              <PickerOption
                title="Objetivo de hoy"
                hint={plan.summary ?? "Series, reps y bajadas"}
                emphasis
                onPress={() => setPanel("plan")}
              />
            ) : null}
            {superset && "form" in superset ? (
              <PickerOption
                title="Hacer super-serie"
                hint="Alternarlo con otro ejercicio del entreno"
                emphasis
                onPress={() => setPanel("superset")}
              />
            ) : null}
            {superset && "onSeparate" in superset ? (
              <PickerOption
                title="Separar la super-serie"
                hint="Cada ejercicio por su lado, con sus series"
                emphasis
                onPress={superset.onSeparate}
              />
            ) : null}
          </View>
        ) : null}
        {panel !== null ? null : UNITS.map((option) => (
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
        {onRemove && panel === null ? (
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
