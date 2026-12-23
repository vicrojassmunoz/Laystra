import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import Animated from "react-native-reanimated";

import { STATE_MS, transition } from "../motion/motion";
import { makeStyles, space, useTheme } from "../theme/theme";
import { REST_OPTIONS } from "../utils/restTimer";
import Button from "./ui/Button";
import Chip from "./ui/Chip";
import Icon from "./ui/Icon";
import Txt from "./ui/Txt";

type Props = {
  // ms epoch del inicio de sesión; null = aún no empezada.
  startedAt: number | null;
  // ms epoch del fin de la cuenta atrás de descanso; null = sin descanso activo.
  restEndAt: number | null;
  // Suma/resta segundos al descanso; saltarlo lo descarta.
  onRestAdjust: (deltaSeconds: number) => void;
  onRestSkip: () => void;
  // ms epoch de la última serie; null = todavía no hay desde dónde contar.
  lastSetAt: number | null;
  onRestDuration: (seconds: number) => void;
  // ms epoch de la pausa; null = corriendo.
  pausedAt: number | null;
  onTogglePause: () => void;
  // Guarda lo hecho (avisa si está a medias) y termina la sesión.
  onComplete: () => void;
  // Termina la sesión descartando lo no guardado (el padre pide confirmación).
  onStop: () => void;
  // "Siguiente: X" ya formateado por quien conoce el formulario; null = nada pendiente.
  nextLabel: string | null;
};

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const seconds = s % 60;
  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

const useStyles = makeStyles(({ colors }) => ({
  bar: {
    backgroundColor: colors.surface,
    borderBottomWidth: 3,
    borderBottomColor: colors.tint,
    paddingHorizontal: space.xxl,
    paddingVertical: space.md,
    gap: space.sm,
  },
  barPaused: { backgroundColor: colors.warningSoft },
  topRow: {
    flexDirection: "row",
    // En pantallas estrechas o con letra grande, los botones bajan de línea.
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    columnGap: space.xs,
    rowGap: space.md,
  },
  restLabel: { flexDirection: "row", alignItems: "center", gap: space.xs },
  clocks: { flexDirection: "row", gap: space.md },
  buttons: { flexDirection: "row", alignItems: "center", gap: space.sm },
  restRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.sm },
  restAdjust: { flexDirection: "row", gap: space.sm },
  restPresets: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
}));

// Barra de asistencia en sesión: cronómetro de sesión, cuenta atrás de descanso
// (±15 s / saltar; la alarma en segundo plano es una notificación local que
// programa SessionContext), y siguiente ejercicio. El
// tick de 1 s vive aquí dentro para no re-renderizar toda la pantalla Sesión.
export default function SessionBar({
  startedAt,
  restEndAt,
  onRestAdjust,
  onRestSkip,
  lastSetAt,
  onRestDuration,
  pausedAt,
  onTogglePause,
  onComplete,
  onStop,
  nextLabel,
}: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  // Los tiempos de descanso salen al tocar el reloj de descanso.
  const [choosingRest, setChoosingRest] = useState(false);
  const canSetRest = startedAt !== null && lastSetAt !== null;
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (startedAt === null || pausedAt !== null) {
      return;
    }
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [startedAt, pausedAt]);

  // Congelado en la pausa: ambos relojes miden contra el instante de pausa.
  const clockNow = pausedAt ?? now;
  const paused = pausedAt !== null;
  // Cuenta atrás de descanso: se queda en 00:00 (en verde) al terminar.
  const restRemaining = restEndAt === null ? null : Math.max(0, Math.ceil((restEndAt - clockNow) / 1000));
  const restDone = restRemaining === 0;
  const restSeconds =
    restEndAt === null || lastSetAt === null ? null : Math.round((restEndAt - lastSetAt) / 1000);

  return (
    // El fondo cambia de color al pausar/reanudar (indica el estado) en 200 ms.
    <Animated.View style={[styles.bar, paused && styles.barPaused, transition("backgroundColor", STATE_MS)]}>
      <View style={styles.topRow}>
        <View style={styles.clocks}>
          <View>
            <Txt variant="caption" tone="secondary" weight="600">
              Sesión
            </Txt>
            <Txt variant="title3" numeric tone={paused ? "warning" : "label"}>
              {startedAt === null ? "--:--" : formatClock((clockNow - startedAt) / 1000)}
            </Txt>
          </View>
          <Pressable
            onPress={() => setChoosingRest((open) => !open)}
            disabled={!canSetRest}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityHint="Elegir cuánto dura"
            accessibilityState={{ expanded: canSetRest && choosingRest, disabled: !canSetRest }}
          >
            <View style={styles.restLabel}>
              <Txt variant="caption" tone="secondary" weight="600">
                Descanso
              </Txt>
              {canSetRest ? (
                <Icon name={choosingRest ? "collapse" : "expand"} size={10} color={colors.labelSecondary} />
              ) : null}
            </View>
            <Txt
              variant="title3"
              numeric
              tone={paused ? "warning" : restDone ? "success" : "label"}
              accessibilityLabel={
                restRemaining === null
                  ? "Sin descanso en curso"
                  : restDone
                    ? "Descanso terminado"
                    : `Descanso, quedan ${restRemaining} segundos`
              }
            >
              {restRemaining === null ? "--:--" : formatClock(restRemaining)}
            </Txt>
          </Pressable>
        </View>
        <View style={styles.buttons}>
          <Button
            title={paused ? "Reanudar sesión" : "Pausar sesión"}
            icon={paused ? "play" : "pause"}
            variant={paused ? "filled" : "tinted"}
            size="compact"
            iconOnly
            disabled={startedAt === null}
            onPress={onTogglePause}
          />
          <Button title="Completar" variant="filled" size="compact" onPress={onComplete} />
          <Button
            title="Terminar sesión sin guardar"
            icon="stop"
            variant="destructive"
            size="compact"
            iconOnly
            onPress={onStop}
          />
        </View>
      </View>

      {paused ? (
        <Txt variant="subhead" tone="warning" weight="600">
          Sesión en pausa
        </Txt>
      ) : null}
      {restRemaining !== null ? (
        <View style={styles.restRow}>
          {restDone ? (
            <Txt variant="subhead" tone="success" weight="600" style={{ flex: 1 }}>
              Descanso terminado
            </Txt>
          ) : (
            <View style={styles.restAdjust}>
              <Button title="−15 s" variant="tinted" size="compact" onPress={() => onRestAdjust(-15)} />
              <Button title="+15 s" variant="tinted" size="compact" onPress={() => onRestAdjust(15)} />
            </View>
          )}
          <Button
            title={restDone ? "Listo" : "Saltar"}
            variant={restDone ? "filled" : "plain"}
            size="compact"
            onPress={onRestSkip}
          />
        </View>
      ) : null}
      {canSetRest && choosingRest ? (
        // Cuentan desde la última serie: valen aunque el descanso ya haya terminado.
        <View style={styles.restPresets}>
          {REST_OPTIONS.map((seconds) => (
            <Chip
              key={seconds}
              label={formatClock(seconds).replace(/^0/, "")}
              selected={restSeconds === seconds}
              onPress={() => {
                onRestDuration(seconds);
                setChoosingRest(false);
              }}
            />
          ))}
        </View>
      ) : null}
      {startedAt === null ? (
        <Txt variant="footnote" tone="secondary">
          El cronómetro empieza al apuntar tu primera serie.
        </Txt>
      ) : null}
      {nextLabel ? (
        <Txt variant="callout" weight="600">
          {nextLabel}
        </Txt>
      ) : null}
    </Animated.View>
  );
}
