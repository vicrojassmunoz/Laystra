import type { Closing } from "../utils/closing";

// Stack raíz único: Home es el hub; el resto se empuja con back nativo.
// Ya no hay Tab.Navigator (ROADMAP #10).
export type RootStackParamList = {
  Home: undefined;
  Hoy: undefined;
  // Qué entreno abrir va en SessionContext (prepareSession), no en params.
  Sesion: undefined;
  // Resumen al completar una sesión.
  Cierre: Closing;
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
