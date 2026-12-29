import { Image, View, useWindowDimensions } from "react-native";

import { makeStyles, pigment, space } from "../theme/theme";
import { Exercise } from "../types/exercise";
import { groupExercisesByMuscle } from "../utils/exercisePicker";
import { formatWeight } from "../utils/format";
import { Overview, SessionLeaf, gainLabel } from "../utils/progress";
import { BERRY, BERRY_X, LOWER, STEM, STEP, UPPER } from "./LaurelBranch";
import Ornament from "./Ornament";
import PressableScale from "./ui/PressableScale";
import Txt from "./ui/Txt";

// La rama del detalle, en pequeño.
const SCALE = 0.32;
const SPRIG_HEIGHT = (LOWER.top + LOWER.height) * SCALE;
const SPRIG_TAIL = (UPPER.width - STEP) * SCALE;
// A la derecha de la rama, la subida y las sesiones.
const SIDE_WIDTH = 92;

const useStyles = makeStyles(() => ({
  band: { marginHorizontal: -space.xxl, paddingHorizontal: space.xxl, paddingVertical: space.xxl, gap: space.xl },
  exercise: { gap: space.xs },
  line: { flexDirection: "row", alignItems: "baseline", gap: space.md },
  name: { flex: 1 },
  growth: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  side: { alignItems: "flex-end", gap: space.xs },
  sprig: { height: SPRIG_HEIGHT },
  piece: { position: "absolute" },
  gain: { paddingHorizontal: space.sm, paddingVertical: 2 },
}));

type Ink = { text: string; best: string; rest: string; berry: string; gain: string; onGain: string };
const ON_INK: Ink = {
  text: pigment.ivory,
  best: pigment.gold,
  rest: pigment.bronze,
  berry: pigment.ivory,
  gain: pigment.gold,
  onGain: pigment.ink,
};
const ON_GOLD: Ink = {
  text: pigment.ink,
  best: pigment.ink,
  rest: pigment.bronze,
  berry: pigment.ivory,
  gain: pigment.ink,
  onGain: pigment.ivory,
};

// Una hoja por sesión y una baya por cada peso superado. Si no caben todas, las últimas.
function Sprig({ leaves, ink }: { leaves: SessionLeaf[]; ink: Ink }) {
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const room = width - space.xxl * 2 - SIDE_WIDTH - SPRIG_TAIL;
  const shown = leaves.slice(-Math.floor(room / (STEP * SCALE)));
  const image = (piece: { source: number; width: number; height: number }, left: number, top: number, tintColor: string) => (
    <Image
      source={piece.source}
      style={[
        styles.piece,
        { left: left * SCALE, top: top * SCALE, width: piece.width * SCALE, height: piece.height * SCALE, tintColor },
      ]}
      accessible={false}
    />
  );
  return (
    <View style={[styles.sprig, { width: shown.length * STEP * SCALE + SPRIG_TAIL }]}>
      {shown.map((leaf, index) => {
        const upper = index % 2 === 0;
        const piece = upper ? UPPER : LOWER;
        return (
          <View key={leaf.workoutId} style={styles.piece}>
            {image(piece, index * STEP, piece.top, leaf.best ? ink.best : ink.rest)}
            {leaf.beaten ? image(BERRY, index * STEP + (upper ? BERRY_X : -BERRY_X), STEM - 4, ink.berry) : null}
          </View>
        );
      })}
    </View>
  );
}

// Tus ejercicios como el cuerpo de la vasija: una franja por músculo, negra y dorada por
// turnos, y en cada ejercicio su mejor peso y su rama de laurel.
export default function ExerciseFrieze({
  overviews,
  onSelect,
}: {
  overviews: Overview[];
  onSelect: (exercise: Exercise) => void;
}) {
  const styles = useStyles();
  const byId = new Map(overviews.map((o) => [o.exercise.id, o]));
  const groups = groupExercisesByMuscle(overviews.map((o) => o.exercise));
  const berries = overviews.some((o) => o.leaves.some((leaf) => leaf.beaten));
  return (
    <View>
      <Ornament kind="palmette" />
      {groups.map(({ label, exercises }, index) => {
        const onInk = index % 2 === 0;
        const ink = onInk ? ON_INK : ON_GOLD;
        const color = { color: ink.text };
        return (
          <View key={label} style={[styles.band, { backgroundColor: onInk ? pigment.ink : pigment.gold }]}>
            {index === 0 ? (
              <View>
                <Txt variant="title2" accessibilityRole="header" style={color}>
                  Tus mejores pesos
                </Txt>
                <Txt variant="footnote" style={color}>
                  {berries ? "Cada hoja es una sesión; cada baya, un peso superado." : "Cada hoja es una sesión."}
                </Txt>
              </View>
            ) : null}
            <Txt variant="title3" accessibilityRole="header" style={{ color: onInk ? pigment.gold : pigment.ink }}>
              {label}
            </Txt>
            {exercises.map((exercise) => {
              const o = byId.get(exercise.id)!;
              const gain = gainLabel(o);
              const weight = formatWeight(o.best.weight, o.best.unit);
              const sessions = `${o.sessions} ${o.sessions === 1 ? "sesión" : "sesiones"}`;
              return (
                <PressableScale
                  key={exercise.id}
                  onPress={() => onSelect(exercise)}
                  accessibilityRole="button"
                  accessibilityLabel={[exercise.name, weight, gain, sessions].filter(Boolean).join(", ")}
                  boxStyle={styles.exercise}
                >
                  <View style={styles.line}>
                    <Txt weight="700" style={[styles.name, color]}>
                      {exercise.name}
                    </Txt>
                    <Txt variant="title1" numeric maxFontSizeMultiplier={1.3} style={color}>
                      {weight}
                    </Txt>
                  </View>
                  <View style={styles.growth}>
                    <Sprig leaves={o.leaves} ink={ink} />
                    <View style={styles.side}>
                      {gain ? (
                        <View style={[styles.gain, { backgroundColor: ink.gain }]}>
                          <Txt variant="footnote" weight="700" numeric maxFontSizeMultiplier={1.15} style={{ color: ink.onGain }}>
                            {gain}
                          </Txt>
                        </View>
                      ) : null}
                      <Txt variant="footnote" numeric maxFontSizeMultiplier={1.15} style={color}>
                        {sessions}
                      </Txt>
                    </View>
                  </View>
                </PressableScale>
              );
            })}
          </View>
        );
      })}
      <Ornament kind="rays" />
    </View>
  );
}
