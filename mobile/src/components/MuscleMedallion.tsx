import { Image, ImageSourcePropType } from "react-native";

// Un detalle del atleta de Análisis con su músculo encendido (tools/figuras/musculos.py).
// Elegido se invierte: del negro con figura dorada al dorado con figura negra.
const MUSCLES: Record<string, { idle: ImageSourcePropType; chosen: ImageSourcePropType }> = {
  Pecho: {
    idle: require("../../assets/figuras/musculo-pecho.png"),
    chosen: require("../../assets/figuras/musculo-pecho-elegido.png"),
  },
  Espalda: {
    idle: require("../../assets/figuras/musculo-espalda.png"),
    chosen: require("../../assets/figuras/musculo-espalda-elegido.png"),
  },
  Hombros: {
    idle: require("../../assets/figuras/musculo-hombros.png"),
    chosen: require("../../assets/figuras/musculo-hombros-elegido.png"),
  },
  Bíceps: {
    idle: require("../../assets/figuras/musculo-biceps.png"),
    chosen: require("../../assets/figuras/musculo-biceps-elegido.png"),
  },
  Tríceps: {
    idle: require("../../assets/figuras/musculo-triceps.png"),
    chosen: require("../../assets/figuras/musculo-triceps-elegido.png"),
  },
  Piernas: {
    idle: require("../../assets/figuras/musculo-piernas.png"),
    chosen: require("../../assets/figuras/musculo-piernas-elegido.png"),
  },
  Core: {
    idle: require("../../assets/figuras/musculo-core.png"),
    chosen: require("../../assets/figuras/musculo-core-elegido.png"),
  },
};
// Lo que no está en el cuerpo (cardio, sin clasificar): el corredor.
const OTHER = {
  idle: require("../../assets/figuras/musculo-cardio.png"),
  chosen: require("../../assets/figuras/musculo-cardio-elegido.png"),
};

export default function MuscleMedallion({ muscle, size, chosen }: { muscle: string; size: number; chosen: boolean }) {
  return (
    <Image
      source={(MUSCLES[muscle] ?? OTHER)[chosen ? "chosen" : "idle"]}
      style={{ width: size, height: size }}
      accessible={false}
    />
  );
}
