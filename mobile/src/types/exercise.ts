// muscle_group_primary/secondary vienen del backend (catálogo cerrado de 8
// valores, ver MUSCLE_GROUP_ORDER en utils/exercisePicker.ts), pero se
// declaran como posiblemente ausentes (`| null | undefined`) igual que ya se
// hizo con `superset_group` en su momento: durante una ventana de despliegue
// el cliente nuevo puede hablar con un backend viejo que todavía no manda
// estos campos, y el tipo de TS por sí solo no protege de eso en tiempo de
// ejecución.
import type { Equipment } from "../utils/equipment";

export type WeightUnit = "kg" | "lb" | "bw";

export type Exercise = {
  id: number;
  name: string;
  unit: WeightUnit;
  muscle_group_primary?: string | null;
  muscle_group_secondary?: string[] | null;
  // Con qué se suele hacer: el valor de partida. Lo hecho lo guarda cada serie.
  equipment?: Equipment | null;
  // false en los generales, salvo para el administrador.
  can_edit?: boolean;
};

export type ExerciseCreate = {
  name: string;
  unit: WeightUnit;
  muscle_group_primary: string;
  muscle_group_secondary: string[];
  equipment: Equipment | null;
};

export type ExerciseUpdate = ExerciseCreate;
