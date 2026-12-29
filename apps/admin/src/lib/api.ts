import { LoginError } from './firebase-login';
import axios, { AxiosError } from 'axios';

export const API_BASE =
  (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:3000/api';

// Uploaded files (banner images etc.) come back as root-relative urls
// like "/uploads/xyz.jpg" — this is what they get prefixed with to load
// in an <img> tag.
export const SERVER_ORIGIN = API_BASE.replace(/\/api$/, '');

export const api = axios.create({
  baseURL: API_BASE,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('fb_admin_token');
  if (token) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error: AxiosError<any>) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('fb_admin_token');
      localStorage.removeItem('fb_admin_user');
      if (!location.pathname.startsWith('/login')) {
        location.href = '/login';
      }
    }
    return Promise.reject(error);
  },
);

// Pulls a readable message out of a Nest ValidationPipe / HttpException
// error response, which can be a string or an array of strings.
export function apiErrorMessage(err: unknown, fallback = 'Something went wrong'): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as any;
    if (data) {
      if (Array.isArray(data.message)) return data.message.join(', ');
      if (typeof data.message === 'string') return data.message;
    }
    if (err.message) return err.message;
  }
  if (err instanceof LoginError) return err.message;
  return fallback;
}
