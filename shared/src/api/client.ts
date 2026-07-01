/**
 * Fetch-based API client.
 *
 * Replaces Axios so the same client works in both browser (React web) and
 * React Native (which does not support Axios without polyfills).  The API
 * surface mirrors the subset of Axios used by the existing code.
 */

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
    this.name = "ApiError";
  }
}

let BASE_URL = "/api/v1";

/** Set the API base URL — call this once at startup on iOS. */
export function configureApiBaseUrl(url: string): void {
  BASE_URL = url.endsWith("/") ? url.slice(0, -1) : url;
}

export async function apiFetch<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const url = `${BASE_URL}${path}`;

  const response = await fetch(url, {
    headers: { "Content-Type": "application/json", ...options?.headers },
    ...options,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new ApiError(response.status, text);
  }

  if (response.status === 204) return undefined as T;
  return response.json();
}

// Convenience wrappers matching the Axios API surface
export const api = {
  get: <T>(path: string, params?: Record<string, unknown>) => {
    const search = params
      ? "?" +
        new URLSearchParams(
          Object.entries(params)
            .filter(([, v]) => v !== undefined)
            .map(([k, v]) => [k, String(v)])
        ).toString()
      : "";
    return apiFetch<T>(`${path}${search}`);
  },

  post: <T>(path: string, body?: unknown) =>
    apiFetch<T>(path, {
      method: "POST",
      body: body ? JSON.stringify(body) : undefined,
    }),

  put: <T>(path: string, body?: unknown) =>
    apiFetch<T>(path, {
      method: "PUT",
      body: body ? JSON.stringify(body) : undefined,
    }),

  patch: <T>(path: string, body?: unknown) =>
    apiFetch<T>(path, {
      method: "PATCH",
      body: body ? JSON.stringify(body) : undefined,
    }),

  delete: <T>(path: string) => apiFetch<T>(path, { method: "DELETE" }),

  /** Upload a file via multipart/form-data (used by ingest). */
  upload: <T>(path: string, formData: FormData) =>
    apiFetch<T>(path, {
      method: "POST",
      body: formData,
      headers: {}, // let browser set Content-Type with boundary
    }),

  /** Raw fetch for SSE streaming – returns the native Response. */
  stream: (
    path: string,
    body: unknown,
    signal?: AbortSignal
  ): Promise<Response> => {
    return fetch(`${BASE_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
  },
};

export default api;
