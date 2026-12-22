import { agoLabel, dateLabel, dayLabel, formatSetLine, formatVolume, formatWeight, num, signed } from "../src/utils/format";
import { formatMl } from "../src/utils/water";

const NOW = new Date(2026, 11, 22);

test("cifras a la española", () => {
  expect(num(20.5)).toBe("20,5");
  expect(num(8000)).toBe("8000");
  expect(num(13740)).toBe("13.740");
  expect(num(1234567.891)).toBe("1.234.567,89");
  expect(num(-0.001)).toBe("0");
  expect([signed(0.5), signed(-0.5), signed(0), signed(0.04)]).toEqual(["+0,5", "−0,5", "0", "0"]);
});

test("pesos, series y volumen", () => {
  expect(formatWeight(70.2, "bw")).toBe("PC 70,2 kg");
  expect(formatWeight(0, "bw")).toBe("PC");
  expect(formatSetLine(14, "kg", 8)).toBe("14 kg × 8");
  expect(formatVolume(13740)).toBe("13,7 t");
  expect(formatVolume(849.6)).toBe("850 kg");
  expect([formatMl(250), formatMl(1250), formatMl(3000)]).toEqual(["250 ml", "1,25 L", "3 L"]);
});

test("fechas: el año solo si no es el actual", () => {
  expect(dayLabel("2026-09-14", NOW)).toBe("lun 14 sept");
  expect(dateLabel("2025-09-14", NOW)).toBe("14 sept 2025");
  expect([0, 1, 3].map(agoLabel)).toEqual(["hoy", "ayer", "hace 3 días"]);
});
