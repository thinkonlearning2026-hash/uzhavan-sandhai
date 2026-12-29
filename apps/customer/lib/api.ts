import { Platform } from 'react-native';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Where the API lives:
// - `EXPO_PUBLIC_API_BASE_URL` (apps/customer/.env) always wins if set.
// - An installed app talks to the live shop server.
// - In development, the web preview uses this machine's `localhost`; a phone
//   can't resolve that, so it reuses the LAN address Expo is serving from.
const LIVE_API = 'https://api.ulavansanthai.shop/api';

function resolveApiBaseUrl(): string {
  if (process.env.EXPO_PUBLIC_API_BASE_URL) return process.env.EXPO_PUBLIC_API_BASE_URL;
  if (!__DEV__) return LIVE_API;
  const host = Platform.OS === 'web' ? undefined : Constants.expoConfig?.hostUri?.split(':')[0];
  return `http://${host || 'localhost'}:3000/api`;
}

export const API_BASE_URL = resolveApiBaseUrl();

// Uploaded files (banner images etc.) come back as root-relative urls
// like "/uploads/xyz.jpg" — this is what they get prefixed with to load.
export const SERVER_ORIGIN = API_BASE_URL.replace(/\/api$/, '');

const TOKEN_KEY = 'fresh_basket_token';

let authToken: string | null = null;

export async function loadToken(): Promise<string | null> {
  if (authToken) return authToken;
  const stored = await AsyncStorage.getItem(TOKEN_KEY);
  authToken = stored;
  return stored;
}

export async function setToken(token: string | null) {
  authToken = token;
  if (token) {
    await AsyncStorage.setItem(TOKEN_KEY, token);
  } else {
    await AsyncStorage.removeItem(TOKEN_KEY);
  }
}

// Set by AuthProvider: called when the server says this login has ended.
let onSessionEnded: (() => void) | null = null;
export function setSessionEndedHandler(handler: (() => void) | null) {
  onSessionEnded = handler;
}

export class ApiError extends Error {
  status: number;
  body: any;
  constructor(status: number, message: string, body?: any) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

async function request<T>(
  path: string,
  options: { method?: string; body?: any; auth?: boolean } = {},
): Promise<T> {
  const { method = 'GET', body, auth = true } = options;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };

  if (auth) {
    const token = await loadToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    throw new ApiError(0, 'No connection. Check your internet and try again.');
  }

  const text = await res.text();
  let data: any;
  try {
    data = text ? JSON.parse(text) : undefined;
  } catch {
    // An error page from the web server, not an answer from the API.
    throw new ApiError(res.status || 502, 'The shop is not reachable right now. Try again shortly.');
  }

  if (!res.ok) {
    if (res.status === 401 && headers.Authorization) onSessionEnded?.();
    const message =
      (data && (Array.isArray(data.message) ? data.message.join(', ') : data.message)) ||
      `Request failed (${res.status})`;
    throw new ApiError(res.status, message, data);
  }

  return data as T;
}

export const api = {
  get: <T>(path: string, auth = true) => request<T>(path, { method: 'GET', auth }),
  post: <T>(path: string, body?: any, auth = true) => request<T>(path, { method: 'POST', body, auth }),
  patch: <T>(path: string, body?: any, auth = true) => request<T>(path, { method: 'PATCH', body, auth }),
  delete: <T>(path: string, auth = true) => request<T>(path, { method: 'DELETE', auth }),
};
