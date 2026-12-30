import { ReactNode, useState } from "react";
import { Pressable, View } from "react-native";

import { TOUCH, makeStyles, space, useTheme } from "../theme/theme";
import { WeightUnit } from "../types/exercise";
import { EQUIPMENT, Equipment, isPair } from "../utils/equipment";
import { Setup } from "../utils/setup";
import { formatWeightUnit } from "../utils/weightUnit";
import Button from "./ui/Button";
import Chip from "./ui/Chip";
import Icon from "./ui/Icon";
import PickerOption from "./ui/PickerOption";
import Sheet from "./ui/Sheet";
import Txt from "./ui/Txt";

const UNITS: { value: WeightUnit; label: string }[] = [
  { value: "kg", label: "Kilos" },
  { value: "lb", label: "Libras" },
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
  setup: { gap: space.sm },
  options: { flexDirection: "row", flexWrap: "wrap", gap: space.sm, marginBottom: space.sm },
  remove: { marginTop: space.lg },
}));

export type ExercisePlan = { summary: string | null; form: (close: () => void) => ReactNode };
// Suelto, el formulario para agruparlo con otros; dentro de un bloque, cómo separarlo.
export type ExerciseSuperset = { form: (close: () => void) => ReactNode } | { onSeparate: () => void };

// Lo que casi nunca se toca de un ejercicio, en un solo sitio: a la vista queda la
// unidad, y al tocarla se abre la hoja para cambiar con qué se hace o quitarlo.
export default function ExerciseMenu({
  name,
  unit,
  equipment,
  onChangeSetup,
  onRemove,
  plan,
  superset,
  disabled = false,
}: {
  name: string;
  unit: WeightUnit;
  // Con dos mancuernas la unidad se lee "2 × kg".
  equipment?: Equipment | null;
  // close cierra la hoja, si el cambio lleva a otro sitio.
  onChangeSetup?: (setup: Setup, close: () => void) => void;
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
  const change = (setup: Setup) => {
    if (setup.unit !== unit || setup.equipment !== (equipment ?? null)) onChangeSetup?.(setup, close);
  };
  const shownUnit = `${isPair(equipment, unit) ? "2 × " : ""}${formatWeightUnit(unit)}`;

  if (disabled || !onChangeSetup) {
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
        {panel === null ? (
          <View style={styles.setup}>
            <Txt variant="footnote" tone="secondary" weight="600">
              Hoy, con
            </Txt>
            <View style={styles.options}>
              {EQUIPMENT.map(({ value, label }) => (
                <Chip
                  key={value}
                  label={label}
                  selected={unit !== "bw" && equipment === value}
                  onPress={() => change({ unit: unit === "bw" ? "kg" : unit, equipment: value })}
                />
              ))}
              <Chip label="Peso corporal" selected={unit === "bw"} onPress={() => change({ unit: "bw", equipment: null })} />
            </View>
            {unit === "bw" ? null : (
              <>
                <Txt variant="footnote" tone="secondary" weight="600">
                  Unidad
                </Txt>
                <View style={styles.options}>
                  {UNITS.map(({ value, label }) => (
                    <Chip
                      key={value}
                      label={label}
                      selected={unit === value}
                      onPress={() => change({ unit: value, equipment: equipment ?? null })}
                    />
                  ))}
                </View>
              </>
            )}
          </View>
        ) : null}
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
