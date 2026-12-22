import axios from 'axios';
import type { AuthResponse, RegisterPayload, User } from '../types/auth';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Додаємо токен до запитів
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');

  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

let refreshing: Promise<string> | undefined;
api.interceptors.response.use(
  (r) => r,
  async (error) => {
    const config = error.config;
    if (error.response?.status !== 401 || !config || config.url?.startsWith('/auth/')) throw error;
    const refresh = localStorage.getItem('refresh_token');
    if (refresh && !config.retried) {
      config.retried = true;
      try {
        refreshing ??= axios
          .post(API_BASE_URL + '/auth/token/refresh/', { refresh })
          .then((r) => String(r.data.access))
          .finally(() => {
            refreshing = undefined;
          });
        const access = await refreshing;
        if (localStorage.getItem('refresh_token') !== refresh) throw error;
        localStorage.setItem('access_token', access);
        return api(config);
      } catch {
        if (localStorage.getItem('refresh_token') !== refresh) throw error;
      }
    }
    window.dispatchEvent(new Event('session-ended'));
    throw error;
  },
);
export function errorText(e: unknown) {
  if (axios.isAxiosError(e) && e.response?.data && typeof e.response.data === 'object') {
    const first = (value: unknown): string =>
      value && typeof value === 'object' ? first(Object.values(value)[0]) : String(value || '');
    return first(e.response.data);
  }
  return 'Request failed';
}

// Методи авторизації
export const authService = {
  login: async (email: string, password: string): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>('/auth/token/', {
      email,
      password,
    });

    return response.data;
  },

  register: async (data: RegisterPayload): Promise<User> => {
    const response = await api.post<User>('/auth/register/', data);
    return response.data;
  },

  googleLogin: async (idToken: string): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>('/auth/google/', {
      id_token: idToken,
    });

    return response.data;
  },

  getProfile: async (): Promise<User> => {
    const response = await api.get<User>('/users/profile/');
    return response.data;
  },
};

export default api;
