import { Text, VStack } from "@expo/ui/swift-ui";
import { font, frame, monospacedDigit } from "@expo/ui/swift-ui/modifiers";
import { createLiveActivity, type LiveActivityEnvironment } from "expo-widgets";

type Props = { startAt: number; endAt: number };

// Lo dibuja iOS fuera de la app: la función no puede usar hooks ni nada declarado
// fuera de ella (la directiva "widget" la convierte en texto).
function RestLayout(props: Props, environment: LiveActivityEnvironment) {
  "widget";
  // Con la app suspendida nadie puede actualizarla: al llegar a la hora de fin iOS
  // la marca como caducada (isStale) y se vuelve a dibujar.
  const done = environment.isStale === true;
  const interval = { lower: new Date(props.startAt), upper: new Date(props.endAt) };
  const timer = (size: number, width: number) => (
    <Text
      timerInterval={interval}
      modifiers={[font({ size, weight: "semibold" }), monospacedDigit(), frame({ width })]}
    />
  );

  return {
    banner: (
      <VStack modifiers={[frame({ height: 90 })]}>
        <Text modifiers={[font({ size: 15 })]}>{done ? "Descanso terminado" : "Descanso"}</Text>
        {done ? <Text modifiers={[font({ size: 22, weight: "semibold" })]}>Siguiente serie</Text> : timer(34, 120)}
      </VStack>
    ),
    compactLeading: <Text>{done ? "¡Ya!" : "Descanso"}</Text>,
    compactTrailing: timer(14, 44),
    minimal: timer(12, 36),
    expandedCenter: <Text>{done ? "Descanso terminado" : "Descanso"}</Text>,
    expandedBottom: timer(30, 110),
  };
}

const factory = createLiveActivity<Props>("RestActivity", RestLayout);

// start es síncrono pero update/end no: en cola para que no se crucen.
let queue: Promise<unknown> = Promise.resolve();

function enqueue(op: () => Promise<void>): void {
  // Si las Actividades en directo están desactivadas en Ajustes, start lanza: el
  // descanso sigue funcionando en la app y con la notificación.
  queue = queue.then(op).catch((error) => console.warn("Live Activity:", error));
}

async function endAll(): Promise<void> {
  for (const activity of factory.getInstances()) {
    await activity.end("immediate");
  }
}

export function showRest(endAt: number): void {
  enqueue(async () => {
    const now = Date.now();
    if (endAt <= now) {
      await endAll();
      return;
    }
    const props = { startAt: now, endAt };
    const [current] = factory.getInstances();
    if (current) {
      await current.update(props, new Date(endAt));
    } else {
      factory.start(props, undefined, new Date(endAt));
    }
  });
}

export function hideRest(): void {
  enqueue(endAll);
}
