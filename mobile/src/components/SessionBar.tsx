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
  // La serie que toca ("Dominadas", "Serie 3 de 5"); null = nada pendiente.
  next: { name: string; detail: string } | null;
  // Todas las series hechas: guardar pasa a ser la acción principal.
  allDone: boolean;
  // Ya no queda nada por guardar (guardado o descartado): solo falta terminar.
  settled: boolean;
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

// "1:30": un descanso no llega a los diez minutos casi nunca.
const shortClock = (seconds: number) => formatClock(seconds).replace(/^0/, "");

const useStyles = makeStyles(({ colors }) => ({
  bar: { borderBottomWidth: 3, borderBottomColor: colors.tint },
  // Dos franjas: el entreno sobre el fondo de la cabecera y el descanso sobre `surface`.
  session: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
    backgroundColor: colors.bg,
    paddingHorizontal: space.xxl,
    paddingTop: space.xs,
    paddingBottom: space.md,
  },
  rest: {
    backgroundColor: colors.surface,
    paddingHorizontal: space.xxl,
    paddingVertical: space.md,
    gap: space.md,
  },
  paused: { backgroundColor: colors.warningSoft },
  // El reloj cede antes que los botones: así no se sale ninguno de la pantalla.
  sessionClock: { flexShrink: 1 },
  buttons: { flexDirection: "row", alignItems: "center", gap: space.sm },
  restRow: {
    flexDirection: "row",
    // Solo con letra muy grande: los botones bajan juntos de línea.
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
  },
  restLabel: { flexDirection: "row", alignItems: "center", gap: space.xs },
  presets: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  next: { flexDirection: "row", alignItems: "flex-start", gap: space.md },
  nextName: { flex: 1 },
}));

// Barra de asistencia en sesión, en dos franjas. Arriba, el entreno: cronómetro,
// pausa, terminar y guardar. Abajo, el descanso (±15 s / saltar; la alarma en segundo
// plano es una notificación local que programa SessionContext) y la serie que toca. El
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
  next,
  allDone,
  settled,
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
  // Cuenta atrás de descanso: se queda en 0:00 (en verde) al terminar.
  const restRemaining = restEndAt === null ? null : Math.max(0, Math.ceil((restEndAt - clockNow) / 1000));
  const restDone = restRemaining === 0;
  const restSeconds =
    restEndAt === null || lastSetAt === null ? null : Math.round((restEndAt - lastSetAt) / 1000);

  // El fondo cambia de color al pausar/reanudar (indica el estado) en 200 ms.
  const pausedStyle = [paused && styles.paused, transition("backgroundColor", STATE_MS)];

  return (
    <View style={styles.bar}>
      <Animated.View style={[styles.session, pausedStyle]}>
        <View style={styles.sessionClock}>
          <Txt variant="caption" tone={paused ? "warning" : "secondary"} weight="600" numberOfLines={1}>
            {paused ? "En pausa" : "Entreno"}
          </Txt>
          <Txt variant="title3" numeric tone={paused ? "warning" : "label"} numberOfLines={1} adjustsFontSizeToFit>
            {startedAt === null ? "--:--" : formatClock((clockNow - startedAt) / 1000)}
          </Txt>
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
          <Button
            title="Terminar sesión sin guardar"
            icon="stop"
            variant="destructive"
            size="compact"
            iconOnly
            onPress={onStop}
          />
          <Button
            title={settled ? "Terminar" : "Guardar"}
            variant={(allDone || settled) && !paused ? "filled" : "tinted"}
            size="compact"
            onPress={onComplete}
          />
        </View>
      </Animated.View>

      {canSetRest || startedAt === null || next || allDone ? (
        <Animated.View style={[styles.rest, pausedStyle]}>
          {canSetRest ? (
            <View style={styles.restRow}>
              <Pressable
                onPress={() => setChoosingRest((open) => !open)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={
                  restRemaining === null
                    ? "Sin descanso en curso"
                    : restDone
                      ? "Descanso terminado"
                      : `Descanso, quedan ${restRemaining} segundos`
                }
                accessibilityHint="Elegir cuánto dura"
                accessibilityState={{ expanded: choosingRest }}
              >
                <View style={styles.restLabel}>
                  <Txt variant="caption" tone={restDone ? "success" : "secondary"} weight="600">
                    {restDone ? "Descanso terminado" : "Descanso"}
                  </Txt>
                  <Icon name={choosingRest ? "collapse" : "expand"} size={10} color={colors.labelSecondary} />
                </View>
                <Txt variant="title1" numeric tone={paused ? "warning" : restDone ? "success" : "label"}>
                  {restRemaining === null ? "-:--" : shortClock(restRemaining)}
                </Txt>
              </Pressable>
              {restRemaining !== null ? (
                <View style={styles.buttons}>
                  {restDone ? null : (
                    <>
                      <Button title="−15 s" variant="tinted" size="compact" onPress={() => onRestAdjust(-15)} />
                      <Button title="+15 s" variant="tinted" size="compact" onPress={() => onRestAdjust(15)} />
                    </>
                  )}
                  <Button
                    title={restDone ? "Listo" : "Saltar"}
                    variant={restDone ? "tinted" : "plain"}
                    size="compact"
                    onPress={onRestSkip}
                  />
                </View>
              ) : null}
            </View>
          ) : null}
          {canSetRest && choosingRest ? (
            // Cuentan desde la última serie: valen aunque el descanso ya haya terminado.
            <View style={styles.presets}>
              {REST_OPTIONS.map((seconds) => (
                <Chip
                  key={seconds}
                  label={shortClock(seconds)}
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
          {next ? (
            // La serie va en su columna: un nombre largo ocupa dos líneas sin empujarla.
            <View style={styles.next} accessible accessibilityLabel={`Siguiente: ${next.name}, ${next.detail}`}>
              <Txt variant="callout" weight="700" numberOfLines={2} style={styles.nextName}>
                <Txt variant="callout" tone="secondary">
                  {"Siguiente: "}
                </Txt>
                {next.name}
              </Txt>
              <Txt variant="callout" weight="700" numeric>
                {next.detail}
              </Txt>
            </View>
          ) : allDone ? (
            <Txt variant="callout" weight="700">
              Todo hecho. Guarda el entreno.
            </Txt>
          ) : null}
        </Animated.View>
      ) : null}
    </View>
  );
}
