import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Dev API base URL.
// - Web preview (`expo start --web`) runs in a browser on this same machine,
//   so `localhost` reaches the NestJS API directly.
// - A physical device or emulator can't resolve this machine's `localhost`,
//   so it needs the machine's LAN IP instead. Update LAN_IP below if your
//   network address changes (find it with `ipconfig` on Windows).
const LAN_IP = '192.168.31.147';

export const API_BASE_URL = Platform.select({
  web: 'http://localhost:3000/api',
  default: `http://${LAN_IP}:3000/api`,
}) as string;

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
    throw new ApiError(0, `Network error reaching ${API_BASE_URL}${path}. Is the API running?`);
  }

  const text = await res.text();
  const data = text ? JSON.parse(text) : undefined;

  if (!res.ok) {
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
