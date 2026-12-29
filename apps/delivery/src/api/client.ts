import Constants from 'expo-constants';

// Figures out where the API lives without hardcoding a machine-specific IP.
//
// - Web preview (`expo start --web`) runs in the same browser as the API,
//   so `localhost` is correct.
// - A physical device / emulator running through Expo Go can't resolve the
//   dev machine's `localhost` — it needs the LAN IP. Expo already knows
//   that IP (it's how Metro's bundler URL is built), so we reuse it.
// - An installed app talks to the live shop server.
// - `EXPO_PUBLIC_API_BASE_URL` always wins if set (apps/delivery/.env).
const LIVE_API = 'https://api.ulavansanthai.shop/api';

function resolveApiBaseUrl(): string {
  const override = process.env.EXPO_PUBLIC_API_BASE_URL;
  if (override) return override;
  if (!__DEV__) return LIVE_API;

  const hostUri =
    Constants.expoConfig?.hostUri ??
    (Constants as unknown as { manifest2?: { extra?: { expoClient?: { hostUri?: string } } } })
      .manifest2?.extra?.expoClient?.hostUri;

  if (hostUri) {
    const host = hostUri.split(':')[0];
    if (host && host !== 'localhost' && host !== '127.0.0.1') {
      return `http://${host}:3000/api`;
    }
  }
  return 'http://localhost:3000/api';
}

export const API_BASE_URL = resolveApiBaseUrl();

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

let authToken: string | null = null;

// Set by AuthProvider: called when the server says this login has ended.
let onSessionEnded: (() => void) | null = null;
export function setSessionEndedHandler(handler: (() => void) | null) {
  onSessionEnded = handler;
}

export function setAuthToken(token: string | null) {
  authToken = token;
}

async function request<T>(
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  path: string,
  body?: unknown,
): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    throw new ApiError(
      0,
      'No connection. Check your internet and try again.',
    );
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
    const message = Array.isArray(data?.message)
      ? data.message.join(', ')
      : (data?.message ?? `Request failed (${res.status})`);
    throw new ApiError(res.status, message);
  }

  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body),
};
