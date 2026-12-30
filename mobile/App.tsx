import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  Theme as NavTheme,
  createNavigationContainerRef,
} from "@react-navigation/native";
import { NativeStackNavigationOptions, createNativeStackNavigator } from "@react-navigation/native-stack";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useState } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { restoreAccount, useAccount } from "./src/account/account";
import SessionPill from "./src/components/SessionPill";
import { useAutoUpdate } from "./src/components/UpdateBanner";
import { useOfflineSync } from "./src/offline/useOfflineSync";
import AguaScreen from "./src/screens/AguaScreen";
import AnalisisScreen from "./src/screens/AnalisisScreen";
import ClosingScreen from "./src/screens/ClosingScreen";
import EventosScreen from "./src/screens/EventosScreen";
import HabitosScreen from "./src/screens/HabitosScreen";
import HistorialScreen from "./src/screens/HistorialScreen";
import HomeScreen from "./src/screens/HomeScreen";
import HoyScreen from "./src/screens/HoyScreen";
import LoginScreen from "./src/screens/LoginScreen";
import ProgressScreen from "./src/screens/ProgressScreen";
import RoutinesScreen from "./src/screens/RoutinesScreen";
import ScheduleScreen from "./src/screens/ScheduleScreen";
import SesionScreen from "./src/screens/SesionScreen";
import UserScreen from "./src/screens/UserScreen";
import { SessionProvider } from "./src/session/SessionContext";
import { restoreAppearance } from "./src/theme/appearance";
import { useHabitReminders } from "./src/utils/useHabitReminders";
import { fonts, useTheme } from "./src/theme/theme";
import { RootStackParamList } from "./src/types/navigation";

// La letra del arranque se queda hasta que están las fuentes: sin esto habría un
// destello vacío entre ella y Home.
SplashScreen.preventAutoHideAsync().catch(() => {});

const Stack = createNativeStackNavigator<RootStackParamList>();
const navigationRef = createNavigationContainerRef<RootStackParamList>();

// Home es la única pantalla raíz (hub). Hoy/Rutinas/Semana/Historial/Progreso
// y Eventos/Habitos/User/Analisis se empujan encima con el back nativo del stack —
// sin bottom tab bar (ROADMAP #10; decisión: tile grande "Hoy" en Home).
function Root() {
  const { colors, isDark } = useTheme();
  // Reprograma recordatorios de hábitos al abrir y al volver a primer plano.
  useHabitReminders();
  useOfflineSync();
  // Ruta visible, para ocultar la píldora de sesión en la propia pantalla Sesión.
  const [currentRoute, setCurrentRoute] = useState<string | undefined>();
  const syncRoute = () => setCurrentRoute(navigationRef.getCurrentRoute()?.name);

  const navTheme = useMemo<NavTheme>(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.tint,
        background: colors.bg,
        card: colors.bg,
        text: colors.label,
        border: colors.separator,
      },
    };
  }, [colors, isDark]);

  // Cabecera nativa de iOS: sin sombra, mismo fondo que la pantalla, solo el
  // chevron en el back, y el tint de la app para lo interactivo.
  const screenOptions = useMemo<NativeStackNavigationOptions>(
    () => ({
      headerShadowVisible: false,
      headerStyle: { backgroundColor: colors.bg },
      headerTintColor: colors.tint,
      headerTitleStyle: { color: colors.label, fontFamily: fonts.display, fontSize: 20 },
      headerBackButtonDisplayMode: "minimal",
      contentStyle: { backgroundColor: colors.bg },
    }),
    [colors]
  );


  return (
    <NavigationContainer
      ref={navigationRef}
      theme={navTheme}
      onReady={syncRoute}
      onStateChange={syncRoute}
    >
      <StatusBar style="auto" />
      <Stack.Navigator initialRouteName="Home" screenOptions={screenOptions}>
        <Stack.Screen name="Home" component={HomeScreen} options={{ title: "Laystra", headerShown: false }} />
        <Stack.Screen name="Hoy" component={HoyScreen} options={{ title: "Hoy" }} />
        <Stack.Screen name="Sesion" component={SesionScreen} options={{ title: "Sesión" }} />
        <Stack.Screen name="Cierre" component={ClosingScreen} options={{ title: "Entreno", headerShown: false }} />
        <Stack.Screen name="Rutinas" component={RoutinesScreen} options={{ title: "Rutinas" }} />
        <Stack.Screen name="Semana" component={ScheduleScreen} options={{ title: "Semana" }} />
        <Stack.Screen name="Historial" component={HistorialScreen} options={{ title: "Historial" }} />
        <Stack.Screen name="Progreso" component={ProgressScreen} options={{ title: "Progreso" }} />
        <Stack.Screen name="Eventos" component={EventosScreen} options={{ title: "Eventos" }} />
        <Stack.Screen name="Habitos" component={HabitosScreen} options={{ title: "Hábitos" }} />
        <Stack.Screen name="User" component={UserScreen} options={{ title: "Perfil" }} />
        <Stack.Screen name="Analisis" component={AnalisisScreen} options={{ title: "Análisis" }} />
        <Stack.Screen name="Agua" component={AguaScreen} options={{ title: "Agua" }} />
      </Stack.Navigator>
      <SessionPill
        currentRoute={currentRoute}
        onPress={() => navigationRef.isReady() && navigationRef.navigate("Sesion")}
      />
    </NavigationContainer>
  );
}

export default function App() {
  // Restaura la preferencia de apariencia guardada (Sistema / Claro / Oscuro).
  useEffect(() => {
    void restoreAppearance();
    void restoreAccount();
  }, []);
  // También sin haber entrado: así llega un arreglo aunque falle la entrada.
  useAutoUpdate();
  const { ready: accountReady, user } = useAccount();

  // Van empaquetadas con la app: tardan milisegundos. Si fallan, se sigue con la
  // del sistema en vez de dejar la app en blanco.
  const [fontsLoaded, fontsError] = useFonts({
    "Piazzolla-Black": require("./assets/fonts/Piazzolla-Black.ttf"),
    "SofiaSans-Medium": require("./assets/fonts/SofiaSans-Medium.ttf"),
    "SofiaSans-Bold": require("./assets/fonts/SofiaSans-Bold.ttf"),
  });
  const fontsReady = fontsLoaded || fontsError !== null;
  const ready = fontsReady && accountReady;
  useEffect(() => {
    if (ready) {
      SplashScreen.hide();
    }
  }, [ready]);
  if (!ready) {
    return null;
  }

  return (
    <SafeAreaProvider>
      {/* key: al cambiar de usuario se monta todo de nuevo, sin estado del anterior. */}
      {user ? (
        <SessionProvider key={user.id}>
          <Root />
        </SessionProvider>
      ) : (
        <LoginScreen />
      )}
    </SafeAreaProvider>
  );
}
