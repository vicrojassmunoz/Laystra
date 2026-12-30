import { Fragment } from "react";
import { Pressable, View } from "react-native";

import { makeStyles, space, TOUCH, useTheme } from "../theme/theme";
import { WeightUnit } from "../types/exercise";
import { DropDraft } from "../utils/drops";
import { parseDecimalInput } from "../utils/number";
import { PrFlags } from "../utils/pr";
import { num } from "../utils/format";
import { Suggestion } from "../utils/suggest";
import { formatWeightUnit } from "../utils/weightUnit";
import EffortLine from "./EffortLine";
import HintLine from "./HintLine";
import OddRepsLine from "./OddRepsLine";
import PrBadge from "./PrBadge";
import RestLine from "./RestLine";
import Button from "./ui/Button";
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
  // Las bajadas cuelgan de su serie: mismo hueco que el octógono, sin él.
  dropMark: { width: TOUCH, alignItems: "center" },
  addDrop: { marginLeft: TOUCH, alignItems: "flex-start" },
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
  // Peso y reps sugeridos mientras la serie está sin hacer.
  hint?: Suggestion;
  // Reps que se buscan (utils/plan.ts): en gris aunque no haya peso que sugerir.
  target?: number;
  // Descanso antes de esta serie; la línea sale si hay dato o con showEmptyRest.
  restSeconds?: number | null;
  showEmptyRest?: boolean;
  onChangeRest?: (seconds: number | null) => void;
  // Cuánto costó la serie (sin contar sus bajadas). askEffort lo pregunta sin tocar nada.
  effort?: number | null;
  askEffort?: boolean;
  showEmptyEffort?: boolean;
  onChangeEffort?: (effort: number | null) => void;
  // Dropset: las bajadas de esta serie. Con newDrop y la serie hecha, se ofrece añadir otra.
  drops?: DropDraft[];
  onChangeDrops?: (drops: DropDraft[]) => void;
  newDrop?: () => DropDraft;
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
  hint,
  target,
  restSeconds,
  showEmptyRest = false,
  onChangeRest,
  effort = null,
  askEffort,
  showEmptyEffort,
  onChangeEffort,
  drops = [],
  onChangeDrops,
  newDrop,
}: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const text = warmup ? `calentamiento, ${label}` : label;
  const done = reps.trim() !== "";
  const tip = done || warmup || !editable ? undefined : hint;
  const typedWeight = parseDecimalInput(weight);
  // Con otro peso escrito, las reps sugeridas no valen: solo se ofrece cambiarlo.
  const otherWeight = tip !== undefined && unit !== "bw" && typedWeight !== null && typedWeight !== tip.weight;
  const goal = done || warmup ? undefined : target;
  const patchDrop = (id: number, patch: Partial<DropDraft>) =>
    onChangeDrops?.(drops.map((d) => (d.id === id ? { ...d, ...patch } : d)));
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
            placeholder={tip ? num(tip.weight) : formatWeightUnit(unit)}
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
          placeholder={goal ? String(goal) : tip && !otherWeight ? String(tip.reps) : "reps"}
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
      {editable ? <OddRepsLine reps={reps} target={target} onChange={onChangeReps} /> : null}
      {tip && (tip.why || otherWeight) ? (
        <HintLine hint={tip} onUse={otherWeight ? () => onChangeWeight(String(tip.weight)) : undefined} />
      ) : null}
      {flags && (flags.weight || flags.volume) ? (
        <View style={{ marginLeft: TOUCH + space.sm }}>
          <PrBadge flags={flags} />
        </View>
      ) : null}
      {onChangeEffort && done && !warmup ? (
        <EffortLine
          value={effort}
          label={label}
          editable={editable}
          ask={askEffort}
          showEmpty={showEmptyEffort}
          onChange={onChangeEffort}
        />
      ) : null}
      {drops.map((drop, index) => {
        const dropHint = editable ? hint?.drops?.[index] : undefined;
        const name = `bajada ${index + 1}, ${text}`;
        return (
          <Fragment key={drop.id}>
            <View style={styles.row}>
              <View style={styles.dropMark} accessible={false}>
                <Txt variant="caption" tone="secondary" numberOfLines={1} maxFontSizeMultiplier={1}>
                  Bajada
                </Txt>
              </View>
              {unit === "bw" ? (
                <LockedBodyweightLabel bodyWeightKg={bodyWeightKg} />
              ) : (
                <TextField
                  style={styles.field}
                  placeholder={dropHint ? num(dropHint) : formatWeightUnit(unit)}
                  keyboardType="decimal-pad"
                  value={drop.weight.replace(".", ",")}
                  editable={editable}
                  selectTextOnFocus
                  onChangeText={(weight) => patchDrop(drop.id, { weight })}
                  accessibilityLabel={`Peso, ${name}`}
                />
              )}
              <Txt variant="callout" tone="tertiary">
                ×
              </Txt>
              <TextField
                style={styles.field}
                placeholder={drop.target ? String(drop.target) : "reps"}
                keyboardType="number-pad"
                value={drop.reps}
                editable={editable}
                selectTextOnFocus
                onChangeText={(value) =>
                  // Como en la serie: apuntar las reps acepta el peso en gris.
                  patchDrop(drop.id, {
                    reps: value,
                    ...(dropHint && drop.weight.trim() === "" && value.trim() !== "" ? { weight: num(dropHint) } : {}),
                  })
                }
                accessibilityLabel={`Repeticiones, ${name}`}
              />
              {editable ? (
                <Pressable
                  onPress={() => onChangeDrops?.(drops.filter((d) => d.id !== drop.id))}
                  accessibilityRole="button"
                  accessibilityLabel={`Quitar ${name}`}
                  style={styles.remove}
                >
                  <Icon name="remove" size={22} color={colors.labelSecondary} />
                </Pressable>
              ) : null}
            </View>
            {editable ? (
              <OddRepsLine reps={drop.reps} target={drop.target} onChange={(value) => patchDrop(drop.id, { reps: value })} />
            ) : null}
          </Fragment>
        );
      })}
      {newDrop && onChangeDrops && editable && done && !warmup ? (
        <View style={styles.addDrop}>
          <Button
            title="Añadir bajada"
            icon="plus"
            variant="plain"
            size="compact"
            onPress={() => onChangeDrops([...drops, newDrop()])}
          />
        </View>
      ) : null}
    </View>
  );
}
