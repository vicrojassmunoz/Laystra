import AsyncStorage from "@react-native-async-storage/async-storage";

import { buildErrorMessage } from "../api/http";
import { getToken } from "../config";
import { getStatus, setStatus } from "./status";

const CACHE_PREFIX = "laystra.cache.v1.";
const READ_TIMEOUT_MS = 8_000;
const OFFLINE_TIMEOUT_MS = 3_000;

// El servidor no está disponible: sin red, sin respuesta a tiempo o error 5xx
// (con el PC apagado, Cloudflare responde 502/530).
export class ServerDownError extends Error {
  constructor(readonly status: number | null = null) {
    super(status === null ? "El servidor no responde." : `El servidor no responde (${status}).`);
    this.name = "ServerDownError";
  }
}

export type Reply = { ok: boolean; status: number; json: () => Promise<any> };

async function fetchWhole(url: string, init: RequestInit): Promise<Reply> {
  const response = await fetch(url, init);
  if (response.status >= 500) {
    throw new ServerDownError(response.status);
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    // Cuerpo cortado en una respuesta buena: como si no hubiera respondido.
    if (response.ok && response.status !== 204) throw new ServerDownError();
  }
  return { ok: response.ok, status: response.status, json: async () => body };
}

// fetch con límite de tiempo que distingue "servidor caído" de una respuesta. El
// límite incluye leer el cuerpo: con mala cobertura puede llegar la cabecera y
// quedarse parado el resto.
export async function request(
  url: string,
  init: RequestInit = {},
  timeoutMs: number = getStatus().offline ? OFFLINE_TIMEOUT_MS : READ_TIMEOUT_MS
): Promise<Reply> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new ServerDownError());
    }, timeoutMs);
  });
  try {
    return await Promise.race([fetchWhole(url, { ...init, signal: controller.signal }), timeout]);
  } catch (error) {
    throw error instanceof ServerDownError ? error : new ServerDownError();
  } finally {
    clearTimeout(timer);
  }
}

export async function readCache<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_PREFIX + key);
    return raw === null ? null : (JSON.parse(raw) as T);
  } catch {
    return null;
  }
}

// Pone al día un elemento de una lista guardada, sin esperar a la siguiente lectura.
export async function saveInCache<T extends { id: number }>(key: string, item: T): Promise<void> {
  const list = await readCache<T[]>(key);
  if (list === null) return;
  const next = list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];
  await AsyncStorage.setItem(CACHE_PREFIX + key, JSON.stringify(next)).catch(() => {});
}

export async function removeFromCache(key: string, id: number): Promise<void> {
  const list = await readCache<{ id: number }[]>(key);
  if (list === null) return;
  await AsyncStorage.setItem(CACHE_PREFIX + key, JSON.stringify(list.filter((x) => x.id !== id))).catch(() => {});
}

// GET que guarda la última respuesta buena y la devuelve si el servidor cae.
export async function cachedGet<T>(key: string, url: string): Promise<T> {
  const token = getToken();
  try {
    const response = await request(url);
    if (!response.ok) {
      throw new Error(await buildErrorMessage(response as Response));
    }
    const data = (await response.json()) as T;
    if (getToken() !== token) {
      // Se cerró la sesión mientras tanto: la copia ya puede ser de otra persona.
      throw new Error("La sesión ha cambiado.");
    }
    setStatus({ offline: false });
    // La copia es "best effort": si no se puede escribir, los datos valen igual.
    AsyncStorage.setItem(CACHE_PREFIX + key, JSON.stringify(data)).catch(() => {});
    return data;
  } catch (error) {
    if (!(error instanceof ServerDownError)) {
      throw error;
    }
    setStatus({ offline: true });
    const cached = await readCache<T>(key);
    if (cached === null) {
      throw error;
    }
    return cached;
  }
}

// Para datos opcionales de una pantalla: si tardan o fallan, null. Evita que
// una petición colgada deje la pantalla cargando con mala cobertura.
export function orNull<T>(promise: Promise<T>, timeoutMs: number = READ_TIMEOUT_MS): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), timeoutMs);
    promise
      .then(resolve, () => resolve(null))
      .finally(() => clearTimeout(timer));
  });
}
