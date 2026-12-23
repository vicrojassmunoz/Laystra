import { parseIso } from "./format";

// Los días de un mes ("AAAA-MM") en columnas de lunes a domingo; null rellena los huecos.
export function monthCells(month: string): (string | null)[] {
  const first = parseIso(`${month}-01`);
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells: (string | null)[] = Array((first.getDay() + 6) % 7).fill(null);
  for (let d = 1; d <= days; d++) {
    cells.push(`${month}-${String(d).padStart(2, "0")}`);
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}
