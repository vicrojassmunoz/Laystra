import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

import { login, register, revoke } from "../api/auth";
import { getToken, setToken } from "../config";
import { SignedIn, User } from "../types/account";
import { ACCOUNT_KEY, OWNER_KEY, clearDeviceData, hasUnsentWork } from "./deviceData";

// Quién usa la app. Mismo tipo de store mínimo que offline/status.ts.
type AccountState = {
  // false hasta leer lo guardado al abrir.
  ready: boolean;
  user: User | null;
};

let state: AccountState = { ready: false, user: null };
const listeners = new Set<() => void>();

function setState(next: AccountState): void {
  state = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getAccount(): AccountState {
  return state;
}

export function useAccount(): AccountState {
  return useSyncExternalStore(subscribe, getAccount, getAccount);
}

// Deja la app en la pantalla de entrada. Los datos del móvil se quedan: si vuelve a
// entrar la misma persona, sigue donde estaba, con su sesión a medias y su cola.
function leave(): void {
  setToken(null);
  setState({ ready: true, user: null });
  void AsyncStorage.removeItem(ACCOUNT_KEY).catch(() => {});
}

function enter({ token, user }: SignedIn): void {
  setToken(token, leave);
  setState({ ready: true, user });
}

// Al abrir. No pregunta al servidor: sin conexión hay que poder entrenar.
export async function restoreAccount(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(ACCOUNT_KEY);
    if (raw !== null) return enter(JSON.parse(raw) as SignedIn);
  } catch {
    // Sin poder leerla, se pide entrar.
  }
  setState({ ready: true, user: null });
}

const OTHERS_WORK =
  "En este móvil quedan entrenos sin subir de otra persona. Tiene que entrar ella para que se guarden.";

async function adopt(account: SignedIn): Promise<void> {
  // Sin dueño anotado, los datos son de antes de que hubiera usuarios: de quien entra.
  const owner = await AsyncStorage.getItem(OWNER_KEY);
  if (owner !== null && owner !== String(account.user.id)) {
    if (await hasUnsentWork()) {
      void revoke(account.token).catch(() => {});
      throw new Error(OTHERS_WORK);
    }
    await clearDeviceData();
  }
  await AsyncStorage.setItem(OWNER_KEY, String(account.user.id));
  await AsyncStorage.setItem(ACCOUNT_KEY, JSON.stringify(account));
  enter(account);
}

export async function signIn(username: string, password: string): Promise<void> {
  await adopt(await login(username, password));
}

export async function signUp(inviteCode: string, username: string, password: string): Promise<void> {
  // Antes de gastar la invitación: una cuenta nueva nunca es la dueña de estos datos.
  if ((await AsyncStorage.getItem(OWNER_KEY)) !== null && (await hasUnsentWork())) {
    throw new Error(OTHERS_WORK);
  }
  await adopt(await register(inviteCode, username, password));
}

export function signOut(): void {
  const token = getToken();
  leave();
  // Si no hay conexión, la sesión queda abierta en el servidor, pero el token ya no existe.
  if (token) void revoke(token).catch(() => {});
}
