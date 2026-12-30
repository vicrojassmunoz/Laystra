import { Pressable, View } from "react-native";

import { TOUCH, makeStyles, space, useTheme } from "../theme/theme";
import { WeightUnit } from "../types/exercise";
import type { Equipment } from "../utils/equipment";
import { Setup } from "../utils/setup";
import { Suggestion } from "../utils/suggest";
import { DropDraft, lastDoneIndex, newDrop } from "../utils/drops";
import { NO_PR, PrFlags } from "../utils/pr";
import EquipmentLine from "./EquipmentLine";
import ExerciseMenu, { ExercisePlan } from "./ExerciseMenu";
import SetRow from "./SetRow";
import Button from "./ui/Button";
import { Card } from "./ui/Card";
import Icon from "./ui/Icon";
import Tag from "./ui/Tag";
import Txt from "./ui/Txt";

// Forma compartida de una fila de serie editable -- misma forma que
// `SetDraft` en SesionScreen y `EditSetDraft` en HistorialScreen (que son alias
// de este tipo). Vive aquí porque este es el único sitio que la necesita en su
// forma "cruda" (id + weight/reps como string, antes de validar/convertir).
export type SetDraft = {
  id: number;
  weight: string;
  reps: string;
  // id de la serie de la que se autorrellenó el peso (ver utils/autofill.ts).
  // Opcional: un borrador guardado sin él sigue siendo válido.
  autoFrom?: number;
  // Descanso antes de esta serie. undefined = aún sin medir; null = sin dato.
  restSeconds?: number | null;
  // Serie de calentamiento (ver utils/warmup.ts).
  warmup?: boolean;
  // Cuánto costó, de 1 a 5 (ver utils/effort.ts).
  effort?: number | null;
  // Bajadas de un dropset (ver utils/drops.ts).
  drops?: DropDraft[];
  // Reps que se buscan (ver utils/plan.ts).
  target?: number;
  // En peso corporal: kg de lastre (positivo) o de ayuda (negativo). undefined = sin tocar.
  extra?: number;
  // Peso que sugería la app al apuntarla.
  suggested?: number;
};

export type SupersetBlockMember = {
  key: string;
  // exercise_id real del ejercicio (no la key de fila).
  exerciseId: number;
  name: string;
  unit: WeightUnit;
  equipment?: Equipment | null;
  sets: SetDraft[];
  // Objetivo de hoy (solo en Sesión).
  plan?: ExercisePlan;
};

type Props = {
  members: SupersetBlockMember[];
  disabled: boolean;
  onChangeSet: (memberIndex: number, roundIndex: number, patch: Partial<SetDraft>) => void;
  onAddRound: () => void;
  onRemoveRound: (roundIndex: number) => void;
  onChangeSetup?: (memberIndex: number, setup: Setup) => void;
  onSeparate: () => void;
  latestBodyWeight?: number | null;
  // Historial: el peso corporal de aquel día, que va en cada serie.
  bodyKgOf?: (set: SetDraft) => number | null;
  // set.id -> badge de PR, calculado por SesionScreen (computePrFlags) porque
  // depende de TODAS las series de la sesión, no solo de este bloque. Undefined
  // en HistorialScreen: ahí nunca hay PR.
  prBySetId?: Map<number, PrFlags>;
  // set.id -> peso y reps sugeridos (solo en Sesión).
  hints?: Map<number, Suggestion>;
  // Tras guardar en Sesión: el bloque nace colapsado (solo nombres). Tocar el
  // header reexpande. Historial no pasa estas props y el bloque queda siempre
  // abierto, igual que antes.
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  // Historial: ofrecer anotar el descanso aunque no se midiera.
  showEmptyRest?: boolean;
  nextId: () => number;
  // Historial: bajadas y esfuerzo se ofrecen en todas las series, no solo en la última hecha.
  editEverySet?: boolean;
};

const useStyles = makeStyles(() => ({
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  memberRow: { flexDirection: "row", alignItems: "center", gap: space.md },
  round: { gap: space.sm },
  removeRound: { width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center" },
  roundHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
}));

// Renderiza un bloque de super-serie como "rondas intercaladas": una ronda
// es una posición de serie compartida por todos los miembros del bloque
// (ronda 1 = primera serie de cada ejercicio del bloque, ronda 2 = segunda,
// etc.), en vez de una tarjeta por ejercicio como los ejercicios sueltos.
// "Añadir ronda" añade una fila a TODOS los miembros a la vez -- por eso
// las callbacks (onAddRound/onRemoveRound) no reciben qué miembro, solo el
// caller (SesionScreen/HistorialScreen) sabe qué índices de fila del
// formulario corresponden a este bloque y los sincroniza.
//
// Los miembros de un bloque pueden partir con distinto número de series
// (una rutina no fuerza que target_sets sea igual entre ellos), así que el
// número de rondas se calcula como el máximo entre miembros -- una ronda
// "corta" para un miembro simplemente no muestra fila para ese miembro en
// esa ronda, en vez de forzar series de más que no se han hecho.
export default function SupersetBlock({
  members,
  disabled,
  onChangeSet,
  onAddRound,
  onRemoveRound,
  onChangeSetup,
  onSeparate,
  latestBodyWeight = null,
  bodyKgOf,
  prBySetId,
  hints,
  collapsed = false,
  onToggleCollapse,
  showEmptyRest = false,
  nextId,
  editEverySet = false,
}: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const roundCount = members.reduce((max, m) => Math.max(max, m.sets.length), 0);
  const names = members.map((m) => m.name).join(" + ");

  return (
    <Card>
      <Pressable
        onPress={onToggleCollapse}
        disabled={!onToggleCollapse}
        accessibilityRole={onToggleCollapse ? "button" : undefined}
        accessibilityState={onToggleCollapse ? { expanded: !collapsed } : undefined}
        style={styles.headerRow}
      >
        <Tag>Super-serie</Tag>
        {onToggleCollapse ? (
          <Icon name={collapsed ? "expand" : "collapse"} size={14} color={colors.labelSecondary} />
        ) : null}
      </Pressable>

      {collapsed ? (
        <Txt variant="title3">{names}</Txt>
      ) : (
        <>
          {members.map((member, memberIndex) => (
            <View key={`unit-${member.key}`} style={styles.memberRow}>
              <View style={{ flex: 1 }}>
                <Txt variant="title3">
                  {String.fromCharCode(65 + memberIndex)}. {member.name}
                </Txt>
                <EquipmentLine unit={member.unit} equipment={member.equipment} />
              </View>
              <ExerciseMenu
                name={member.name}
                unit={member.unit}
                equipment={member.equipment}
                onChangeSetup={onChangeSetup ? (setup) => onChangeSetup(memberIndex, setup) : undefined}
                plan={member.plan}
                superset={{ onSeparate }}
                disabled={disabled}
              />
            </View>
          ))}

          {Array.from({ length: roundCount }, (_, roundIndex) => {
            // Key estable por ronda: combina los ids (estables, de SetDraft) de
            // las filas presentes en esta ronda en vez del índice posicional --
            // si no, al quitar una ronda intermedia React podía reutilizar el
            // mismo TextInput enfocado para el valor de otra ronda.
            const roundKey = members.map((m) => m.sets[roundIndex]?.id ?? "x").join("-");

            return (
              <View key={roundKey} style={styles.round}>
                <View style={styles.roundHeader}>
                  <Txt variant="headline">Ronda {roundIndex + 1}</Txt>
                  {!disabled && (
                    <Pressable
                      onPress={() => onRemoveRound(roundIndex)}
                      accessibilityRole="button"
                      accessibilityLabel={`Quitar ronda ${roundIndex + 1}`}
                      style={styles.removeRound}
                    >
                      <Icon name="remove" size={22} color={colors.labelSecondary} />
                    </Pressable>
                  )}
                </View>

                {members.map((member, memberIndex) => {
                  const setDraft = member.sets[roundIndex];
                  if (!setDraft) {
                    return null;
                  }

                  return (
                    <SetRow
                      key={member.key}
                      label={String.fromCharCode(65 + memberIndex)}
                      mark={String.fromCharCode(65 + memberIndex)}
                      warmup={setDraft.warmup}
                      onToggleWarmup={() =>
                        onChangeSet(memberIndex, roundIndex, { warmup: !setDraft.warmup })
                      }
                      unit={member.unit}
                      equipment={member.equipment}
                      weight={setDraft.weight}
                      extra={setDraft.extra}
                      reps={setDraft.reps}
                      bodyWeightKg={bodyKgOf ? bodyKgOf(setDraft) : latestBodyWeight}
                      editable={!disabled}
                      onChangeWeight={(text) => onChangeSet(memberIndex, roundIndex, { weight: text })}
                      onChangeExtra={(extra) => onChangeSet(memberIndex, roundIndex, { extra })}
                      onChangeReps={(text) => onChangeSet(memberIndex, roundIndex, { reps: text })}
                      restSeconds={setDraft.restSeconds}
                      showEmptyRest={showEmptyRest}
                      onChangeRest={(restSeconds) => onChangeSet(memberIndex, roundIndex, { restSeconds })}
                      flags={prBySetId?.get(setDraft.id) ?? NO_PR}
                      hint={hints?.get(setDraft.id)}
                      target={setDraft.target}
                      effort={setDraft.effort}
                      askEffort={!editEverySet && lastDoneIndex(member.sets) === roundIndex}
                      showEmptyEffort={editEverySet}
                      onChangeEffort={(effort) => onChangeSet(memberIndex, roundIndex, { effort })}
                      drops={setDraft.drops}
                      onChangeDrops={(drops) => onChangeSet(memberIndex, roundIndex, { drops })}
                      newDrop={
                        editEverySet || lastDoneIndex(member.sets) === roundIndex
                          ? () => newDrop(member.sets, roundIndex, nextId, !editEverySet)
                          : undefined
                      }
                    />
                  );
                })}
              </View>
            );
          })}

          {!disabled && (
            <Button title="Añadir ronda" icon="plus" variant="tinted" fullWidth onPress={onAddRound} />
          )}
        </>
      )}
    </Card>
  );
}
