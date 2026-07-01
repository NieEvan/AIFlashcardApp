/**
 * Re-export from @studying-app/shared with an Axios-compatible wrapper.
 *
 * This preserves backward compatibility with existing page code that uses
 * `const { data } = await apiClient.get<T>(...)`.
 */
import { api as sharedApi } from "@studying-app/shared";

// Axios-compatible response shape: { data: T }
interface AxiosLikeResponse<T> {
  data: T;
}

const apiClient = {
  get: async <T>(path: string, config?: { params?: Record<string, unknown> }): Promise<AxiosLikeResponse<T>> => {
    const data = await sharedApi.get<T>(path, config?.params);
    return { data };
  },
  post: async <T>(path: string, body?: unknown, _config?: unknown): Promise<AxiosLikeResponse<T>> => {
    const data = await sharedApi.post<T>(path, body);
    return { data };
  },
  put: async <T>(path: string, body?: unknown): Promise<AxiosLikeResponse<T>> => {
    const data = await sharedApi.put<T>(path, body);
    return { data };
  },
  patch: async <T>(path: string, body?: unknown): Promise<AxiosLikeResponse<T>> => {
    const data = await sharedApi.patch<T>(path, body);
    return { data };
  },
  delete: async <T>(path: string): Promise<AxiosLikeResponse<T>> => {
    const data = await sharedApi.delete<T>(path);
    return { data };
  },
};

export default apiClient;
