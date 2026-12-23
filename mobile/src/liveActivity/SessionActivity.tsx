import { HStack, ProgressView, Spacer, Text, VStack } from "@expo/ui/swift-ui";
import {
  clipped,
  font,
  foregroundStyle,
  frame,
  labelsHidden,
  lineLimit,
  monospacedDigit,
  multilineTextAlignment,
  padding,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import { createLiveActivity, type LiveActivityEnvironment } from "expo-widgets";

import type { ActivityContent } from "./content";

// Lo dibuja iOS fuera de la app: la función no puede usar hooks ni nada declarado
// fuera de ella (la directiva "widget" la convierte en texto). Por eso los colores
// (los de theme.ts) se repiten aquí dentro.
function SessionLayout(props: ActivityContent, environment: LiveActivityEnvironment) {
  "widget";
  const dark = environment.colorScheme === "dark";
  const accent = dark ? "#C9973F" : "#6B4A0E";
  const success = dark ? "#9DB86A" : "#2F5522";
  // La isla siempre es negra.
  const islandAccent = "#C9973F";

  // Con la app suspendida nadie puede actualizarla: al llegar a la hora de fin iOS
  // la marca como caducada (isStale) y se vuelve a dibujar.
  const stale = environment.isStale === true;
  const resting = props.phase === "rest" && !stale;
  const over = props.restOver || (props.phase === "rest" && stale);
  const label = props.phase === "paused" ? "En pausa" : resting ? "Descanso" : over ? "Descanso terminado" : "A por ello";
  const color = over ? success : accent;
  const heading = resting ? `${label} · de ${props.restTotal}` : label;

  const rest = { lower: new Date(props.restStartAt), upper: new Date(props.restEndAt) };
  const session = { lower: new Date(props.sessionStartAt), upper: new Date(props.sessionStartAt + 12 * 3600 * 1000) };

  const restTimer = (size: number, width: number) => (
    <Text
      timerInterval={rest}
      modifiers={[font({ size, weight: "semibold" }), monospacedDigit(), frame({ width }), multilineTextAlignment("center")]}
    />
  );
  const sessionTimer = (size: number, width: number) => (
    <Text
      timerInterval={session}
      countsDown={false}
      modifiers={[font({ size }), monospacedDigit(), frame({ width }), multilineTextAlignment("trailing")]}
    />
  );
  // La barra trae su propio contador debajo: se recorta para dejar solo la barra.
  const bar = (barColor: string) => (
    <ProgressView
      timerInterval={rest}
      modifiers={[tint(barColor), labelsHidden(), frame({ height: 6 }), clipped()]}
    />
  );
  const exercise = (size: number) => (
    <Text modifiers={[font({ size, weight: "semibold" }), lineLimit(1)]}>{props.title}</Text>
  );
  const detail = <Text modifiers={[font({ size: 15 }), lineLimit(1)]}>{props.detail}</Text>;

  return {
    banner: (
      <VStack alignment="leading" spacing={8} modifiers={[padding({ all: 16 })]}>
        <HStack>
          <Text modifiers={[font({ size: 13, weight: "bold" }), foregroundStyle(color)]}>{heading.toUpperCase()}</Text>
          <Spacer />
          {props.phase === "paused" ? null : sessionTimer(13, 70)}
        </HStack>
        {resting ? restTimer(52, 180) : null}
        {resting ? bar(accent) : null}
        {resting ? (
          <HStack spacing={8}>
            {exercise(17)}
            <Spacer />
            {detail}
          </HStack>
        ) : (
          exercise(26)
        )}
        {resting ? null : detail}
      </VStack>
    ),
    compactLeading: (
      <Text modifiers={[font({ size: 14, weight: "semibold" }), foregroundStyle(islandAccent)]}>
        {resting ? "Desc." : over ? "¡Ya!" : "Serie"}
      </Text>
    ),
    compactTrailing: resting ? restTimer(14, 44) : sessionTimer(14, 52),
    minimal: resting ? restTimer(12, 36) : <Text modifiers={[foregroundStyle(islandAccent)]}>{over ? "¡Ya!" : "●"}</Text>,
    expandedLeading: (
      <Text modifiers={[font({ size: 13, weight: "bold" }), foregroundStyle(islandAccent), padding({ leading: 8 })]}>
        {heading}
      </Text>
    ),
    expandedTrailing: sessionTimer(13, 70),
    expandedBottom: (
      <VStack spacing={6} modifiers={[padding({ horizontal: 8 })]}>
        {resting ? restTimer(36, 140) : null}
        {resting ? bar(islandAccent) : null}
        {exercise(17)}
        {detail}
      </VStack>
    ),
  };
}

const factory = createLiveActivity<ActivityContent>("SessionActivity", SessionLayout);

// start es síncrono pero update/end no: en cola para que no se crucen.
let queue: Promise<unknown> = Promise.resolve();

function enqueue(op: () => Promise<void>): void {
  // Si las Actividades en directo están desactivadas en Ajustes, start lanza: la
  // sesión sigue funcionando en la app y con las notificaciones.
  queue = queue.then(op).catch((error) => console.warn("Live Activity:", error));
}

export function sync(content: ActivityContent | null): void {
  enqueue(async () => {
    const [current, ...extra] = factory.getInstances();
    const leftovers = content === null && current ? [current, ...extra] : extra;
    for (const activity of leftovers) {
      await activity.end("immediate");
    }
    if (content === null) {
      return;
    }
    const staleDate = content.phase === "rest" ? new Date(content.restEndAt) : undefined;
    if (current) {
      await current.update(content, staleDate);
    } else {
      factory.start(content, undefined, staleDate);
    }
  });
}
