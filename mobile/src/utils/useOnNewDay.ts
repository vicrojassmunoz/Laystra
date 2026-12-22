import { useEffect, useRef } from "react";
import { AppState } from "react-native";

import { todayIsoDate } from "./date";

// Volver de segundo plano no dispara el foco de navegación: sin esto, una
// pantalla abierta desde ayer sigue enseñando (y guardando) el día anterior.
export function useOnNewDay(onNewDay: () => void) {
  const dayRef = useRef(todayIsoDate());
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (status) => {
      const today = todayIsoDate();
      if (status === "active" && dayRef.current !== today) {
        dayRef.current = today;
        onNewDay();
      }
    });
    return () => subscription.remove();
  }, [onNewDay]);
}
