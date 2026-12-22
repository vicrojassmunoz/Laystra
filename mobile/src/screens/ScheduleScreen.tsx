import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useRef, useState } from "react";
import { Modal, Pressable, View } from "react-native";

import { fetchRoutines } from "../api/routines";
import { fetchSchedule, updateScheduleDay } from "../api/schedule";
import Button from "../components/ui/Button";
import { Section } from "../components/ui/Card";
import Icon from "../components/ui/Icon";
import Row from "../components/ui/Row";
import Screen, { ScreenError, ScreenLoading } from "../components/ui/Screen";
import { Lambda, Medallion } from "../components/Figures";
import Tag from "../components/ui/Tag";
import Txt from "../components/ui/Txt";
import { figureFor } from "../utils/figure";
import { makeStyles, SCRIM, sheetSurface, space, useTheme } from "../theme/theme";
import { Routine } from "../types/routine";
import { ScheduleEntry } from "../types/schedule";

const DAY_LABELS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; schedule: ScheduleEntry[]; routines: Routine[] };

const useStyles = makeStyles(({ colors }) => ({
  value: { flexDirection: "row", alignItems: "center", gap: space.sm, flexShrink: 1 },
  name: { flexShrink: 1, textAlign: "right" },
  figure: { width: 52, height: 52, alignItems: "center", justifyContent: "center" },
  backdrop: { flex: 1, backgroundColor: SCRIM, justifyContent: "flex-end" },
  sheet: {
    ...sheetSurface(colors),
    padding: space.xxl,
    paddingBottom: space.xxxl,
    gap: space.md,
    maxHeight: "85%",
  },
}));

export default function ScheduleScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const [state, setState] = useState<State>({ status: "loading" });
  const hasDataRef = useRef(false);
  const [openDay, setOpenDay] = useState<number | null>(null);
  const [updating, setUpdating] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // 0 = lunes ... 6 = domingo, mismo convenio que ScheduleEntry.day.
  const todayIndex = (new Date().getDay() + 6) % 7;

  const load = useCallback(() => {
    if (!hasDataRef.current) {
      setState({ status: "loading" });
    }

    Promise.all([fetchSchedule(), fetchRoutines()])
      .then(([schedule, routines]) => {
        hasDataRef.current = true;
        setState({ status: "ready", schedule, routines });
      })
      .catch((error: Error) => {
        if (!hasDataRef.current) {
          setState({ status: "error", message: error.message });
        }
      });
  }, []);

  // Corre cada vez que la pantalla gana foco (no solo al montar), para reflejar
  // rutinas creadas o el día de hoy asignado desde otras pantallas.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  function openDayModal(day: number) {
    setModalError(null);
    setOpenDay(day);
  }

  function closeDayModal() {
    setModalError(null);
    setOpenDay(null);
  }

  async function handleSelect(day: number, routineId: number | null) {
    setModalError(null);
    setUpdating(true);
    try {
      const updated = await updateScheduleDay(day, routineId);
      setState((prev) =>
        prev.status === "ready"
          ? {
              ...prev,
              schedule: prev.schedule.map((entry) => (entry.day === day ? updated : entry)),
            }
          : prev
      );
      closeDayModal();
    } catch (error) {
      setModalError((error as Error).message);
    } finally {
      setUpdating(false);
    }
  }

  if (state.status === "loading") {
    return <ScreenLoading />;
  }
  if (state.status === "error") {
    return <ScreenError message={state.message} onRetry={load} />;
  }

  const { schedule, routines } = state;
  const sorted = schedule.slice().sort((a, b) => a.day - b.day);
  const openEntry = openDay !== null ? schedule.find((e) => e.day === openDay) : undefined;

  return (
    <Screen>
      <Txt variant="subhead" tone="secondary">
        Toca un día para asignarle una rutina o dejarlo de descanso.
      </Txt>

      <Section>
        {sorted.map((entry) => {
          const routine = routines.find((r) => r.id === entry.routine_id);
          const isToday = entry.day === todayIndex;
          return (
            <Row
              key={entry.day}
              leading={
                <View style={styles.figure}>
                  {routine ? <Medallion figure={figureFor(routine)} size={52} /> : <Lambda size={16} />}
                </View>
              }
              title={DAY_LABELS[entry.day]}
              subtitle={
                routine
                  ? `${routine.exercises.length} ejercicio${routine.exercises.length === 1 ? "" : "s"}`
                  : undefined
              }
              value={
                <View style={styles.value}>
                  {isToday ? (
                    <Tag>Hoy</Tag>
                  ) : null}
                  <Txt weight="700" tone={routine ? "label" : "secondary"} style={styles.name}>
                    {routine?.name ?? "Descanso"}
                  </Txt>
                </View>
              }
              onPress={() => openDayModal(entry.day)}
            />
          );
        })}
      </Section>

      <Modal visible={openDay !== null} transparent animationType="slide" onRequestClose={closeDayModal}>
        <Pressable accessible={false} style={styles.backdrop} onPress={closeDayModal}>
          <Pressable accessible={false} style={styles.sheet} onPress={() => {}}>
            <Txt variant="title3">
              {openDay !== null ? DAY_LABELS[openDay] : ""}
            </Txt>

            <Section>
              <Row
                title="Descanso"
                value={
                  openEntry && openEntry.routine_id === null ? (
                    <Icon name="check" size={20} color={colors.tint} />
                  ) : undefined
                }
                onPress={updating ? undefined : () => openDay !== null && handleSelect(openDay, null)}
              />
              {routines.map((routine) => (
                <Row
                  key={routine.id}
                  leading={<Medallion figure={figureFor(routine)} size={52} />}
                  title={routine.name}
                  subtitle={`${routine.exercises.length} ejercicio${routine.exercises.length === 1 ? "" : "s"}`}
                  value={
                    openEntry && openEntry.routine_id === routine.id ? (
                      <Icon name="check" size={20} color={colors.tint} />
                    ) : undefined
                  }
                  onPress={
                    updating ? undefined : () => openDay !== null && handleSelect(openDay, routine.id)
                  }
                />
              ))}
            </Section>

            {modalError ? (
              <Txt variant="subhead" tone="danger">
                {modalError}
              </Txt>
            ) : null}

            <Button title="Cancelar" variant="tinted" size="large" fullWidth onPress={closeDayModal} />
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  );
}
