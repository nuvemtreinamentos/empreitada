import { getSessionAccessToken } from "../context/AuthContext";

/**
 * Centralized API client URL resolver and resilient fetcher.
 * Resolves API calls to backend (e.g. http://localhost:5000 in dev) or relative path with fallback.
 */

export function getApiBaseUrl(): string {
  if (import.meta.env["VITE_API_URL"]) {
    return (import.meta.env["VITE_API_URL"] as string).replace(/\/$/, "");
  }
  if (
    typeof window !== "undefined" &&
    (window.location.port === "3000" ||
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1")
  ) {
    return "http://localhost:5000";
  }
  return "";
}

export function getApiUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const base = getApiBaseUrl();
  return `${base}${normalizedPath}`;
}

/**
 * Resilient API fetcher:
 * 1. Tries the resolved API URL (or relative proxy URL if base is empty)
 * 2. If it encounters a 404 or network error, falls back to direct http://localhost:5000
 */
export async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const primaryUrl = getApiUrl(normalizedPath);
  const fallbackUrl = `http://localhost:5000${normalizedPath}`;

  const token = getSessionAccessToken();
  const headers = new Headers(init?.headers);
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  const mergedInit: RequestInit = {
    ...init,
    headers,
  };

  try {
    const res = await fetch(primaryUrl, mergedInit);
    if (res.status === 404 && primaryUrl !== fallbackUrl) {
      console.warn(
        `[apiClient] Request to ${primaryUrl} returned 404. Falling back to ${fallbackUrl}`,
      );
      return await fetch(fallbackUrl, mergedInit);
    }
    return res;
  } catch (err) {
    if (primaryUrl !== fallbackUrl) {
      console.warn(
        `[apiClient] Network failure on ${primaryUrl}, retrying on ${fallbackUrl}:`,
        err,
      );
      return await fetch(fallbackUrl, mergedInit);
    }
    throw err;
  }
}
