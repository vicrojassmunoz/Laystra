import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { fetchWorkouts } from "../api/workouts";
import { Medallion, Scene } from "../components/Figures";
import { Section } from "../components/ui/Card";
import PressableScale from "../components/ui/PressableScale";
import Row from "../components/ui/Row";
import Txt from "../components/ui/Txt";
import { makeStyles, space } from "../theme/theme";
import { RootStackParamList } from "../types/navigation";
import { Workout } from "../types/workout";
import { closingDetail, gainKg, headline, previousOf } from "../utils/closing";
import { dateLabel, num } from "../utils/format";

const useStyles = makeStyles(({ colors }) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  head: { paddingHorizontal: space.xxl, paddingVertical: space.lg, gap: space.xs },
  body: { padding: space.xxl, gap: space.xxl },
  records: { flexDirection: "row", alignItems: "center", gap: space.md, paddingBottom: space.sm },
  cta: {
    paddingTop: space.lg,
    minHeight: 60,
    alignItems: "center",
    backgroundColor: colors.label,
  },
}));

// Cierre del entreno: sale al completar una sesión. Solo lo que ha pasado de verdad;
// lo que no hay (récords, mejora, tiempo) no se menciona.
export default function ClosingScreen() {
  const navigation = useNavigation();
  const { params: closing } = useRoute<RouteProp<RootStackParamList, "Cierre">>();
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const [previous, setPrevious] = useState<Workout | null>(null);

  // La comparación es un extra: si falla, el cierre se ve igual sin ella.
  useEffect(() => {
    let cancelled = false;
    fetchWorkouts()
      .then((workouts) => {
        if (!cancelled) {
          setPrevious(previousOf(closing, workouts));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [closing]);

  const gain = gainKg(closing, previous);
  const big = headline(closing);
  const { records } = closing;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <ScrollView>
        <View style={styles.head}>
          <Txt variant="largeTitle" accessibilityRole="header">
            {closing.title}
          </Txt>
          {closing.free ? <Txt weight="700">{closing.free}</Txt> : null}
          <Txt numeric>{closingDetail(closing)}</Txt>
        </View>
        <Scene figure={closing.figure} />
        <View style={styles.body}>
          {big ? (
            <View>
              <Txt variant="largeTitle" numeric>
                {big}
              </Txt>
              {gain !== null && previous ? (
                <Txt numeric>
                  {num(gain, 0)} kg más que el {dateLabel(previous.date)}
                </Txt>
              ) : null}
            </View>
          ) : null}
          {records.length > 0 ? (
            <Section>
              {/* Nike, la victoria: solo sale con un récord. */}
              <View style={styles.records}>
                <Medallion figure="nike" size={56} />
                <Txt variant="title2" accessibilityRole="header">
                  {records.length === 1 ? "Nuevo récord" : `${records.length} récords`}
                </Txt>
              </View>
              {records.map((r) => (
                <Row key={r.key} title={r.exercise} subtitle={`Récord de ${r.kind}`} value={r.line} />
              ))}
            </Section>
          ) : null}
          {closing.pending ? (
            <Txt variant="subhead" tone="secondary">
              Guardado en el iPhone. Se subirá cuando haya conexión.
            </Txt>
          ) : null}
        </View>
      </ScrollView>
      <PressableScale
        onPress={() => navigation.reset({ index: 0, routes: [{ name: "Home" }] })}
        accessibilityRole="button"
        scaleTo={0.99}
        boxStyle={[styles.cta, { paddingBottom: Math.max(insets.bottom, space.lg) }]}
      >
        <Txt variant="title3" tone="onTint">
          Hecho
        </Txt>
      </PressableScale>
    </View>
  );
}
