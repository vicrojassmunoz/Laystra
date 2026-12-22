// Stack raíz único: Home es el hub; el resto se empuja con back nativo.
// Ya no hay Tab.Navigator (ROADMAP #10).
export type RootStackParamList = {
  Home: undefined;
  Hoy: undefined;
  // quick: abrir directamente el selector de ejercicios (Sesión rápida, sin rutina).
  // routineId: abrir con esa rutina, aunque hoy toque otra (o ninguna).
  Sesion: { quick?: boolean; routineId?: number } | undefined;
  Rutinas: undefined;
  Semana: undefined;
  Historial: undefined;
  Progreso: undefined;
  Eventos: undefined;
  Habitos: undefined;
  User: undefined;
  Analisis: undefined;
  Agua: undefined;
};

// Patrón oficial de React Navigation: augmenta el tipo global para que
// useNavigation() sin genérico quede tipado en cualquier pantalla.
declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
