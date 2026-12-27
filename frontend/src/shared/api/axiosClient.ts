import axios, { type AxiosError, type AxiosRequestConfig, type InternalAxiosRequestConfig } from 'axios';
import { useAuthStore } from '@/shared/stores/useAuthStore';
import { useUiStore } from '@/shared/stores/useUiStore';
import { localApiAdapter } from '@/shared/api/localApiEngine';

export interface RetryableConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

export const axiosClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api/v1',
  timeout: 15000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

const defaultAdapter = axios.defaults.adapter;

axiosClient.defaults.adapter = async (config) => {
  const mode = useUiStore.getState().apiMode;
  if (mode === 'local') {
    return localApiAdapter(config as AxiosRequestConfig);
  }
  if (typeof defaultAdapter === 'function') {
    return defaultAdapter(config);
  }
  return axios.getAdapter(axios.defaults.adapter)(config);
};

let refreshPromise: Promise<string | null> | null = null;

async function performRefreshToken(): Promise<string | null> {
  const { accessToken, refreshToken, updateAccessToken, clearSession } = useAuthStore.getState();
  if (!refreshToken) {
    clearSession();
    return null;
  }

  try {
    const response = await axiosClient.post<{
      accessToken: string;
      refreshToken: string;
    }>('/auth/refresh', { accessToken: accessToken ?? '', refreshToken });
    const nextAccess = response.data.accessToken;
    const nextRefresh = response.data.refreshToken;
    updateAccessToken(nextAccess, nextRefresh);
    return nextAccess;
  } catch {
    clearSession();
    return null;
  }
}

axiosClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

axiosClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as RetryableConfig | undefined;
    if (!original || original._retry) {
      return Promise.reject(error);
    }

    const url = original.url ?? '';
    const isAuthEndpoint = url.includes('/auth/login') || url.includes('/auth/refresh');

    if (error.response?.status === 401 && !isAuthEndpoint) {
      original._retry = true;
      if (!refreshPromise) {
        refreshPromise = performRefreshToken().finally(() => {
          refreshPromise = null;
        });
      }
      const nextToken = await refreshPromise;
      if (nextToken) {
        original.headers.Authorization = `Bearer ${nextToken}`;
        return axiosClient(original);
      }
    }

    return Promise.reject(error);
  }
);
