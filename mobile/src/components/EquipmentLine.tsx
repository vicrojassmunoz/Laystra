import { equipmentLabel } from "../utils/equipment";
import Txt from "./ui/Txt";

// Con qué se hace hoy, bajo el nombre: se pone solo, así que tiene que verse. El peso
// corporal ya lo dice la unidad.
export default function EquipmentLine({ unit, equipment }: { unit: string; equipment?: string | null }) {
  const label = unit === "bw" ? null : equipmentLabel(equipment);
  return label ? (
    <Txt variant="footnote" tone="secondary">
      {label}
    </Txt>
  ) : null;
}
