import FillFigure from "./FillFigure";

const BOOT = {
  outline: require("../../assets/figuras/bota-contorno.png"),
  inside: require("../../assets/figuras/bota-interior.png"),
  width: 432,
  height: 383,
  top: 16,
  bottom: 364,
};

// Los pasos: la bota alada de Hermes. Se llena desde la punta del pie; con la meta
// cumplida, el ala entera es de oro. Sale de tools/figuras/bota.py.
export default function WingedBoot({ level, height }: { level: number; height: number }) {
  return <FillFigure piece={BOOT} level={level} height={height} />;
}
