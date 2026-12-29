import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";

// Objetivo del entrenamiento (Perfil). Decide a cuántas reps y con cuánto esfuerzo
// apuntan las sugerencias de utils/suggest.ts. Se guarda en el dispositivo, como el
// descanso por defecto.
export type TrainingGoal = "hipertrofia" | "fuerza" | "acondicionamiento" | "libre";

type GoalInfo = {
  value: TrainingGoal;
  label: string;
  // null = las reps que ya se hacen en cada ejercicio.
  reps: [number, number] | null;
  // Repeticiones que deben sobrar al acabar la serie.
  reserve: number;
  detail: string;
};

export const TRAINING_GOALS: GoalInfo[] = [
  { value: "hipertrofia", label: "Hipertrofia", reps: [8, 12], reserve: 1, detail: "De 8 a 12 reps, series duras. Descansa entre 1:30 y 2 min." },
  { value: "fuerza", label: "Fuerza", reps: [4, 6], reserve: 1, detail: "De 4 a 6 reps, series duras. Descansa 3 min." },
  { value: "acondicionamiento", label: "Acondicionamiento", reps: [12, 20], reserve: 2, detail: "De 12 a 20 reps, sin apurar. Descansa 1 min." },
  { value: "libre", label: "Libre", reps: null, reserve: 2, detail: "Las reps que ya haces en cada ejercicio, sin apurar." },
];

export const DEFAULT_GOAL: TrainingGoal = "libre";

const KEY = "laystra.trainingGoal";

export function goalInfo(goal: TrainingGoal): GoalInfo {
  return TRAINING_GOALS.find((g) => g.value === goal)!;
}

export function useTrainingGoal(): [TrainingGoal, (goal: TrainingGoal) => void] {
  const [goal, setGoal] = useState<TrainingGoal>(DEFAULT_GOAL);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(KEY)
      .then((stored) => {
        const known = TRAINING_GOALS.find((g) => g.value === stored);
        if (known && !cancelled) setGoal(known.value);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const update = useCallback((next: TrainingGoal) => {
    setGoal(next);
    void AsyncStorage.setItem(KEY, next).catch(() => {});
  }, []);

  return [goal, update];
}
