import { localApi } from "@/lib/local-api";
import {
  ApiError,
  getActiveRole,
  getToken,
  setActiveRole,
  setToken,
  type AuthUser,
  type Role,
} from "@/lib/session";

export { ApiError, getActiveRole, setActiveRole, setToken, type AuthUser, type Role };

/**
 * Static frontend mode: all data lives in browser localStorage (seeded from in-app files).
 * No Express/MySQL required. Set VITE_USE_LIVE_API=true only if you intentionally reconnect a backend.
 */
export const USE_STATIC_STORE = import.meta.env.VITE_USE_LIVE_API !== "true";

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (USE_STATIC_STORE) {
    return localApi<T>(path, init);
  }

  const API_BASE = import.meta.env.VITE_API_URL ?? "";
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const activeRole = getActiveRole();
  if (activeRole) headers.set("X-Letwell-Role", activeRole);

  const response = await fetch(`${API_BASE}${path}`, { ...init, headers });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) {
    throw new ApiError(response.status, data?.error ?? "Request failed", data?.details);
  }
  return data as T;
}
