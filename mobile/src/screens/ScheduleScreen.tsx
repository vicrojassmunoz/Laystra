import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useRef, useState } from "react";

import { fetchRoutines } from "../api/routines";
import { fetchSchedule } from "../api/schedule";
import DaySheet from "../components/DaySheet";
import { Section } from "../components/ui/Card";
import Row from "../components/ui/Row";
import Screen, { ScreenError, ScreenLoading } from "../components/ui/Screen";
import { RestMedallion, Medallion } from "../components/Figures";
import Tag from "../components/ui/Tag";
import { figureFor } from "../utils/figure";
import { Routine } from "../types/routine";
import { ScheduleEntry } from "../types/schedule";

const DAY_LABELS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; schedule: ScheduleEntry[]; routines: Routine[] };

export default function ScheduleScreen() {
  const [state, setState] = useState<State>({ status: "loading" });
  const hasDataRef = useRef(false);
  const [openDay, setOpenDay] = useState<number | null>(null);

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

  if (state.status === "loading") {
    return <ScreenLoading />;
  }
  if (state.status === "error") {
    return <ScreenError message={state.message} onRetry={load} />;
  }

  const { schedule, routines } = state;
  const sorted = schedule.slice().sort((a, b) => a.day - b.day);

  return (
    <Screen>
      <Section rule={false}>
        {sorted.map((entry) => {
          const routine = routines.find((r) => r.id === entry.routine_id);
          const isToday = entry.day === todayIndex;
          return (
            <Row
              key={entry.day}
              leading={
                routine ? <Medallion figure={figureFor(routine)} size={52} /> : <RestMedallion size={52} />
              }
              title={DAY_LABELS[entry.day]}
              subtitle={
                routine
                  ? `${routine.name}, ${routine.exercises.length} ejercicio${routine.exercises.length === 1 ? "" : "s"}`
                  : "Descanso"
              }
              value={isToday ? <Tag>Hoy</Tag> : undefined}
              onPress={() => setOpenDay(entry.day)}
            />
          );
        })}
      </Section>

      <DaySheet
        day={openDay}
        schedule={schedule}
        routines={routines}
        onClose={() => setOpenDay(null)}
        onSaved={(entry) =>
          setState((prev) =>
            prev.status === "ready"
              ? { ...prev, schedule: prev.schedule.map((e) => (e.day === entry.day ? entry : e)) }
              : prev
          )
        }
      />
    </Screen>
  );
}
