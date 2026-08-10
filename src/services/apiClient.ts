import axios, {
  type AxiosInstance,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from 'axios';
import type { ApiResponse } from './types';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api/v1';

const STORAGE = {
  access: 'ngc.admin.accessToken',
  refresh: 'ngc.admin.refreshToken',
} as const;

/** In-memory token cache (hydrated from localStorage at boot). */
let accessToken: string | null = localStorage.getItem(STORAGE.access);
let refreshToken: string | null = localStorage.getItem(STORAGE.refresh);

/** Callback invoked when refresh fails so the app can log the user out. */
let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (fn: () => void) => {
  onUnauthorized = fn;
};

export function setTokens(tokens: { accessToken: string; refreshToken: string } | null) {
  if (tokens) {
    accessToken = tokens.accessToken;
    refreshToken = tokens.refreshToken;
    localStorage.setItem(STORAGE.access, tokens.accessToken);
    localStorage.setItem(STORAGE.refresh, tokens.refreshToken);
  } else {
    accessToken = null;
    refreshToken = null;
    localStorage.removeItem(STORAGE.access);
    localStorage.removeItem(STORAGE.refresh);
  }
}

export const getAccessToken = () => accessToken;
export const hasSession = () => Boolean(accessToken && refreshToken);

const client: AxiosInstance = axios.create({
  baseURL: API_URL,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

client.interceptors.request.use((cfg: InternalAxiosRequestConfig) => {
  if (accessToken) cfg.headers.Authorization = `Bearer ${accessToken}`;
  return cfg;
});

// ── Refresh-token rotation with request queueing ─────────────
let isRefreshing = false;
let queue: { resolve: (t: string) => void; reject: (e: unknown) => void }[] = [];

function flushQueue(error: unknown, token: string | null) {
  queue.forEach((p) => (token ? p.resolve(token) : p.reject(error)));
  queue = [];
}

client.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
    const status = error.response?.status;

    if (status === 401 && original && !original._retry && refreshToken) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          queue.push({
            resolve: (token: string) => {
              original.headers.Authorization = `Bearer ${token}`;
              resolve(client(original));
            },
            reject,
          });
        });
      }

      original._retry = true;
      isRefreshing = true;
      try {
        const { data } = await axios.post<ApiResponse<{ accessToken: string; refreshToken: string }>>(
          `${API_URL}/auth/refresh`,
          { refreshToken },
        );
        if (!data.success) throw new Error('refresh failed');
        setTokens({ accessToken: data.data.accessToken, refreshToken: data.data.refreshToken });
        flushQueue(null, data.data.accessToken);
        original.headers.Authorization = `Bearer ${data.data.accessToken}`;
        return client(original);
      } catch (err) {
        flushQueue(err, null);
        setTokens(null);
        onUnauthorized?.();
        return Promise.reject(err);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  },
);

/** Normalize errors to a readable message thrown to callers/React Query. */
export class ApiRequestError extends Error {
  code: string;
  status?: number;
  details?: unknown;
  constructor(message: string, code = 'ERROR', status?: number, details?: unknown) {
    super(message);
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

/** Perform a request and unwrap the { success, data } envelope. */
export async function request<T>(cfg: AxiosRequestConfig): Promise<T> {
  try {
    const res = await client.request<ApiResponse<T>>(cfg);
    const body = res.data;
    if (body && (body as ApiResponse<T>).success) {
      return (body as { data: T }).data;
    }
    const errBody = body as unknown as { error?: { code: string; message: string } };
    throw new ApiRequestError(
      errBody?.error?.message ?? 'Request failed',
      errBody?.error?.code ?? 'ERROR',
    );
  } catch (err) {
    if (err instanceof ApiRequestError) throw err;
    if (axios.isAxiosError(err)) {
      const data = err.response?.data as { error?: { code: string; message: string; details?: unknown } };
      throw new ApiRequestError(
        data?.error?.message ?? err.message ?? 'Network error',
        data?.error?.code ?? 'NETWORK',
        err.response?.status,
        data?.error?.details,
      );
    }
    throw new ApiRequestError('Unexpected error');
  }
}

/** Variant that returns the full envelope (for endpoints needing meta). */
export async function requestWithMeta<T>(cfg: AxiosRequestConfig): Promise<{ data: T; meta?: unknown }> {
  const res = await client.request<ApiResponse<T>>(cfg);
  const body = res.data;
  if (body && body.success) return { data: body.data, meta: (body as { meta?: unknown }).meta };
  throw new ApiRequestError('Request failed');
}

export default client;
