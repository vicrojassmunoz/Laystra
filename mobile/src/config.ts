const RAW_API_BASE_URL = process.env.EXPO_PUBLIC_API_URL;

if (!RAW_API_BASE_URL) {
  throw new Error(
    "EXPO_PUBLIC_API_URL no está definida. Copia .env.example a .env y pon la IP LAN de tu backend."
  );
}

// Quita la barra final si el usuario la puso en .env (p.ej. "http://192.168.1.100:8000/"),
// para que las llamadas no queden como "//routines".
const API_BASE_URL = RAW_API_BASE_URL.replace(/\/$/, "");

// Autenticación: todos los módulos de src/api importan este fichero, así que se
// envuelve fetch una sola vez aquí. La clave de la app y el token del usuario solo
// viajan a nuestro backend.
const API_KEY = process.env.EXPO_PUBLIC_API_KEY;

let token: string | null = null;
let onRejected: () => void = () => {};

export function getToken(): string | null {
  return token;
}

// `rejected` se llama si el servidor deja de aceptar el token.
export function setToken(next: string | null, rejected: () => void = () => {}): void {
  token = next;
  onRejected = rejected;
}

const baseFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  if (typeof input !== "string" || !input.startsWith(`${API_BASE_URL}/`)) {
    return baseFetch(input, init);
  }
  const sent = token;
  // Sin haber entrado solo se puede entrar: algo que siguiera en marcha al cerrar sesión
  // no debe llegar al servidor sin dueño.
  if (sent === null && !input.startsWith(`${API_BASE_URL}/auth/`)) {
    return new Response(null, { status: 401 });
  }
  const headers = { ...(init?.headers as Record<string, string>) };
  if (API_KEY) headers["X-API-Key"] = API_KEY;
  if (sent) headers.Authorization = `Bearer ${sent}`;
  const response = await baseFetch(input, { ...init, headers });
  // Una X-API-Key mala también da 401, pero sin esta cabecera. Y una respuesta tardía a
  // un token anterior no cierra la sesión nueva.
  if (response.status === 401 && sent && sent === token && response.headers.get("WWW-Authenticate")) {
    onRejected();
  }
  return response;
};

export { API_BASE_URL };
