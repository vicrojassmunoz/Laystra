import { API_BASE_URL } from "../config";
import { ServerDownError, request } from "../offline/net";
import { SignedIn } from "../types/account";
import { buildErrorMessage } from "./http";

const TIMEOUT_MS = 15_000;

async function post(path: string, body: object, reasons: Record<number, string>): Promise<SignedIn> {
  let response;
  try {
    response = await request(
      `${API_BASE_URL}/auth/${path}`,
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) },
      TIMEOUT_MS
    );
  } catch (error) {
    if (!(error instanceof ServerDownError)) throw error;
    throw new Error("El servidor no responde. Comprueba tu conexión y vuelve a probar.");
  }
  if (!response.ok) {
    throw new Error(reasons[response.status] ?? (await buildErrorMessage(response as Response)));
  }
  return response.json();
}

export function login(username: string, password: string): Promise<SignedIn> {
  return post("login", { username, password }, { 403: "Usuario o contraseña incorrectos." });
}

export function register(inviteCode: string, username: string, password: string): Promise<SignedIn> {
  return post(
    "register",
    { invite_code: inviteCode, username, password },
    {
      403: "Ese código no vale: está mal escrito, usado o caducado.",
      409: "Ese usuario ya existe. Elige otro.",
    }
  );
}

// Cierra en el servidor la sesión de `token`, sea o no la que está en uso.
export async function revoke(token: string): Promise<void> {
  await fetch(`${API_BASE_URL}/auth/logout`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
}
