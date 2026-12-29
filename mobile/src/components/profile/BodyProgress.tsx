import { View } from "react-native";

import { BodyMetric } from "../../types/bodyMetric";
import { dateLabel, dayLabel, daysBetween, num, signed } from "../../utils/format";
import BarChart from "../BarChart";
import { Card } from "../ui/Card";
import Txt from "../ui/Txt";

// Tendencia de los últimos 30 días respecto a la medición más antigua de esa
// ventana. Descriptiva, sin juicio (subir o bajar no es bueno ni malo en sí).
function trendText(chron: BodyMetric[]): string | null {
  if (chron.length < 2) return null;
  const latest = chron[chron.length - 1];
  const base = chron.find((m) => {
    const d = daysBetween(m.date, latest.date);
    return d > 0 && d <= 30;
  });
  // Si es la primera, ya lo dice la línea de arriba.
  if (!base || base === chron[0]) return null;
  const delta = latest.weight - base.weight;
  const days = daysBetween(base.date, latest.date);
  if (Math.abs(delta) < 0.3) return `Estable en los últimos ${days} días`;
  return `${delta > 0 ? "Subiendo" : "Bajando"}: ${signed(delta)} kg en ${days} días`;
}

// Con menos mediciones la gráfica no dice más que la lista.
const MIN_BARS = 6;

// Bloque de progreso corporal del Perfil: peso actual, cambio desde la primera
// medición, tendencia y gráfica del peso (reutiliza BarChart de Progreso). `metrics`
// llega ordenado de más nueva a más vieja.
export default function BodyProgress({ metrics }: { metrics: BodyMetric[] }) {
  if (metrics.length === 0) {
    return (
      <Card rule={false}>
        <Txt variant="title3">Tu progreso</Txt>
        <Txt variant="subhead" tone="secondary">
          Aún no hay mediciones. Añade tu peso abajo y aquí verás cómo evoluciona; los ejercicios
          de peso corporal (PC) usan la última medición.
        </Txt>
      </Card>
    );
  }

  const chron = metrics.slice().reverse();
  const first = chron[0];
  const latest = chron[chron.length - 1];
  const change = signed(latest.weight - first.weight);
  const trend = trendText(chron);

  const withFat = chron.filter((m) => m.body_fat_pct != null);
  const fatFirst = withFat[0];
  const fatLatest = withFat[withFat.length - 1];

  const recent = chron.slice(-16);
  const values = recent.map((m) => m.weight);
  const min = Math.min(...values);
  const max = Math.max(...values);
  // La gráfica de peso no parte de cero (80 vs 81 kg serían barras idénticas):
  // la base se sube y se avisa en pantalla.
  const floor = Math.max(0, Math.floor(min - Math.max(1, (max - min) * 0.5)));

  return (
    <Card rule={false}>
      <Txt variant="title3" accessibilityRole="header">
        Peso corporal
      </Txt>
      <View>
        <Txt variant="largeTitle" numeric>
          {num(latest.weight)} kg
        </Txt>
        <Txt variant="subhead" tone="secondary">
          {chron.length > 1
            ? `${change === "0" ? "Igual que" : `${change} kg desde`} el ${dateLabel(first.date)}`
            : `Medido el ${dateLabel(latest.date)}`}
        </Txt>
      </View>

      {trend ? (
        <Txt variant="subhead" tone="secondary" numeric>
          {trend}
        </Txt>
      ) : null}

      {fatLatest ? (
        <Txt variant="subhead" tone="secondary" numeric>
          Grasa: {num(fatLatest.body_fat_pct as number)} %
          {fatFirst !== fatLatest
            ? `, ${signed((fatLatest.body_fat_pct as number) - (fatFirst.body_fat_pct as number))} puntos desde el ${dateLabel(fatFirst.date)}`
            : ""}
        </Txt>
      ) : null}

      {recent.length >= MIN_BARS ? (
        <BarChart
          bars={recent.map((m) => ({ value: m.weight }))}
          floor={floor}
          maxLabel={`${num(max)} kg · eje desde ${num(floor)} kg`}
          startLabel={dayLabel(recent[0].date)}
          endLabel={dayLabel(latest.date)}
          accessibilityLabel={`Gráfico de ${recent.length} mediciones de peso, de ${num(recent[0].weight)} a ${num(latest.weight)} kilos`}
        />
      ) : null}
    </Card>
  );
}
