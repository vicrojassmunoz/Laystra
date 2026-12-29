import { Pressable, View, useWindowDimensions } from "react-native";

import { makeStyles, pigment, space } from "../theme/theme";
import { Exercise } from "../types/exercise";
import { Routine, RoutineExercise } from "../types/routine";
import { figureFor } from "../utils/figure";
import { groupBySuperset } from "../utils/superset";
import { Metope, sceneGround } from "./Figures";
import Ornament from "./Ornament";
import Button from "./ui/Button";
import FadeInView from "./ui/FadeInView";
import Icon from "./ui/Icon";
import Txt from "./ui/Txt";

const HEIGHT = 176;

const useStyles = makeStyles(() => ({
  frieze: { marginHorizontal: -space.xxl },
  cenefa: { paddingHorizontal: space.xxl },
  head: { flexDirection: "row", minHeight: HEIGHT },
  pressed: { opacity: 0.8 },
  text: { flex: 1, justifyContent: "center", gap: space.xs, paddingLeft: space.xxl, paddingRight: space.sm, paddingVertical: space.lg },
  body: { paddingHorizontal: space.xxl, paddingVertical: space.xxl, gap: space.lg },
  line: { flexDirection: "row", alignItems: "baseline", gap: space.md },
  name: { flex: 1 },
  // Los de una super-serie, unidos por una línea.
  group: { gap: space.md, paddingLeft: space.md, borderLeftWidth: 3 },
  edit: { alignSelf: "flex-start", marginTop: space.sm },
}));

const opposite = (ground: string) => (ground === pigment.ink ? pigment.gold : pigment.ink);
const inkOn = (ground: string) => (ground === pigment.ink ? pigment.ivory : pigment.ink);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// Las rutinas como un friso: una franja por rutina con su figura, sobre el fondo en que
// está pintada. Al tocarla se abre el cuerpo, del color contrario, con sus ejercicios.
export default function RoutineBands({
  routines,
  exercises,
  openIds,
  onToggle,
  onEdit,
}: {
  routines: Routine[];
  exercises: Exercise[];
  openIds: ReadonlySet<number>;
  onToggle: (id: number) => void;
  onEdit: (routine: Routine) => void;
}) {
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const nameOf = new Map(exercises.map((e) => [e.id, e.name]));

  return (
    <View style={styles.frieze}>
      {routines.map((routine, index) => {
        const figure = figureFor(routine);
        const ground = sceneGround(figure);
        const text = inkOn(ground);
        const open = openIds.has(routine.id);
        const body = opposite(ground);
        const bodyText = { color: inkOn(body) };
        const sets = routine.exercises.reduce((sum, re) => sum + re.target_sets, 0);
        const line = (re: RoutineExercise) => (
          <View key={re.id} style={styles.line} accessible>
            <Txt style={[styles.name, bodyText]}>{nameOf.get(re.exercise_id) ?? `Ejercicio #${re.exercise_id}`}</Txt>
            <Txt weight="700" numeric style={bodyText}>
              {plural(re.target_sets, "serie", "series")}
            </Txt>
          </View>
        );
        return (
          <View key={routine.id}>
            {index > 0 ? (
              <View style={styles.cenefa}>
                <Ornament kind="meander" />
              </View>
            ) : null}
            <Pressable
              onPress={() => onToggle(routine.id)}
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              style={({ pressed }) => [styles.head, { backgroundColor: ground }, pressed && styles.pressed]}
            >
              <View style={styles.text}>
                <Txt variant={width < 360 ? "title3" : "title2"} style={{ color: ground === pigment.ink ? pigment.gold : pigment.ink }}>
                  {routine.name}
                </Txt>
                <Txt variant="subhead" numeric style={{ color: text }}>
                  {plural(routine.exercises.length, "ejercicio", "ejercicios")}
                  {"\n"}
                  {plural(sets, "serie", "series")}
                </Txt>
                <Icon name={open ? "collapse" : "expand"} size={14} color={text} />
              </View>
              <Metope figure={figure} />
            </Pressable>
            {open ? (
              <FadeInView style={[styles.body, { backgroundColor: body }]}>
                {groupBySuperset(
                  routine.exercises.slice().sort((a, b) => a.order - b.order),
                  (re: RoutineExercise) => re.superset_group
                ).map((entry) =>
                  entry.type === "single" ? (
                    line(entry.item)
                  ) : (
                    <View key={`group-${entry.groupId}`} style={[styles.group, { borderLeftColor: pigment.bronze }]}>
                      <Txt variant="footnote" weight="700" style={bodyText}>
                        Super-serie
                      </Txt>
                      {entry.items.map(line)}
                    </View>
                  )
                )}
                <Button title="Editar" color={bodyText.color} style={styles.edit} onPress={() => onEdit(routine)} />
              </FadeInView>
            ) : null}
          </View>
        );
      })}
      <View style={styles.cenefa}>
        <Ornament kind="rays" />
      </View>
    </View>
  );
}
