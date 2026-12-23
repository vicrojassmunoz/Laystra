import FillFigure from "./FillFigure";

const AMPHORA = {
  outline: require("../../assets/figuras/anfora-contorno.png"),
  inside: require("../../assets/figuras/anfora-interior.png"),
  width: 317,
  height: 488,
  top: 15,
  bottom: 470,
};

// El agua: el ánfora de los corredores y Atenea, el premio de los juegos, que se daba
// llena de aceite. Sale de tools/figuras/anfora.py.
export default function Amphora({ level, height }: { level: number; height: number }) {
  return <FillFigure piece={AMPHORA} level={level} height={height} />;
}
