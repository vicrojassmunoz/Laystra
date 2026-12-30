export type MuscleGroupVolume = {
  muscle_group: string;
  tonnage: number;
};

export type MuscleGroupGap = {
  muscle_group: string;
  // null = ese grupo muscular nunca se ha entrenado.
  days_since_trained: number | null;
};

export type WeekVolume = {
  // Ventanas de 7 días terminadas hoy, no semanas naturales.
  start: string;
  end: string;
  tonnage: number;
  workouts: number;
};

export type RecentPr = {
  exercise_id: number;
  exercise_name: string;
  equipment?: string | null;
  date: string;
  weight: number;
  unit: string;
  bw_extra?: number | null;
  reps: number;
  is_weight_pr: boolean;
  is_volume_pr: boolean;
};

export type AnalyticsSummary = {
  week_tonnage: number;
  // 8 entradas fijas (MUSCLE_GROUPS), mismo orden en las dos listas -- aun así
  // el frontend reordena por MUSCLE_GROUP_ORDER en vez de fiarse del orden de
  // la respuesta, ver AnalisisScreen.tsx.
  volume_by_muscle: MuscleGroupVolume[];
  days_since_trained: MuscleGroupGap[];
  // Opcionales: un backend anterior al despliegue no los manda.
  // La más antigua primero; la última es la que suma `week_tonnage`.
  weekly_tonnage?: WeekVolume[];
  // Últimos 30 días, el más reciente primero.
  recent_prs?: RecentPr[];
};
