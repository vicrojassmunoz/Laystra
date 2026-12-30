import { API_BASE_URL } from "../config";
import { cachedGet } from "../offline/net";
import { Gym } from "../types/gym";
import { buildErrorMessage } from "./http";

export function fetchGyms(): Promise<Gym[]> {
  return cachedGet("gyms", `${API_BASE_URL}/gyms`);
}

async function send(path: string, method: string, name?: string): Promise<Response> {
  const response = await fetch(`${API_BASE_URL}/gyms${path}`, {
    method,
    ...(name !== undefined && { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) }),
  });
  if (!response.ok) {
    throw new Error(await buildErrorMessage(response));
  }
  return response;
}

export async function createGym(name: string): Promise<Gym> {
  return (await send("", "POST", name)).json();
}

export async function renameGym(id: number, name: string): Promise<Gym> {
  return (await send(`/${id}`, "PUT", name)).json();
}

// Los entrenos hechos ahí se quedan, sin espacio.
export async function deleteGym(id: number): Promise<void> {
  await send(`/${id}`, "DELETE");
}
