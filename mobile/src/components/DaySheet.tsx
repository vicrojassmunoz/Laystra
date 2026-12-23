import { useState } from "react";
import { Modal, Pressable, ScrollView } from "react-native";

import { updateScheduleDay } from "../api/schedule";
import { SCRIM, makeStyles, sheetSurface, space } from "../theme/theme";
import { Routine } from "../types/routine";
import { ScheduleEntry } from "../types/schedule";
import { figureFor } from "../utils/figure";
import { EmptyMedallion, Medallion } from "./Figures";
import Button from "./ui/Button";
import { Section } from "./ui/Card";
import OctagonMark from "./ui/OctagonMark";
import Row from "./ui/Row";
import Txt from "./ui/Txt";

// En plural: el plan se repite cada semana.
const TITLES = ["Los lunes", "Los martes", "Los miércoles", "Los jueves", "Los viernes", "Los sábados", "Los domingos"];

const useStyles = makeStyles(({ colors }) => ({
  backdrop: { flex: 1, backgroundColor: SCRIM, justifyContent: "flex-end" },
  sheet: {
    ...sheetSurface(colors),
    padding: space.xxl,
    paddingBottom: space.xxxl,
    gap: space.md,
    maxHeight: "85%",
  },
  list: { flexGrow: 0, flexShrink: 1 },
}));

type Props = {
  // 0 = lunes ... 6 = domingo; null = cerrada.
  day: number | null;
  schedule: ScheduleEntry[];
  routines: Routine[];
  onClose: () => void;
  onSaved: (entry: ScheduleEntry) => void;
};

// Elegir la rutina de un día de la semana. La usan Home y Semana.
export default function DaySheet({ day, schedule, routines, onClose, onSaved }: Props) {
  const styles = useStyles();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const current = schedule.find((e) => e.day === day)?.routine_id ?? null;

  function close() {
    setError(null);
    onClose();
  }

  async function choose(routineId: number | null) {
    if (day === null || saving) return;
    setError(null);
    setSaving(true);
    try {
      onSaved(await updateScheduleDay(day, routineId));
      close();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal visible={day !== null} transparent animationType="slide" onRequestClose={close}>
      <Pressable accessible={false} style={styles.backdrop} onPress={close}>
        <Pressable accessible={false} style={styles.sheet} onPress={() => {}}>
          <Txt variant="title3" accessibilityRole="header">
            {day !== null ? TITLES[day] : ""}
          </Txt>
          <ScrollView style={styles.list}>
            <Section>
              {[...routines, null].map((routine) => (
                <Row
                  key={routine?.id ?? "descanso"}
                  leading={
                    routine ? <Medallion figure={figureFor(routine)} size={52} /> : <EmptyMedallion size={52} />
                  }
                  title={routine?.name ?? "Descanso"}
                  subtitle={
                    routine
                      ? `${routine.exercises.length} ejercicio${routine.exercises.length === 1 ? "" : "s"}`
                      : undefined
                  }
                  value={current === (routine?.id ?? null) ? <OctagonMark filled size={20} /> : undefined}
                  onPress={saving ? undefined : () => void choose(routine?.id ?? null)}
                />
              ))}
            </Section>
          </ScrollView>
          {error ? (
            <Txt variant="subhead" tone="danger">
              {error}
            </Txt>
          ) : null}
          <Button title="Cancelar" variant="tinted" size="large" fullWidth onPress={close} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}
