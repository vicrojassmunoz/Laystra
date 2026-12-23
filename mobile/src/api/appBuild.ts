import { API_BASE_URL } from "../config";
import { request } from "../offline/net";
import { AppBuild } from "../types/appBuild";
import { buildErrorMessage } from "./http";

// null: no hay ningún build anunciado.
export async function fetchAppBuild(): Promise<AppBuild | null> {
  const response = await request(`${API_BASE_URL}/app-build`);
  if (!response.ok) {
    throw new Error(await buildErrorMessage(response as Response));
  }
  return response.json();
}
