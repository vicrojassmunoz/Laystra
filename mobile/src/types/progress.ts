export type ProgressPoint = {
  date: string;
  workout_id: number;
  best_weight: number;
  total_reps: number;
  unit?: string | null;
  // Con qué se hizo y, en peso corporal, el lastre o la ayuda de la mejor serie. Hacerlo de
  // dos maneras el mismo día da dos puntos.
  equipment?: string | null;
  bw_extra?: number | null;
  // Mejor serie del día por peso×reps, en kg. Opcional por la ventana de deploy
  // (un backend viejo no lo manda).
  best_set_volume_kg?: number;
};

export type ProgressResponse = {
  exercise_id: number;
  exercise_name: string;
  equipment?: string | null;
  points: ProgressPoint[];
};
