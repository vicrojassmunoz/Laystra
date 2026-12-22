import { PrFlags } from "../utils/pr";
import Tag from "./ui/Tag";

// Récord de una serie: de peso, de volumen (peso×reps) o de los dos (ver
// computePrFlags). La pintan los ejercicios sueltos y las super-series de Sesión.
export default function PrBadge({ flags }: { flags: PrFlags }) {
  if (!flags.weight && !flags.volume) {
    return null;
  }
  return (
    <Tag record>
      {flags.weight && flags.volume
        ? "Récord de peso y volumen"
        : flags.weight
          ? "Récord de peso"
          : "Récord de volumen"}
    </Tag>
  );
}
