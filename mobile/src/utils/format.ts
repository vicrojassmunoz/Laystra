import { formatWeightUnit } from "./weightUnit";

// Cómo se escriben cifras, pesos y fechas en toda la app (DESIGN.md, "Datos y textos").

// "20,5", "8000", "13.740": coma decimal y punto de millar desde cinco cifras.
// A mano y no con toLocaleString, para que iPhone y web escriban lo mismo.
export function num(n: number, maxDecimals = 2): string {
  const rounded = Number(Math.abs(n).toFixed(maxDecimals));
  const [whole, decimals] = String(rounded).split(".");
  const grouped = whole.length > 4 ? whole.replace(/\B(?=(\d{3})+$)/g, ".") : whole;
  const sign = n < 0 && rounded !== 0 ? "−" : "";
  return `${sign}${grouped}${decimals ? `,${decimals}` : ""}`;
}

// "+0,5", "−1", "0"
export function signed(n: number): string {
  const text = num(n, 1);
  return n > 0 && text !== "0" ? `+${text}` : text;
}

// "20,5 kg", "45 lb", "PC 70 kg"; con dos mancuernas, "2 × 9 kg" (el peso guardado es la suma).
// En peso corporal, con lastre o ayuda, "PC + 10 kg" o "PC − 20 kg".
export function formatWeight(weight: number, unit: string, equipment?: string | null, extra?: number | null): string {
  if (unit === "bw") {
    if (extra) return `PC ${extra > 0 ? "+" : "−"} ${num(Math.abs(extra))} kg`;
    return weight > 0 ? `PC ${num(weight)} kg` : "PC";
  }
  if (equipment === "dumbbells") {
    return `2 × ${num(weight / 2)} ${formatWeightUnit(unit)}`;
  }
  return `${num(weight)} ${formatWeightUnit(unit)}`;
}

// "14 kg × 8"
export function formatSetLine(weight: number, unit: string, reps: number, equipment?: string | null, extra?: number | null): string {
  return `${formatWeight(weight, unit, equipment, extra)} × ${reps}`;
}

// "4,2 t" a partir de 1000 kg, "850 kg" por debajo.
export function formatVolume(kg: number): string {
  return kg >= 1000 ? `${num(kg / 1000, 1)} t` : `${num(kg, 0)} kg`;
}

export function parseIso(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((parseIso(toIso).getTime() - parseIso(fromIso).getTime()) / 86400000);
}

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"];
const DAYS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

// "14 sept"; con el año si no es el actual: "14 sept 2025".
export function dateLabel(iso: string, now: Date = new Date()): string {
  const d = parseIso(iso);
  const year = d.getFullYear() === now.getFullYear() ? "" : ` ${d.getFullYear()}`;
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${year}`;
}

// "lun 14 sept"
export function dayLabel(iso: string, now?: Date): string {
  return `${DAYS[parseIso(iso).getDay()]} ${dateLabel(iso, now)}`;
}

// "hoy", "ayer", "hace 3 días"
export function agoLabel(days: number): string {
  return days <= 0 ? "hoy" : days === 1 ? "ayer" : `hace ${days} días`;
}
