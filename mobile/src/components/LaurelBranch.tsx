import { useRef, useState } from "react";
import { Image, Pressable, ScrollView, ScrollViewInstance, View } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";

import { haptic } from "../motion/motion";
import { makeStyles, pigment, space } from "../theme/theme";
import { ProgressPoint } from "../types/progress";
import { dateLabel, dayLabel, formatWeight } from "../utils/format";
import { beatsPrevious, weightSteps } from "../utils/progress";
import { toKg } from "../utils/weightUnit";
import Ornament from "./Ornament";
import Txt from "./ui/Txt";

// Una hoja cada STEP puntos, arriba y abajo por turnos. Medidas de las piezas pintadas
// (tools/figuras/vasija.py) y centro de la hoja dentro de cada una.
export const STEP = 48;
export const STEM = 92;
const HEIGHT = 226;
export const UPPER = {
  source: require("../../assets/figuras/hoja-arriba.png"),
  width: 184,
  height: 84,
  top: STEM - 80,
  leafX: 154,
  leafY: 48,
};
export const LOWER = {
  source: require("../../assets/figuras/hoja-abajo.png"),
  width: 151,
  height: 107,
  top: STEM - 6,
  leafX: 119,
  leafY: 157,
};
export const BERRY = { source: require("../../assets/figuras/baya.png"), width: 108, height: 77 };
// La baya se aparta del tallo de su hoja: a la derecha en las de arriba, a la izquierda en las de abajo.
export const BERRY_X = 24;
const LEAF_W = 72;
const LEAF_H = 88;
// Al abrir brotan solo las últimas: las demás quedan fuera de la pantalla.
const SPROUT = 9;

const useStyles = makeStyles(() => ({
  panel: { marginHorizontal: -space.xxl, backgroundColor: pigment.ink },
  ornament: { paddingHorizontal: space.xxl },
  text: { paddingHorizontal: space.xxl, paddingTop: space.xxl },
  ivory: { color: pigment.ivory },
  gold: { color: pigment.gold },
  head: { flexDirection: "row", alignItems: "center", gap: space.md },
  record: { paddingHorizontal: space.sm, paddingVertical: 2, backgroundColor: pigment.ivory },
  recordText: { color: pigment.ink },
  branch: { height: HEIGHT },
  piece: { position: "absolute" },
  leaf: { position: "absolute", width: LEAF_W, height: LEAF_H, alignItems: "center", justifyContent: "center" },
  label: { position: "absolute", bottom: 0, width: 110 },
  note: { paddingHorizontal: space.xxl, paddingTop: space.md, paddingBottom: space.xxl },
}));

// Las sesiones de un ejercicio: una rama de laurel que crece hacia la derecha, una hoja por
// sesión con sus reps. En dorado, las del peso elegido; en marfil, la elegida; una baya
// brota cada vez que se supera el peso.
export default function LaurelBranch({ points, unit, equipment }: { points: ProgressPoint[]; unit: string; equipment?: string | null }) {
  const styles = useStyles();
  const scroll = useRef<ScrollViewInstance>(null);
  const [chosen, setChosen] = useState<number | null>(null);

  const last = points[points.length - 1];
  const open = points.find((p) => p.workout_id === chosen) ?? last;
  const steps = weightSteps(points, unit).reverse(); // de más antiguo a más reciente
  const openStep = steps.find((s) => s.points.includes(open)) ?? steps[steps.length - 1];
  const leaves = steps.flatMap((step) => step.points.map((point) => ({ point, step })));

  // Peso superado: por encima de todo lo anterior. Ni la primera vez ni el peso corporal.
  const beats = beatsPrevious(
    points.map((p) => ({ kg: toKg(p.best_weight, p.unit ?? unit), unit: p.unit ?? unit }))
  );
  const beaten = new Set(points.filter((_, index) => beats[index]));

  const weightOf = (p: ProgressPoint) => formatWeight(p.best_weight, p.unit ?? unit, equipment);
  const count = openStep.points.length;
  const since = openStep.points[0];
  let labelEnd = -Infinity;
  const sproutOf = (index: number) => {
    const order = index - (leaves.length - SPROUT);
    return order > 0 ? ZoomIn.duration(280).delay(order * 60) : undefined;
  };

  return (
    <View style={styles.panel}>
      <View style={styles.ornament}>
        <Ornament kind="palmette" />
      </View>
      <View style={styles.text}>
        <Txt variant="title2" accessibilityRole="header" style={styles.ivory}>
          {`Sesiones (${points.length})`}
        </Txt>
        <View style={styles.head}>
          <Txt variant="largeTitle" numeric maxFontSizeMultiplier={1.3} style={styles.gold}>
            {weightOf(open)}
          </Txt>
          {beaten.has(open) ? (
            <View style={styles.record}>
              <Txt variant="caption" weight="700" style={styles.recordText}>
                Récord
              </Txt>
            </View>
          ) : null}
        </View>
        <Txt weight="700" numeric style={styles.ivory}>
          {`${dayLabel(open.date)}, ${open.total_reps} reps en total`}
        </Txt>
        <Txt variant="subhead" numeric style={styles.ivory}>
          {openStep.bodyweight
            ? "Con tu peso corporal"
            : count === 1
              ? "Una sesión con este peso"
              : `${count} sesiones con este peso, desde el ${dateLabel(since.date)}`}
        </Txt>
      </View>

      <ScrollView
        ref={scroll}
        horizontal
        showsHorizontalScrollIndicator={false}
        // Se abre por la punta: lo último que has hecho.
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
      >
        <View style={[styles.branch, { width: leaves.length * STEP + UPPER.width - STEP + space.xxl }]}>
          {leaves.map(({ point, step }, index) => {
            const piece = index % 2 === 0 ? UPPER : LOWER;
            const left = index * STEP;
            const picked = point === open;
            const inStep = step === openStep;
            const tint = picked ? pigment.ivory : inStep ? pigment.gold : pigment.bronze;
            const isNewStep = step.points[0] === point;
            const labelLeft = left + piece.leafX - LEAF_W / 2;
            const showLabel = steps.length > 1 && isNewStep && labelLeft >= labelEnd;
            if (showLabel) labelEnd = labelLeft + 76;
            return (
              <Animated.View
                key={point.workout_id}
                entering={sproutOf(index)}
                style={[styles.piece, { left, top: 0, width: UPPER.width, height: HEIGHT }]}
              >
                <Image
                  source={piece.source}
                  style={[styles.piece, { top: piece.top, width: piece.width, height: piece.height, tintColor: tint }]}
                  accessible={false}
                />
                {beaten.has(point) ? (
                  <Image
                    source={BERRY.source}
                    style={[
                      styles.piece,
                      {
                        left: index % 2 === 0 ? BERRY_X : -BERRY_X,
                        top: STEM - 4,
                        width: BERRY.width,
                        height: BERRY.height,
                        tintColor: pigment.ivory,
                      },
                    ]}
                    accessible={false}
                  />
                ) : null}
                {showLabel ? (
                  <View style={[styles.label, { left: piece.leafX - LEAF_W / 2 }]} pointerEvents="none">
                    <Txt
                      variant="footnote"
                      weight="700"
                      numeric
                      maxFontSizeMultiplier={1.15}
                      style={inStep ? styles.gold : styles.ivory}
                    >
                      {step.bodyweight ? "Peso corporal" : weightOf(point)}
                    </Txt>
                  </View>
                ) : null}
              </Animated.View>
            );
          })}
          {/* Lo que se toca va encima de toda la rama: las piezas pintadas se solapan. */}
          {leaves.map(({ point, step }, index) => {
            const piece = index % 2 === 0 ? UPPER : LOWER;
            return (
              <Pressable
                key={point.workout_id}
                onPress={() => {
                  haptic.tick();
                  setChosen(point.workout_id);
                }}
                accessibilityRole="button"
                accessibilityLabel={[
                  dayLabel(point.date),
                  weightOf(point),
                  `${point.total_reps} reps`,
                  beaten.has(point) ? "récord" : null,
                ]
                  .filter(Boolean)
                  .join(", ")}
                accessibilityState={{ selected: point === open }}
                style={[styles.leaf, { left: index * STEP + piece.leafX - LEAF_W / 2, top: piece.leafY - LEAF_H / 2 }]}
              >
                <Txt
                  weight="700"
                  numeric
                  maxFontSizeMultiplier={1.15}
                  style={{ color: step === openStep ? pigment.ink : pigment.ivory }}
                >
                  {point.total_reps}
                </Txt>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
      <View style={styles.note}>
        {beaten.size > 0 ? (
          <Txt variant="footnote" style={styles.ivory}>
            Cada baya, una vez que superaste tu peso.
          </Txt>
        ) : null}
      </View>
      <View style={styles.ornament}>
        <Ornament kind="rays" />
      </View>
    </View>
  );
}
