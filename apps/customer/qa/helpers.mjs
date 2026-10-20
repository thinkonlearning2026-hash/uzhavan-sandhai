// QA helpers: OTP brute-force login (reads OtpCode hash straight from Postgres
// since there's no SMS provider wired up and we don't have the API's stdout),
// and small fetch wrappers for driving the API directly (used for admin-side
// order-status progression in the order-tracking test, and for verifying the
// invalid-coupon test didn't leave a stray order behind).
import { execFileSync } from 'child_process';
import { createHash } from 'crypto';

export const API_BASE = 'http://localhost:3000/api';
const PSQL = 'C:\\Program Files\\PostgreSQL\\18\\bin\\psql.exe';
const DB_URL = 'postgresql://veg:veg@localhost:5433/veg';

function psql(sql) {
  const out = execFileSync(PSQL, [DB_URL, '-t', '-A', '-c', sql], { encoding: 'utf8' });
  return out.trim();
}

function bruteForceOtp(hash) {
  for (let i = 0; i < 1_000_000; i++) {
    const code = String(i).padStart(6, '0');
    if (createHash('sha256').update(code).digest('hex') === hash) return code;
  }
  return null;
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

// Logs in as `phone` via the real OTP flow, reading the code from Postgres.
// Retries because the admin phone (9999999999) may be contended by other
// agents testing concurrently against the same shared API instance.
export async function otpLogin(phone, { retries = 20, base = API_BASE } = {}) {
  for (let attempt = 0; attempt < retries; attempt++) {
    await fetch(`${base}/auth/otp/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone }),
    }).catch(() => {});

    const hash = psql(
      `select "codeHash" from "OtpCode" where phone='${phone}' and consumed=false and "expiresAt" > now() order by "createdAt" desc limit 1;`,
    );
    if (hash) {
      const code = bruteForceOtp(hash);
      if (code) {
        const res = await fetch(`${base}/auth/otp/verify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone, code }),
        });
        if (res.ok) {
          return res.json();
        }
      }
    }
    await sleep(800 + Math.random() * 600);
  }
  throw new Error(`otpLogin failed for ${phone} after ${retries} attempts`);
}

export async function apiFetch(path, { method = 'GET', body, token, base = API_BASE } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${base}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : undefined;
  return { ok: res.ok, status: res.status, data };
}
